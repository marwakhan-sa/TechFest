process.env.NODE_ENV='test';
process.env.MONGODB_URI=process.env.TEST_MONGODB_URI||'mongodb://127.0.0.1:27017/festival_test?replicaSet=rs0';
process.env.JWT_SECRET='test-secret';
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const mongoose=require('mongoose');
const request=require('supertest');
const bcrypt=require('bcryptjs');
const app=require('../app');
const User=require('../models/User');
const Session=require('../models/Session');
const Festival=require('../models/Festival');
const Event=require('../models/Event');
const fs=require('../services/festivalService');
const pub=request(app);
let admin,a,b,participant,judge;
const pass='DemoPass123';
async function sign(email){const agent=request.agent(app);const r=await agent.post('/api/auth/login').send({email,password:pass});assert.equal(r.status,200,JSON.stringify(r.body));return agent;}
const base={title:'Tech Workshop',description:'Description',format:'Workshop',capacity:24,fee:4000,openingTime:'2027-01-03T10:00',closingTime:'2027-01-05T12:00'};
function make(agent,code,fields={}){return agent.post('/api/organizer/events').send({...base,code,...fields});}
function publish(agent,code){return agent.patch('/api/organizer/events/'+code+'/publish');}
function edit(agent,code,body){return agent.put('/api/organizer/events/'+code).send(body);}
function clock(value){return admin.patch('/api/admin/festival/clock').send({clock:value});}
async function cleanup(){for(const m of Object.values(require("../models/Final").models))await m.deleteMany({});for(const m of Object.values(require("../models/Registration")).filter(x=>x.modelName))await m.deleteMany({});await Event.deleteMany({});await Festival.deleteMany({});await Session.deleteMany({});await User.deleteMany({});}
before(async()=>{
  await mongoose.connect(process.env.MONGODB_URI);
  if(mongoose.connection.name!=='festival_test'){await mongoose.disconnect();throw Error('Unsafe database: tests must use festival_test');}
  await Promise.all([Event.init(),Festival.init(),Session.init(),User.init()]);
  await require("../models/Final").init();await cleanup();await fs.ensureFestival();
  const hash=await bcrypt.hash(pass,4);
  for(const [role,email,name] of [['administrator','admin@test.pk','Admin'],['organizer','a@test.pk','Organizer A'],['organizer','b@test.pk','Organizer B'],['participant','p@test.pk','Participant'],['judge','j@test.pk','Judge']])await User.create({name,email,password:hash,role,...(role==='participant'&&{academicDivision:'A',university:'University'})});
  [admin,a,b,participant,judge]=await Promise.all(['admin','a','b','p','j'].map(k=>sign(k+'@test.pk')));
});
after(async()=>{if(mongoose.connection.readyState===1){try{if(mongoose.connection.name==='festival_test')await cleanup();}finally{await mongoose.disconnect();}}});
test('initial festival configuration, clock is persistent, admin-only access',async()=>{
  const data={title:'TechFest',firstDate:'2027-01-15',clock:'2027-01-01T09:00'};
  assert.equal((await pub.put('/api/admin/festival').send(data)).status,401);
  for(const agent of [a,participant,judge])assert.equal((await agent.put('/api/admin/festival').send(data)).status,403);
  assert.equal((await admin.put('/api/admin/festival').send({...data,firstDate:'2027-02-30'})).status,400);
  const r=await admin.put('/api/admin/festival').send(data);assert.equal(r.status,200,JSON.stringify(r.body));assert.deepEqual(r.body.festival.dates,['2027-01-15','2027-01-16','2027-01-17']);
  assert.equal((await pub.get('/api/home')).body.festival.clock,data.clock);
  assert.equal((await clock(data.clock)).status,400);
  assert.equal((await clock('2026-12-31T23:59')).status,400);
  assert.equal((await clock('2027-01-01T09:00:01')).status,400);
  assert.equal((await participant.patch('/api/admin/festival/clock').send({clock:'2027-01-03T00:00'})).status,403);
  assert.equal((await admin.put('/api/admin/festival').send({...data,clock:'2027-01-02T00:00'})).status,400);
});
test('create drafts, reject invalid fields, ownership and visibility, date changes must preserve drafts',async()=>{
  const r=await make(a,'W1');assert.equal(r.status,201,JSON.stringify(r.body));assert.equal(r.body.event.state,'Draft');
  assert.equal((await make(b,'W1')).status,409);
  for(const [code,fields] of [['lower',{}],['BADFEE',{fee:4001}],['BADCAP',{capacity:1.5}],['BADTIME',{closingTime:'2027-01-15T00:00'}],['BADTITLE',{title:' '}],['BADWINDOW',{closingTime:base.openingTime}]]) assert.equal((await make(a,code,fields)).status,400);
  for(const agent of [admin,judge,participant])assert.equal((await make(agent,'BADROLE')).status,403);
  assert.equal((await pub.get('/api/events/W1')).status,403);
  assert.equal((await b.get('/api/events/W1')).status,403);
  assert.equal((await a.get('/api/events/W1')).status,200);
  assert.equal((await admin.get('/api/events/W1')).status,200);
  assert.equal((await edit(b,'W1',{title:'Stolen'})).status,403);
  assert.equal((await publish(admin,'W1')).status,403);
  assert.equal((await edit(a,'W1',{code:'NEW'})).status,400);
  assert.equal((await admin.put('/api/admin/festival').send({title:'TechFest',firstDate:'2027-01-05'})).status,409);
  assert.equal((await pub.get('/api/events')).body.total,0);
});
test('publish, permanent date lock, full calendar overlap, rejected edit unchanged, unpublish releases slot',async()=>{
  let r=await publish(a,'W1');assert.equal(r.status,200,JSON.stringify(r.body));
  assert.equal((await pub.get('/api/festival')).body.festival.datesLocked,true);
  assert.equal((await admin.put('/api/admin/festival').send({title:'TechFest',firstDate:'2027-01-16'})).status,409);
  assert.equal((await make(a,'W2')).status,201);assert.equal((await publish(a,'W2')).status,200);
  assert.equal((await make(a,'W3')).status,201);assert.equal((await publish(a,'W3')).status,409);
  assert.equal((await a.get('/api/events/W3')).body.event.state,'Draft');
  assert.equal((await make(b,'BW1')).status,201);assert.equal((await publish(b,'BW1')).status,200);
  assert.equal((await make(a,'C1',{format:'Competition'})).status,201);assert.equal((await publish(a,'C1')).status,200);
  assert.equal((await make(a,'W4',{openingTime:base.closingTime,closingTime:'2027-01-06T12:00'})).status,201);assert.equal((await publish(a,'W4')).status,200);
  const before=(await pub.get('/api/events/W4')).body.event;
  assert.equal((await edit(a,'W4',{openingTime:'2027-01-04T10:00'})).status,409);
  assert.deepEqual((await pub.get('/api/events/W4')).body.event,before);
  assert.equal((await a.patch('/api/organizer/events/W2/unpublish')).status,200);
  assert.equal((await publish(a,'W3')).status,200);
  assert.equal((await pub.get('/api/events/W2')).status,403);
  assert.equal((await a.get('/api/organizer/dashboard')).body.counts.Draft,1);
});
test('simultaneous publication cannot exceed overlap limit',async()=>{
  for(const code of ['R1','R2','R3'])assert.equal((await make(b,code,{openingTime:'2027-01-08T09:00',closingTime:'2027-01-09T09:00'})).status,201);
  const statuses=(await Promise.all(['R1','R2','R3'].map(code=>publish(b,code)))).map(r=>r.status).sort();
  assert.deepEqual(statuses,[200,200,409]);
});
test('clock transitions, exact boundaries, restricted edits, consistent public totals',async()=>{
  assert.equal((await clock('2027-01-03T10:00')).status,200);
  assert.equal((await pub.get('/api/events/W1')).body.event.state,'Open');
  assert.equal((await edit(a,'W1',{fee:100})).status,409);
  assert.equal((await edit(a,'W1',{title:'Updated Title',description:'Updated Description'})).status,200);
  assert.equal((await a.patch('/api/organizer/events/W1/unpublish')).status,409);
  assert.equal((await publish(a,'W2')).status,409);
  assert.equal((await edit(a,'W2',{openingTime:'2027-01-10T10:00',closingTime:'2027-01-11T10:00'})).status,200);
  assert.equal((await participant.get('/api/participant/dashboard')).body.events.some(e=>e.code==='W1'),true);
  assert.equal((await clock('2027-01-05T12:00')).status,200);
  assert.equal((await pub.get('/api/events/W1')).body.event.state,'Closed');
  assert.equal((await pub.get('/api/events/W4')).body.event.state,'Open');
  assert.equal((await clock('2027-01-10T00:00')).status,200);
  const dashboard=(await admin.get('/api/admin/dashboard')).body;
  const listing=(await pub.get('/api/events')).body;
  assert.equal(dashboard.counts.Upcoming,0);assert.equal(dashboard.counts.Open,0);
  assert.equal(dashboard.counts.Closed,listing.total);
  assert.equal(listing.events.length,6);
  assert.equal((await pub.get('/api/home')).body.deadlines.length,0);
  assert.equal((await participant.get('/api/participant/dashboard')).body.events.length,0);
});
test('profile changes only name and university; admin search and role filter',async()=>{
  const r=await participant.put('/api/participant/profile').send({name:'New Name',university:'New University'});assert.equal(r.status,200);assert.equal(r.body.user.name,'New Name');
  assert.equal((await participant.put('/api/participant/profile').send({email:'other@test.pk'})).status,403);
  assert.equal((await participant.get('/api/participant/profile')).body.user.email,'p@test.pk');
  assert.equal((await judge.get('/api/admin/users')).status,403);
  const users=await admin.get('/api/admin/users?search=%20ORGANIZER%20&role=organizer');assert.equal(users.body.total,2);assert.equal(users.body.users[0].password,undefined);
  assert.equal((await admin.get('/api/admin/users?search=organizer&role=judge')).body.total,0);
});
