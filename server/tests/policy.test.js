const {test}=require('node:test');
const assert=require('node:assert/strict');
const p=require('../services/policy');
const d=s=>p.parseMinute('2027-01-'+s);
const ev=(code,open,close,extra={})=>({code,title:'Tech '+code,format:'Workshop',fee:100,capacity:12,openingTime:d(open),closingTime:d(close),isPublished:true,...extra});
test('PKT minutes, date rollover, leap years, invalid dates/seconds',()=>{
  assert.equal(+p.parseMinute('2027-01-10T00:00'),+new Date('2027-01-09T19:00Z'));
  assert.equal(p.minuteString(p.parseMinute('2027-01-10T04:59')),'2027-01-10T04:59');
  assert.deepEqual(p.days('2028-02-28'),['2028-02-28','2028-02-29','2028-03-01']);
  assert.throws(()=>p.dateOnly('2027-02-29'));
  for(const s of ['2027-01-10T12:00:01','2027-01-10T24:00','2027-02-30T01:00','2027-01-10T00:00Z'])assert.throws(()=>p.parseMinute(s));
});
test('strict calendar cutoff and opening before closing',()=>{
  p.validateWindow(ev('X','01T10:00','09T23:59'),'2027-01-10');
  assert.throws(()=>p.validateWindow(ev('X','01T10:00','10T00:00'),'2027-01-10'));
  assert.throws(()=>p.validateWindow(ev('X','01T10:00','01T10:00'),'2027-01-10'));
});
test('event field boundaries, integer and type rules',()=>{
  const base={code:'A001',title:'  A  ',description:'  desc ',format:'Workshop',capacity:1,fee:0,openingTime:'2027-01-01T10:00',closingTime:'2027-01-09T23:59'};
  assert.equal(p.eventInput(base,'2027-01-10').title,'A');
  p.eventInput({...base,capacity:24,fee:4000},'2027-01-10');
  for(const change of [{code:'a1'},{code:' A'},{code:'A\n'},{title:' '},{description:''},{format:'Talk'},{capacity:0},{capacity:25},{capacity:1.1},{capacity:'2'},{fee:-1},{fee:4001},{fee:1.5}])assert.throws(()=>p.eventInput({...base,...change},'2027-01-10'));
});
test('state boundaries, draft stays Draft, multi-boundary clock',()=>{
  const a=ev('A','03T10:00','03T11:00'), b=ev('B','04T10:00','04T11:00');
  assert.equal(p.state(a,d('03T09:59')),'Upcoming');
  assert.equal(p.state(a,d('03T10:00')),'Open');
  assert.equal(p.state(a,d('03T10:59')),'Open');
  assert.equal(p.state(a,d('03T11:00')),'Closed');
  assert.deepEqual(p.counts([a,b,{...a,isPublished:false}],d('05T00:00')),{Draft:1,Upcoming:0,Open:0,Closed:2});
});
test('maximum two overlaps, adjacent boundaries, competition and draft exemptions',()=>{
  const a=ev('A','03T10:00','03T12:00'),b=ev('B','03T11:00','03T13:00'),c=ev('C','03T11:30','03T13:00');
  p.checkOverlap([a,b]);assert.throws(()=>p.checkOverlap([a,b,c]));
  p.checkOverlap([a,b,{...c,format:'Competition'}]);p.checkOverlap([a,b,{...c,isPublished:false}]);
  p.checkOverlap([a,b,ev('D','03T12:00','03T14:00')]); // one closes exactly when another opens
  p.checkOverlap([a,ev('E','03T09:00','03T11:00'),ev('F','03T11:00','03T13:00')]); // pairwise overlap not necessarily triple
});
test('catalog state ordering, descending text ties, filters and six per page',()=>{
  const clock=d('05T12:00');
  const all=[ev('2','06T10:00','08T10:00'),ev('10','06T10:00','08T10:00'),ev('Z','01T10:00','02T10:00'),ev('A','01T10:00','07T10:00',{fee:0}),ev('B','06T10:00','07T10:00',{format:'Competition'}),ev('C','06T10:00','07T10:00'),ev('D','06T10:00','09T10:00'),ev('HIDDEN','06T10:00','07T10:00',{isPublished:false})];
  let r=p.catalog(all,clock);
  assert.equal(r.total,7);assert.deepEqual(r.events.map(e=>e.code),['C','B','2','10','D','A']);
  assert.deepEqual(p.catalog(all,clock,{page:2}).events.map(e=>e.code),['Z']);
  assert.deepEqual(p.catalog(all,clock,{search:'  TECH b ',format:'Competition',state:'Upcoming'}).events.map(e=>e.code),['B']);
  assert.equal(p.catalog(all,clock,{search:'not found'}).total,0);
  assert.equal(p.catalog(all,clock,{sort:'feeAsc'}).events[0].code,'A');
  assert.equal(p.catalog(all,clock,{sort:'feeDesc'}).events[0].code,'Z');
  assert.equal(p.catalog(all,clock,{sort:'closingDesc'}).events[0].code,'D');
  assert.equal(p.catalog(all,clock,{sort:'closingAsc'}).events[0].code,'Z');
  assert.deepEqual(p.deadlines(all,clock).map(e=>e.code),['C','B','A']);
});
