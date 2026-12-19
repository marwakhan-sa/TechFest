const mongoose = require('mongoose');
const crypto = require('crypto');
const Festival = require('../models/Festival');
const Event = require('../models/Event');
const p = require('./policy');
const ID = 'festival';
async function ensureFestival() {
  if (await Festival.exists({ _id: ID })) return;
  try {
    await Festival.updateOne({ _id: ID }, { $setOnInsert: { profileId: 'TF-' + crypto.randomBytes(5).toString('hex').toUpperCase(), policyVersion: 0 } }, { upsert: true });
  } catch(e) { if (e.code !== 11000) throw e; }
}
async function getFestival() { return Festival.findById(ID); }
function publicFestival(f) {
  return { configured: p.configured(f), profileId: f?.profileId || null, title: f?.title || null, firstDate: f?.firstDate || null,
    dates: p.days(f?.firstDate), clock: p.minuteString(f?.clock), datesLocked: Boolean(f?.datesLocked) };
}
// Every policy write first writes the SAME singleton inside a transaction.
// The write conflict forces retries, preventing check-then-write races across
// organizers, clock advances, date changes and publication windows.
async function policyWrite(work) {
  await ensureFestival();
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async () => {
      const f = await Festival.findOneAndUpdate({ _id: ID }, { $inc: { policyVersion: 1 } }, { session, returnDocument: 'after' });
      return work(f, session);
    }, { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' } });
  } finally { await session.endSession(); }
}
function requireConfigured(f) { if (!p.configured(f)) p.fail('Ask the administrator to configure the festival first.', 409); }
async function configure(body) {
  return policyWrite(async (f, session) => {
    const title = p.text(body.title);
    if (!title) p.fail('Festival Title must not be blank.');
    const firstDate = p.dateOnly(body.firstDate);
    if (f.datesLocked && firstDate !== f.firstDate) p.fail('Festival dates are permanently locked after the first publication.', 409);
    if (f.clock && body.clock !== undefined && +p.parseMinute(body.clock, 'Festival Clock') !== +f.clock) p.fail('Use Advance Clock to change the stored clock.');
    const clock = f.clock || p.parseMinute(body.clock, 'Festival Clock');
    const all = await Event.find().session(session);
    for (const e of all) {
      try { p.validateWindow(e,firstDate); }
      catch { p.fail('Festival dates would invalidate event ' + e.code + '.', 409); }
    }
    f.title = title; f.firstDate = firstDate; f.clock = clock;
    await f.save({ session });
    return publicFestival(f);
  });
}
async function advance(value,actor,body={}) {
  const work=async (f,session) => {
    requireConfigured(f);
    const next = p.parseMinute(value,'Festival Clock');
    if (+next <= +f.clock) p.fail('Select a time strictly later than the current festival clock.');
    await require("./registrationService").closeCrossed(f.clock,next,session);
    const before=publicFestival(f);f.clock = next; await f.save({session});
    await require('./finalCommon').audit(null,'Clock advanced',actor,next,before,publicFestival(f),session);return publicFestival(f);
  };
  return actor && (body.requestId || body.transactionId) ? require('./finalCommon').mutate(actor,'Advance clock','festival',body,work) : policyWrite(work);
}
module.exports = { ensureFestival, getFestival, publicFestival, policyWrite, requireConfigured, configure, advance };
