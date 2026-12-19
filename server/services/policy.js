const AppError = require('../utils/AppError');
const PKT_OFFSET = 5 * 60 * 60 * 1000;
const STATES = ['Upcoming', 'Open', 'Closed', 'Canceled'];
const FORMATS = ['Workshop', 'Competition'];
const fail = (message, status = 400) => { throw new AppError(status, message); };
const text = (value) => typeof value === 'string' ? value.trim() : '';
function dateOnly(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) fail('Enter a valid First Festival Date.');
  const d = new Date(value + 'T00:00:00Z');
  if (!Number.isFinite(+d) || d.toISOString().slice(0, 10) !== value || value < '1000-01-01' || value > '9999-12-29') fail('Enter a valid calendar date.');
  return value;
}
function parseMinute(value, label = 'Date and time') {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) fail(label + ' must be a Pakistan date and time with minute precision.');
  const d = new Date(value + ':00+05:00');
  if (!Number.isFinite(+d) || new Date(+d + PKT_OFFSET).toISOString().slice(0,16) !== value) fail(label + ' is invalid.');
  return d;
}
function minuteString(value) {
  return value == null ? null : new Date(+new Date(value) + PKT_OFFSET).toISOString().slice(0,16);
}
function days(first) {
  if (!first) return [];
  return [0,1,2].map(i => new Date(+new Date(first + 'T00:00:00Z') + i * 86400000).toISOString().slice(0,10));
}
function configured(f) { return Boolean(f?.firstDate && f.clock && f.title); }
function validateWindow(e, firstDate) {
  if (+e.openingTime >= +e.closingTime) fail('Opening Time must precede Closing Time.');
  if (+e.closingTime >= +parseMinute(firstDate + 'T00:00')) fail('Closing Time must be strictly before midnight (00:00 PKT) on the first festival date.');
}
function eventInput(body, firstDate) {
  const code = typeof body.code === 'string' ? body.code : '';
  if (!code || /[^A-Z0-9]/.test(code)) fail('Event Code must contain only uppercase English letters and digits.');
  const title = text(body.title), description = text(body.description);
  if (!title || !description) fail('Title and Description must not be blank.');
  if (!FORMATS.includes(body.format)) fail('Format must be Workshop or Competition.');
  if (!Number.isInteger(body.capacity) || body.capacity < 1 || body.capacity > 24) fail('Capacity must be a whole number from 1 to 24.');
  if (!Number.isInteger(body.fee) || body.fee < 0 || body.fee > 4000) fail('Entry Fee must be a whole number from PKR 0 to 4,000.');
  const e = { code, title, description, format: body.format, capacity: body.capacity, fee: body.fee,
    openingTime: parseMinute(body.openingTime, 'Opening Time'), closingTime: parseMinute(body.closingTime, 'Closing Time') };
  validateWindow(e, firstDate);
  return e;
}
function state(e, clock) {
  if (!e.isPublished) return 'Draft';
  if (e.canceledAt) return 'Canceled';
  if (+clock < +e.openingTime) return 'Upcoming';
  return +clock < +e.closingTime ? 'Open' : 'Closed';
}
function checkOverlap(events) {
  const boundaries = [];
  for (const e of events) {
    if (!e.isPublished || e.canceledAt || e.format !== 'Workshop') continue;
    boundaries.push([+e.openingTime, 1], [+e.closingTime, -1]);
  }
  boundaries.sort((a,b) => a[0]-b[0] || a[1]-b[1]); // close before open
  let active = 0;
  for (const [,delta] of boundaries) {
    active += delta;
    if (active > 2) fail('Publication constraint: at most two published workshop registration windows per organizer may overlap at any instant.', 409);
  }
}
const tie = (a,b) => a.code === b.code ? 0 : a.code > b.code ? -1 : 1;
const closing = (a,b) => +a.closingTime - +b.closingTime;
function sortEvents(events, sort = 'default', clock) {
  if (!['default','feeAsc','feeDesc','closingAsc','closingDesc'].includes(sort)) fail('Invalid sort option.');
  const compare = {
    default: (a,b) => STATES.indexOf(state(a,clock))-STATES.indexOf(state(b,clock)) || closing(a,b),
    feeAsc: (a,b) => a.fee-b.fee, feeDesc: (a,b) => b.fee-a.fee,
    closingAsc: closing, closingDesc: (a,b) => closing(b,a),
  }[sort];
  if (!compare || typeof compare !== 'function') fail('Invalid sort option.');
  return [...events].sort((a,b) => compare(a,b) || tie(a,b));
}
function catalog(events, clock, query = {}) {
  const search = text(query.search).toLowerCase();
  const format = query.format || '', filter = query.state || '';
  if (format && !FORMATS.includes(format)) fail('Invalid format filter.');
  if (filter && !STATES.includes(filter)) fail('Invalid state filter.');
  const matches = events.filter(e => e.isPublished && e.title.toLowerCase().includes(search) &&
    (!format || e.format === format) && (!filter || state(e,clock) === filter));
  const sorted = sortEvents(matches, query.sort || 'default', clock);
  const raw = Number(query.page ?? 1);
  if (!Number.isInteger(raw) || raw < 1) fail('Page must be a positive integer.');
  const total = sorted.length, pages = Math.max(1, Math.ceil(total/6)), page = Math.min(raw,pages);
  return { events: sorted.slice((page-1)*6,page*6), total, pages, page };
}
function deadlines(events, clock) {
  return events.filter(e=>e.isPublished && !e.canceledAt && +e.closingTime > +clock).sort((a,b)=>closing(a,b)||tie(a,b)).slice(0,3);
}
function counts(events, clock) {
  const totals = { Draft: 0, Upcoming: 0, Open: 0, Closed: 0 };
  for (const e of events) totals[state(e,clock)] = (totals[state(e,clock)] || 0) + 1;
  return totals;
}
module.exports = { dateOnly, parseMinute, minuteString, days, configured, validateWindow, eventInput, state, checkOverlap, catalog, deadlines, counts, sortEvents, text, fail };
