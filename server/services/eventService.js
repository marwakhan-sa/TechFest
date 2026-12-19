const Event = require('../models/Event');
const p = require('./policy');
const fsvc = require('./festivalService');
const fields = ['title','description','format','capacity','fee','openingTime','closingTime'];
function serialize(e, clock, names = {}) {
  return { code:e.code, title:e.title, description:e.description, format:e.format, capacity:e.capacity, fee:e.fee,
    openingTime:p.minuteString(e.openingTime), closingTime:p.minuteString(e.closingTime),
    organizerName:names[String(e.organizer?._id || e.organizer)] || e.organizer?.name || '', state:p.state(e,clock), isPublished:e.isPublished, ...(e.canceledAt?{canceledAt:p.minuteString(e.canceledAt),cancelReason:e.cancelReason}:{}) };
}
async function checkCandidate(candidate, existing, session) {
  if (!candidate.isPublished || candidate.format !== 'Workshop') return;
  const others = await Event.find({ organizer: candidate.organizer, isPublished: true, format: 'Workshop', ...(existing && { _id: { $ne: existing._id } }) }).session(session);
  p.checkOverlap([...others,candidate]);
}
async function create(owner,body) {
  return fsvc.policyWrite(async(f,session)=>{
    fsvc.requireConfigured(f);
    const data = p.eventInput(body,f.firstDate);
    if (await Event.exists({code:data.code}).session(session)) p.fail('Event Code already exists.',409);
    const [e] = await Event.create([{...data, organizer:owner, isPublished:false}],{session});
    return serialize(e,f.clock);
  });
}
async function owned(code,owner,session) {
  const e = await Event.findOne({code}).session(session);
  if (!e) p.fail('Event not found.',404);
  if (String(e.organizer)!==String(owner)) p.fail('Only the event owner may modify this event.',403);
  return e;
}
async function edit(owner,code,body) {
  return fsvc.policyWrite(async(f,session)=>{
    fsvc.requireConfigured(f);
    const e = await owned(code,owner,session);
    if (body.code !== undefined && body.code !== e.code) p.fail('Event Code is immutable.');
    if ('organizer' in body || 'isPublished' in body || 'state' in body) p.fail('Ownership and publication state cannot be edited.');
    if(e.canceledAt)p.fail('Canceled events cannot be changed.',409);
    const previous = serialize(e,f.clock);
    const input = { code:e.code, ...Object.fromEntries(fields.map(k=>[k,body[k]===undefined?previous[k]:body[k]])) };
    const data = p.eventInput(input,f.firstDate);
    if (e.isPublished && +f.clock >= +e.openingTime) {
      for (const key of fields.filter(k=> !['title','description'].includes(k))) {
        const a = data[key] instanceof Date ? +data[key] : data[key];
        const b = e[key] instanceof Date ? +e[key] : e[key];
        if (a!==b) p.fail('After opening, only Title and Description may be edited.',409);
      }
    }
    const allocation=await require('./programService').allocation(code,session);
    if(allocation){
      if(data.format!==e.format)p.fail('Scheduled event format cannot change.',409);
      const venue=await require('../models/Final').Venue.findOne({code:allocation.venueCode}).session(session);
      if(venue.seats<require('./programService').need(data))p.fail('Capacity exceeds allocated venue seats.',409);
    }
    const candidate = {...data, organizer:e.organizer,isPublished:e.isPublished};
    await checkCandidate(candidate,e,session);
    for(const key of fields) e[key]=data[key];
    await e.save({session});
    return serialize(e,f.clock);
  });
}
async function publication(owner,code,publish) {
  return fsvc.policyWrite(async(f,session)=>{
    fsvc.requireConfigured(f);
    const e = await owned(code,owner,session);
    if(e.canceledAt)p.fail('Canceled events cannot reopen.',409);
    if(!publish&&await require('./programService').allocation(code,session))p.fail('A scheduled event cannot revert to unscheduled.',409);
    if (+f.clock >= +e.openingTime) p.fail('Publication and unpublication are permitted only before Opening Time.',409);
    if (e.isPublished === publish) p.fail(publish?'Event is already published.':'Event is already a draft.',409);
    p.validateWindow(e,f.firstDate);
    if (publish) await checkCandidate({...e.toObject(),isPublished:true},e,session);
    e.isPublished=publish;
    await e.save({session});
    if (publish && !f.datesLocked) { f.datesLocked=true; await f.save({session}); }
    return serialize(e,f.clock);
  });
}
module.exports = { serialize, create, edit, publication };
