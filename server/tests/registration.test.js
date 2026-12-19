process.env.NODE_ENV='test';
process.env.MONGODB_URI=process.env.TEST_MONGODB_URI||'mongodb://127.0.0.1:27017/festival_test?replicaSet=rs0';
process.env.JWT_SECRET='test-secret';
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict'),mongoose=require('mongoose'),request=require('supertest'),bcrypt=require('bcryptjs');
const app=require('../app'),User=require('../models/User'),Event=require('../models/Event'),Festival=require('../models/Festival'),Session=require('../models/Session');
const {Team,Invitation,Entry,Notice,init}=require('../models/Registration');
const fs=require('../services/festivalService'),p=require('../services/policy');
const pub=request(app),agents={},users={},pass='DemoPass123';
const path='/api/participant',data=async a=>(await agents[a].get(path+'/registration')).body;
async function ok(promise,status=200){const r=await promise;assert.equal(r.status,status,JSON.stringify(r.body));return r.body;}
const post=(a,url,b)=>agents[a].post(path+url).send(b);
const patch=(a,url,b={})=>agents[a].patch(path+url).send(b);
const enter=(a,code,teamId)=>post(a,'/events/'+code+'/entries',teamId?{teamId}:{});
const withdraw=(a,id,reason)=>agents[a].patch('/api/entries/'+id+'/withdraw').send({reason});
const form=(a,code,name=a+' team')=>ok(post(a,'/teams',{eventCode:code,name}),201);
const invite=(a,id,b)=>ok(post(a,'/teams/'+id+'/invitations',{email:b+'@test.pk'}),201);
const respond=(a,id,verb)=>patch(a,'/invitations/'+id+'/'+verb);
const inspect=async(code,owner='org1')=>ok(agents[owner].get('/api/organizer/events/'+code+'/entries'));
async function cleanup(){for(const m of Object.values(require("../models/Final").models))await m.deleteMany({});for(const model of [Entry,Team,Invitation,Notice,User,Event,Festival,Session])await model.deleteMany({});}
before(async()=>{
 await mongoose.connect(process.env.MONGODB_URI);
 if(mongoose.connection.name!=='festival_test'){await mongoose.disconnect();throw Error('Unsafe database: tests must use festival_test');}
 await Promise.all([User.init(),Event.init(),Festival.init(),Session.init(),init()]);await require("../models/Final").init();await cleanup();await fs.ensureFestival();
 const hash=await bcrypt.hash(pass,4);
 for(const [name,role,division] of [['admin','administrator'],['org1','organizer'],['org2','organizer'],['org3','organizer'],['judge','judge'],['a','participant','A'],['b','participant','B'],['b2','participant','B'],['c','participant','C'],['c2','participant','C'],['x','participant','A'],['y','participant','A'],['z','participant','C'],['q','participant','B'],['r','participant','C'],['s','participant','A'],['t','participant','B'],['v','participant','C'],['w','participant','C']]){
   users[name]=await User.create({name,email:name+'@test.pk',password:hash,role,...(division&&{academicDivision:division,university:'Test'})});
   agents[name]=request.agent(app);await ok(agents[name].post('/api/auth/login').send({email:name+'@test.pk',password:pass}));
 }
 await fs.configure({title:'Festival',firstDate:'2027-02-01',clock:'2027-01-01T09:00'});
 const events=[
 ['W1','Workshop',1,'org1'],['W2','Workshop',1,'org1'],['W3','Workshop',1,'org2'],['W4','Workshop',1,'org2'],['W5','Workshop',1,'org3'],['W6','Workshop',1,'org3'],
 ['C1','Competition',1,'org1'],['C2','Competition',1,'org1'],['C3','Competition',1,'org1'],['C4','Competition',1,'org1'],['C5','Competition',1,'org1'],...Array.from({length:7},(_,i)=>['Q'+(i+1),'Competition',1,'org1'])];
 await fs.policyWrite(async(f,s)=>{
   await Event.insertMany(events.map(([code,format,capacity,owner])=>({...p.eventInput({code,title:code,description:'Test',format,capacity,fee:0,openingTime:'2027-01-02T09:00',closingTime:code==='W2'||code==='C2'?'2027-01-04T09:00':'2027-01-05T09:00'},f.firstDate),organizer:users[owner]._id,isPublished:true})),{session:s});
   f.clock=p.parseMinute('2027-01-02T10:00');f.datesLocked=true;await f.save({session:s});
 });
});
after(async()=>{if(mongoose.connection.readyState===1){try{if(mongoose.connection.name==='festival_test')await cleanup();}finally{await mongoose.disconnect();}}});
test('role access, public vacancies and duplicate concurrent individual requests',async()=>{
 assert.equal((await pub.get(path+'/registration')).status,401);
 for(const a of ['org1','admin','judge'])assert.equal((await agents[a].get(path+'/registration')).status,403);
 assert.equal((await agents.org2.get('/api/organizer/events/W1/entries')).status,403);
 assert.equal((await agents.a.get('/api/organizer/events/W1/entries')).status,403);
 const pair=await Promise.all([enter('x','W1'),enter('x','W1')]);
 assert.deepEqual(pair.map(r=>r.status).sort(),[201,409]);
 assert.equal(await Entry.countDocuments({eventCode:'W1'}),1);
 const e=(await ok(pub.get('/api/events/W1'))).event;
 assert.deepEqual([e.occupancy,e.vacancies,e.queueSize],[1,0,0]);
 assert.equal((await ok(agents.x.get('/api/events/W1'))).event.myStatus,'Confirmed');
});
test('B then A then C; FIFO within a minute; promotion preserves ID and notice history',async()=>{
 const c=(await ok(enter('c','W1'),201)).entry;
 const a=(await ok(enter('a','W1'),201)).entry;
 const b=(await ok(enter('b','W1'),201)).entry;
 const b2=(await ok(enter('b2','W1'),201)).entry;
 assert.equal(c.submittedAt,b2.submittedAt);
 assert.deepEqual((await inspect('W1')).entries.filter(e=>e.status==='Waiting').map(e=>e.id),[b.id,b2.id,a.id,c.id]);
 const x=(await data('x')).entries.find(e=>e.eventCode==='W1');
 assert.equal((await withdraw('org1',x.id)).status,400);
 assert.equal((await withdraw('org2',x.id,'No')).status,403);
 await ok(withdraw('org1',x.id,'Requested cancellation'));
 const promoted=(await data('b')).entries.find(e=>e.id===b.id);
 assert.equal(promoted.status,'Confirmed');assert.equal(promoted.submittedAt,b.submittedAt);assert.ok(promoted.confirmedAt);
 const before=await Notice.countDocuments();await ok(withdraw('org1',x.id,'Again'));assert.equal(await Notice.countDocuments(),before);
 await ok(withdraw('b',b.id));assert.equal((await data('b2')).entries.find(e=>e.id===b2.id).status,'Confirmed');
 await ok(withdraw('b2',b2.id));assert.equal((await data('a')).entries.find(e=>e.id===a.id).status,'Confirmed');
 const retry=(await ok(enter('x','W1'),201)).entry;assert.notEqual(retry.id,x.id);assert.equal(retry.status,'Waiting');
 const notice=(await data('x')).notices.find(n=>n.action==='Entry withdrawn');assert.match(notice.message,/Requested cancellation/);
 await ok(patch('x','/notices/'+notice.id+'/read'));assert.ok((await data('x')).notices.find(n=>n.id===notice.id).readAt);
 assert.equal((await patch('a','/notices/'+notice.id+'/read')).status,404);
});
test('team invitations, exclusivity, decline/revoke, transfer, leave, expiration and all-member entry',async()=>{
 const t=(await form('a','C1')).id, other=(await form('x','C1')).id;
 const i=(await invite('a',t,'b')).id, otherInvite=(await invite('x',other,'b')).id;
 assert.equal((await post('a','/teams/'+t+'/invitations',{email:'b@test.pk'})).status,409);
 assert.equal((await respond('c',i,'accept')).status,403);
 assert.equal((await enter('a','C1',t)).status,400);
 await ok(respond('b',i,'accept'));assert.equal((await data('b')).invitations.find(x=>x.id===otherInvite).status,'Expired');
 assert.equal((await post('b','/teams',{eventCode:'C1',name:'duplicate'})).status,409);
 assert.equal((await post('b','/teams/'+t+'/invitations',{email:'c@test.pk'})).status,403);
 let j=(await invite('a',t,'c')).id;await ok(respond('c',j,'decline'));
 j=(await invite('a',t,'c')).id;await ok(respond('a',j,'revoke'));
 j=(await invite('a',t,'c')).id;await ok(respond('c',j,'accept'));
 const k=(await invite('a',t,'c2')).id;await ok(respond('c2',k,'accept'));
 assert.equal((await post('a','/teams/'+t+'/invitations',{email:'q@test.pk'})).status,409);
 assert.equal((await patch('a','/teams/'+t+'/leave')).status,409);
 await ok(patch('a','/teams/'+t+'/transfer',{memberId:String(users.b._id)}));
 await ok(patch('a','/teams/'+t+'/leave'));
 const pending=(await invite('b',t,'q')).id;
 assert.equal((await enter('c','C1',t)).status,403);
 const e=(await ok(enter('b','C1',t),201)).entry;assert.equal(e.roster.length,3);assert.equal(e.division,'B');
 assert.equal((await data('q')).invitations.find(i=>i.id===pending).status,'Expired');
 assert.equal((await patch('c','/teams/'+t+'/leave')).status,409);
 assert.equal((await patch('b','/teams/'+t+'/transfer',{memberId:String(users.c._id)})).status,409);
 assert.equal((await withdraw('c',e.id)).status,403);
 for(const m of ['b','c','c2'])assert.equal((await data(m)).entries.find(x=>x.id===e.id).status,'Confirmed');
 const teamB=(await form('b','C2')).id;assert.ok(teamB);
 await ok(withdraw('b',e.id));assert.equal((await data('b')).teams.find(t=>t.id===teamB).members.length,1);
 assert.equal((await data('b')).teams.find(x=>x.id===t).activeEntry,null);
 await ok(patch('c','/teams/'+t+'/leave'));
});
test('two competing team submissions for one place, active waiting locks all members, clock expiry',async()=>{
 const t1=(await form('y','C3')).id,t2=(await form('z','C3')).id;
 await ok(respond('r',(await invite('y',t1,'r')).id,'accept'));
 await ok(respond('q',(await invite('z',t2,'q')).id,'accept'));
 const results=await Promise.all([enter('y','C3',t1),enter('z','C3',t2)]);
 assert.deepEqual(results.map(r=>r.body.entry.status).sort(),['Confirmed','Waiting']);
 const wait=results.find(r=>r.body.entry.status==='Waiting').body.entry;
 const win=results.find(r=>r.body.entry.status==='Confirmed').body.entry;
 const w=wait.captain===String(users.y._id)?'y':'z';
 assert.equal((await patch(w,'/teams/'+wait.teamId+'/transfer',{memberId:wait.memberIds.find(i=>i!==wait.captain)})).status,409);
 await ok(withdraw('org1',win.id,'Vacancy'));
 assert.equal((await data(w)).entries.find(e=>e.id===wait.id).status,'Confirmed');
});
test('five-confirmation quota, blocked full-event claims, cross-event ascending code settlement and all blockers',async()=>{
 // a has W1 confirmed. Add four other confirmations.
 for(const code of ['W2','W3','W4','W5'])await ok(enter('a',code),201);
 assert.equal((await data('a')).remaining,0);
 assert.equal((await enter('a','W6')).status,409);
 const t=(await form('a','C4')).id;await ok(respond('b2',(await invite('a',t,'b2')).id,'accept'));
 assert.equal((await enter('a','C4',t)).status,409);assert.equal((await data('a')).teams.find(x=>x.id===t).activeEntry,null);
 const t2=(await form('x','C4')).id;await ok(respond('r',(await invite('x',t2,'r')).id,'accept'));
 const ce=(await ok(enter('x','C4',t2),201)).entry, blocked=(await ok(enter('a','C4',t),201)).entry;
 assert.equal(blocked.status,'Waiting');
 assert.deepEqual((await inspect('C4')).entries.find(e=>e.id===blocked.id).blockingMembers.map(m=>m.name),['a']);
 await ok(enter('b','W6'),201);const w=(await ok(enter('a','W6'),201)).entry;assert.equal(w.status,'Waiting');
 await ok(withdraw('x',ce.id));assert.equal((await inspect('C4')).event.vacancies,1);
 const activeB=(await data('b')).entries.find(e=>e.eventCode==='W6'&&e.status==='Confirmed');await ok(withdraw('b',activeB.id));
 assert.equal((await inspect('W6','org3')).event.vacancies,1);
 const eligible=(await ok(enter('c','W6'),201)).entry;assert.equal(eligible.status,'Confirmed');
 await ok(withdraw('c',eligible.id)); // blocked claim remains, vacancy again
 const w2=(await data('a')).entries.find(e=>e.eventCode==='W2'&&e.status==='Confirmed');
 await ok(withdraw('a',w2.id));
 assert.equal((await data('a')).entries.find(e=>e.id===blocked.id).status,'Confirmed'); // C4 before W6
 assert.equal((await data('a')).entries.find(e=>e.id===w.id).status,'Waiting');assert.equal((await data('a')).remaining,0);
 const w3=(await data('a')).entries.find(e=>e.eventCode==='W3'&&e.status==='Confirmed');await ok(withdraw('a',w3.id));
 assert.equal((await data('a')).entries.find(e=>e.id===w.id).status,'Confirmed');
});
test('concurrent cross-event quota, every blocking member, no changes on rejected action',async()=>{
 const ids={};
 for(let n=1;n<=7;n++){const code='Q'+n;ids[code]=(await form('s',code)).id;await ok(respond('t',(await invite('s',ids[code],'t')).id,'accept'));}
 for(let n=1;n<=4;n++)await ok(enter('s','Q'+n,ids['Q'+n]),201);
 const before=await Notice.countDocuments();
 const pair=await Promise.all([enter('s','Q5',ids.Q5),enter('s','Q6',ids.Q6)]);
 assert.deepEqual(pair.map(r=>r.status).sort(),[201,409]);
 assert.equal(await Notice.countDocuments(),before+2);
 assert.equal((await data('s')).remaining,0);assert.equal((await data('t')).remaining,0);
 const full=(await form('v','Q7')).id;await ok(respond('w',(await invite('v',full,'w')).id,'accept'));
 const occupant=(await ok(enter('v','Q7',full),201)).entry;
 const claim=(await ok(enter('s','Q7',ids.Q7),201)).entry;
 assert.deepEqual((await inspect('Q7')).entries.find(e=>e.id===claim.id).blockingMembers.map(m=>m.name).sort(),['s','t']);
 await ok(withdraw('v',occupant.id));assert.equal((await inspect('Q7')).event.vacancies,1);
 const old=(await data('s')).entries.find(e=>e.eventCode==='Q1'&&e.status==='Confirmed');
 await ok(withdraw('s',old.id));assert.equal((await data('t')).entries.find(e=>e.id===claim.id).status,'Confirmed');
});
test('all crossed closings expire waiting and pending invites at actual closing time; confirmations stand',async()=>{
 const t=(await data('b')).teams.find(t=>t.eventCode==='C2').id;
 const pending=(await invite('b',t,'c')).id;
 const t2=(await form('x','C2')).id;await ok(respond('y',(await invite('x',t2,'y')).id,'accept'));await ok(enter('x','C2',t2),201);
 await ok(respond('q',(await invite('b',t,'q')).id,'accept'));
 const wait=(await ok(enter('b','C2',t),201)).entry;assert.equal(wait.status,'Waiting');
 // Previous pending invite expired at roster lock; make a different one outstanding at closing.
 const t3=(await form('c','C5')).id, inv=(await invite('c',t3,'c2')).id;
 await ok(agents.admin.patch('/api/admin/festival/clock').send({clock:'2027-01-06T09:00'}));
 const bd=await data('b');assert.equal(bd.entries.find(e=>e.id===wait.id).status,'Expired');assert.equal(bd.entries.find(e=>e.id===wait.id).resolvedAt,'2027-01-04T09:00');
 assert.equal(bd.teams.find(e=>e.id===t).activeEntry,null);
 assert.equal((await data('c2')).invitations.find(i=>i.id===inv).resolvedAt,'2027-01-05T09:00');
 assert.ok((await data('x')).entries.some(e=>e.eventCode==='C2'&&e.status==='Confirmed'));
 assert.equal((await enter('q','W1')).status,409);
 assert.equal((await withdraw('x',(await data('x')).entries.find(e=>e.eventCode==='C2'&&e.status==='Confirmed').id)).status,409);
 assert.equal((await data('a')).remaining,0); // closed confirmations still count
});
