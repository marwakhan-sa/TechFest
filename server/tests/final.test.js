process.env.NODE_ENV='test';
process.env.MONGODB_URI=process.env.TEST_MONGODB_URI||'mongodb://127.0.0.1:27017/festival_test?replicaSet=rs0';
process.env.JWT_SECRET='test-secret';
const {test,before,after}=require('node:test'),assert=require('node:assert/strict'),mongoose=require('mongoose'),request=require('supertest'),bcrypt=require('bcryptjs');
const app=require('../app'),User=require('../models/User'),Event=require('../models/Event'),Festival=require('../models/Festival'),Session=require('../models/Session');
const R=require('../models/Registration'),F=require('../models/Final'),fs=require('../services/festivalService'),p=require('../services/policy'),fin=require('../services/financeService'),results=require('../services/resultsService');
const agents={},users={},publicAgent=request(app),pass='DemoPass123',ids={};
const api=(a,method,url,b)=>{const req=(a?agents[a]:publicAgent)[method]('/api'+url);return b===undefined?req:req.send(b);};
async function expect(req,status=200){const r=await req;assert.equal(r.status,status,JSON.stringify(r.body));return r.body;}
const uid=n=>String(users[n]._id),alloc=(code,venueCode,start,end,judgeNames=[],version=0,day='2027-02-01',extra={})=>({venueCode,day,start,end,judgeIds:judgeNames.map(uid),version,...extra});
const enter=(a,code,teamId,body={})=>api(a,'post','/participant/events/'+code+'/entries',{...(teamId?{teamId}:{}),...body});
const pay=(a,entry,reference,amount,extra={})=>api(a,'post','/participant/statements/'+entry+'/pay',{reference,amount,...extra});
const decision=(payment,decision,reason='',extra={})=>api('admin','patch','/admin/payments/'+payment,{decision,reason,...extra});
const refund=(entry,transactionId,amount)=>api('admin','post','/admin/statements/'+entry+'/refund',{transactionId,amount});
const session=(a,code,b)=>api(a,'put','/organizer/events/'+code+'/allocation',b);
const clock=t=>api('admin','patch','/admin/festival/clock',{clock:t});
const invoice=async entry=>F.Invoice.findById(entry);
async function cleanup(){for(const M of [...Object.values(F.models),R.Entry,R.Team,R.Invitation,R.Notice,Event,Festival,Session,User])await M.deleteMany({});}
async function team(a,b,code){const {id}=await expect(api(a,'post','/participant/teams',{eventCode:code,name:a+' team'}),201);const i=await expect(api(a,'post','/participant/teams/'+id+'/invitations',{email:b+'@final.test'}),201);await expect(api(b,'patch','/participant/invitations/'+i.id+'/accept',{}));return id;}
async function entries(code){return R.Entry.find({eventCode:code});}
async function configEvent(code,format,capacity,fee,owner){
 return Event.create({code,title:code,description:'Fixture',format,capacity,fee,openingTime:p.parseMinute('2027-01-01T10:00'),closingTime:p.parseMinute('2027-01-05T10:00'),organizer:users[owner]._id,isPublished:true});
}
before(async()=>{
 await mongoose.connect(process.env.MONGODB_URI);if(mongoose.connection.name!=='festival_test'){await mongoose.disconnect();throw Error('Unsafe test database');}
 await Promise.all([User.init(),Event.init(),Festival.init(),Session.init(),R.init(),F.init()]);await cleanup();await fs.ensureFestival();
 const hash=await bcrypt.hash(pass,4);
 for(const [n,role,division] of [['admin','administrator'],['org1','organizer'],['org2','organizer'],['j1','judge'],['j2','judge'],['j3','judge'],['j4','judge'],['a','participant','A'],['b','participant','B'],['c','participant','C'],['d','participant','B'],['e','participant','A'],['f','participant','C'],['g','participant','B'],['h','participant','A'],['z','participant','C']]){
  users[n]=await User.create({name:n,email:n+'@final.test',password:hash,role,...(division?{academicDivision:division,university:'University'}:{})});agents[n]=request.agent(app);await expect(api(n,'post','/auth/login',{email:n+'@final.test',password:pass}));
 }
 await fs.configure({title:'Test Program',firstDate:'2027-02-01',clock:'2027-01-02T10:00'});
 for(const spec of [['W1','Workshop',1,101,'org1'],['W2','Workshop',1,0,'org2'],['W3','Workshop',1,0,'org2'],['W4','Workshop',1,101,'org1'],['W5','Workshop',2,99,'org1'],['W6','Workshop',1,0,'org1'],['W7','Workshop',1,0,'org2'],['C1','Competition',3,0,'org1'],['C2','Competition',1,100,'org2'],['C3','Competition',1,0,'org2']])await configEvent(...spec);
});
after(async()=>{if(mongoose.connection.readyState===1){try{if(mongoose.connection.name==='festival_test')await cleanup();}finally{await mongoose.disconnect();}}});
test('exact invoice discount and midpoint; half-up ranking ties',()=>{
 const event={fee:103,openingTime:new Date(0),closingTime:new Date(120000)};
 assert.deepEqual(fin.invoiceAmounts(event,new Date(59999)),{originalFee:103,discount:21,charge:82,discountPercent:20});
 assert.equal(fin.invoiceAmounts(event,new Date(60000)).charge,103);assert.equal(fin.halfUp(45,10),5);
 const ranked=results.rankRows([{entryId:'a',sequence:2,sums:{Design:300,Execution:300,Impact:300}},{entryId:'b',sequence:1,sums:{Design:300,Execution:300,Impact:300}},{entryId:'c',sequence:0,sums:{Design:299,Execution:300,Impact:300}}]);
 assert.deepEqual(ranked.map(x=>x.entryId),['b','a','c']);assert.deepEqual(ranked.map(x=>x.rank),[1,2,3]);assert.equal(ranked[2].score,'99.88');
});
test('program access, seat bounds, concurrent allocations, back-to-back, stale and idempotent version',async()=>{
 assert.equal((await api('a','put','/admin/venues/X',{name:'X',seats:1})).status,403);
 for(const [code,seats] of [['V1',12],['V2',12],['V3',12],['SMALL',3]])await expect(api('admin','post','/admin/venues',{code,name:code,seats}));
 await expect(api('admin','post','/admin/venues',{code:'NO',name:'No',seats:0}),400);
 await expect(api('admin','post','/admin/venues',{code:'V1',name:'Duplicate',seats:5}),409);
 assert.equal((await expect(api(null,'get','/program'))).unscheduled.length,10);
 await expect(session('org1','C1',alloc('C1','SMALL','09:00','10:00',['j1','j2','j3'])),409);
 await expect(session('org2','W1',alloc('W1','V1','09:00','10:00')),403);
 await expect(session('org1','W1',alloc('W1','V1','09:15','10:00')),400);
 const requests=await Promise.all([session('org1','W1',alloc('W1','V1','09:00','10:00')),session('org2','W2',alloc('W2','V1','09:00','10:00'))]);assert.deepEqual(requests.map(r=>r.status).sort(),[200,409]);
 const winner=requests[0].status===200?'W1':'W2',loser=winner==='W1'?'W2':'W1',owner=winner==='W1'?'org1':'org2',other=winner==='W1'?'org2':'org1';
 await expect(session(other,loser,alloc(loser,'V1','10:00','11:00')));
 const body=alloc(winner,'V1','11:00','12:00',[],1,'2027-02-01',{requestId:'allocation-once'});
 await expect(session(owner,winner,body));await expect(session(owner,winner,body));
 assert.equal((await F.Allocation.findById(winner)).version,2);
 await expect(session(owner,winner,{...body,start:'12:00',end:'13:00'}),409);
 await expect(session(owner,winner,alloc(winner,'V2','12:00','13:00',[],1)),409);
 const view=await expect(api(owner,'get','/organizer/events/'+winner+'/program'));assert.equal(view.allocation.version,2);
 const day=await expect(api(null,'get','/program?day=2027-02-01&venue=V1'));assert.equal(day.scheduled.length,2);
 ids.winner=winner;
});
test('backfill, direct invoice, conflict rejection, full queue despite conflict, move promotion and notices',async()=>{
 // Existing Task 2 confirmation without an invoice.
 const legacy=await R.Entry.create({eventCode:'W5',captain:uid('z'),roster:[{userId:uid('z'),name:'z',email:'z@final.test',division:'C'}],memberIds:[uid('z')],division:'C',sequence:1,submittedAt:p.parseMinute('2027-01-01T11:00'),confirmedAt:p.parseMinute('2027-01-01T11:00'),status:'Confirmed'});
 await fin.backfill();assert.equal((await invoice(legacy._id)).charge,79);await fin.backfill();assert.equal(await F.Invoice.countDocuments({_id:legacy._id}),1);
 await expect(session('org1','W4',alloc('W4','V2','09:00','10:00')));
 await expect(session('org2','W3',alloc('W3','V3','09:00','10:00')));
 const first=(await expect(enter('a','W4',null,{requestId:'entry1'}),201)).entry;ids.w4=first.id;
 assert.equal((await expect(enter('a','W4',null,{requestId:'entry1'}),201)).entry.id,first.id);
 await expect(enter('a','W3'),409);
 const full=(await expect(enter('b','W3'),201)).entry;
 const waiting=(await expect(enter('a','W3'),201)).entry;assert.equal(waiting.status,'Waiting');
 await expect(api('b','patch','/entries/'+full.id+'/withdraw',{}));
 assert.equal((await R.Entry.findById(waiting.id)).status,'Waiting');
 const inspected=await expect(api('org2','get','/organizer/events/W3/entries'));assert.deepEqual(inspected.entries.find(e=>e.id===waiting.id).blockingMembers[0].conflictingEvents,['W4']);
 await expect(session('org1','W4',alloc('W4','V2','10:00','11:00',[],1)));
 assert.equal((await R.Entry.findById(waiting.id)).status,'Confirmed');assert.equal((await invoice(waiting.id)).charge,0);
 const notices=await R.Notice.find({recipient:uid('a'),action:'Session moved'});assert.equal(notices.length,1);
 await expect(session('org1','W4',alloc('W4','V2','09:00','10:00',[],2)),409);
 assert.equal((await F.Allocation.findById('W4')).start,'10:00');
});
test('payments: payer, balance, pending, unique references, rejection, replacement, concurrent verification, refund installments',async()=>{
 const entry=ids.w4;assert.equal((await invoice(entry)).charge,81);
 await expect(pay('b',entry,'bad',81),403);await expect(pay('a',entry,'bad',80),409);
 const first=await expect(pay('a',entry,'  RefOne  ',81,{requestId:'pay1'}));
 assert.equal((await expect(pay('a',entry,'  RefOne  ',81,{requestId:'pay1'}))).paymentId,first.paymentId);
 await expect(pay('a',entry,'RefTwo',81),409);await expect(decision(first.paymentId,'Rejected'),400);
 await expect(decision(first.paymentId,'Rejected','Reference incorrect'));await expect(pay('a',entry,'refONE',81),409);
 const second=await expect(pay('a',entry,'RefTwo',81));
 const two=await Promise.all([decision(second.paymentId,'Verified','',{requestId:'verify1'}),decision(second.paymentId,'Verified','',{requestId:'verify1'})]);assert.deepEqual(two.map(x=>x.status),[200,200]);assert.equal((await invoice(entry)).verifiedAmount,81);
 await expect(pay('a',entry,'RefThree',81),409);
 const report=await expect(api('admin','get','/admin/finance?organizer='+uid('org1')+'&event=W4&search=reftwo'));assert.equal(report.totals.receipts,81);assert.equal(report.statements.length,1);
 await expect(api('a','patch','/entries/'+entry+'/withdraw',{requestId:'withdraw1'}));assert.equal((await invoice(entry)).refundEntitlement,73);
 await expect(refund(entry,'refund1',50));await expect(refund(entry,'refund1',50));await expect(refund(entry,'refund1',1),409);
 const race=await Promise.all([refund(entry,'refund2',20),refund(entry,'refund3',20)]);assert.deepEqual(race.map(x=>x.status).sort(),[200,409]);assert.equal((await invoice(entry)).refundPaid,70);
 assert.equal((await expect(api('a','get','/participant/statements'))).statements.find(s=>s.entryId===entry).refundDue,3);
 await expect(api('admin','post','/admin/events/W4/cancel',{reason:'Venue unavailable'}));assert.equal((await invoice(entry)).refundEntitlement,81);assert.equal((await invoice(entry)).refundPaid,70);
 await expect(refund(entry,'refund4',11));assert.equal((await invoice(entry)).refundPaid,81);
});
test('cancellation releases allocation and active entries, voids pending payment, cannot reopen',async()=>{
 await expect(session('org1','W5',alloc('W5','V2','09:00','10:00')));
 const ent=(await expect(enter('e','W5'),201)).entry;const submitted=await expect(pay('e',ent.id,'pendingcancel',79));
 await expect(api('admin','post','/admin/events/W5/cancel',{reason:'Canceled fixture',requestId:'cancel5'}));
 const notices=await R.Notice.countDocuments({eventCode:'W5',action:'Event canceled'});
 await expect(api('admin','post','/admin/events/W5/cancel',{reason:'Canceled fixture',requestId:'cancel5'}));
 assert.equal(await R.Notice.countDocuments({eventCode:'W5',action:'Event canceled'}),notices);
 assert.equal((await R.Entry.findById(ent.id)).status,'Withdrawn');assert.equal((await F.Payment.findById(submitted.paymentId)).status,'Voided');
 await expect(decision(submitted.paymentId,'Verified'),409);assert.equal((await F.Allocation.findById('W5')).active,false);
 assert.equal((await expect(api(null,'get','/events/W5'))).event.state,'Canceled');await expect(enter('b','W5'),409);
 await expect(session('org1','W5',alloc('W5','V2','09:00','10:00',[],2)),409);
});
test('three judges, seat reduction, judge overlap, participant-team conflict and eligibility setup',async()=>{
 await expect(session('org1','C1',alloc('C1','V2','09:00','10:00',['j1','j1','j2'])),400);
 await expect(session('org1','C1',alloc('C1','V2','09:00','10:00',['j1','j2','j3'])));
 await expect(api('admin','put','/admin/venues/V2',{name:'V2',seats:11}),409);
 await expect(session('org2','C2',alloc('C2','V1','09:00','10:00',['j1','j2','j3'])),409);
 await expect(session('org2','C2',alloc('C2','V1','13:00','14:00',['j1','j2','j3'])));
 await expect(api('j4','get','/judge/competitions/C1'),403);await expect(api('org1','get','/judge/competitions/C1'),403);
 for(const [a,b] of [['c','d'],['e','f'],['g','h']]){
  const t=await team(a,b,'C1');const ent=(await expect(enter(a,'C1',t),201)).entry;ids[a]=ent.id;assert.equal((await invoice(ent.id)).charge,0);
 }
 const t2=await team('a','b','C2');const ent2=(await expect(enter('a','C2',t2),201)).entry;ids.c2=ent2.id;
 await expect(pay('b',ent2.id,'notcaptain',80),403);const payment=await expect(pay('a',ent2.id,'teamPayment',80));
 assert.equal((await expect(api('b','get','/participant/statements'))).statements.find(s=>s.id===ent2.id).canPay,false);
 await expect(decision(payment.paymentId,'Verified'));
 await expect(api('org1','post','/organizer/events/C1/attendance/open',{}),409);
 await expect(api('j1','post','/judge/competitions/C1/teams/'+ids.c+'/submit',{scores:{Design:80,Execution:80,Impact:80}}),409);
});
test('attendance freezes session/roster, unpaid cannot be present, all members must be decided, excluded teams',async()=>{
 const unpaid=(await expect(enter('z','W1'),201)).entry;ids.unpaid=unpaid.id;
 await expect(clock('2027-01-05T10:00'));
 for(const [code,owner] of [['C1','org1'],['C2','org2'],['W1','org1']])await expect(api(owner,'post','/organizer/events/'+code+'/attendance/open',{}));
 await expect(api('admin','post','/admin/events/C1/cancel',{}),409);
 await expect(session('org1','C1',alloc('C1','V2','14:00','15:00',['j1','j2','j3'],1)),409);
 await expect(api('org1','put','/organizer/events/W1/attendance',{decisions:[{entryId:unpaid.id,userId:uid('z'),decision:'Present'}]}),409);
 await expect(api('org1','post','/organizer/events/C1/attendance/finalize',{}),409);
 const decisions=[];for(const [a,b] of [['c','d'],['e','f'],['g','h']]){decisions.push({entryId:ids[a],userId:uid(a),decision:a==='g'?'Absent':'Present'},{entryId:ids[a],userId:uid(b),decision:'Present'});}
 await expect(api('org1','put','/organizer/events/C1/attendance',{decisions}));await expect(api('org1','post','/organizer/events/C1/attendance/finalize',{}));
 const att=await F.Attendance.findById('C1');assert.equal(att.eligibility.filter(x=>x.eligible).length,2);assert.match(att.eligibility.find(x=>x.entryId===ids.g).reason,/Captain absent/);
 await expect(api('org1','put','/organizer/events/C1/attendance',{decisions}),409);
 const me=await expect(api('g','get','/participant/results'));assert.equal(me.results[0].eligibility.eligible,false);
});
test('judge private drafts and revisions, freeze assignments, exact ranking publication and version histories',async()=>{
 const base='/judge/competitions/C1/teams/';
 const submit=(j,entry,scores,extra={})=>api(j,'post',base+entry+'/submit',{scores,...extra});
 await expect(submit('j1',ids.g,{Design:100,Execution:100,Impact:100}),409);
 await expect(submit('j1',ids.c,{Design:100,Execution:100}),400);
 await expect(api('j1','put',base+ids.c+'/draft',{scores:{Design:20}}));
 const scores={Design:80,Execution:80,Impact:80};await expect(submit('j1',ids.c,scores,{requestId:'score1'}));await expect(submit('j1',ids.c,scores,{requestId:'score1'}));
 assert.equal((await F.Evaluation.findOne({entryId:ids.c,judgeId:uid('j1')})).submissions.length,1);
 await expect(session('org1','C1',alloc('C1','V2','09:00','10:00',['j1','j2','j4'],1)),409);
 await expect(api('j1','put',base+ids.c+'/draft',{scores:{Design:99}}));
 const j2=await expect(api('j2','get','/judge/competitions/C1'));assert.equal(j2.teams.find(t=>t.entryId===ids.c).evaluation,null);
 const owner=await expect(api('org1','get','/organizer/events/C1/results'));assert.equal(JSON.stringify(owner).includes('"Design"'),false);
 await expect(api('org1','post','/organizer/events/C1/results/publish',{}),409);
 for(const j of ['j2','j3'])await expect(submit(j,ids.c,scores));
 for(const j of ['j1','j2','j3'])await expect(submit(j,ids.e,{Design:90,Execution:70,Impact:80}));
 await expect(submit('j1',ids.e,{Design:91,Execution:70,Impact:80}));assert.equal((await F.Evaluation.findOne({entryId:ids.e,judgeId:uid('j1')})).submissions.length,2);
 await expect(api('org2','post','/organizer/events/C1/results/publish',{}),403);
 const published=await expect(api('org1','post','/organizer/events/C1/results/publish',{requestId:'publish1'}));assert.equal(published.ranking.version,1);assert.equal(published.ranking.rows[0].entryId,ids.c);assert.equal(published.ranking.rows[0].score,'80.00');assert.equal(published.ranking.rows.length,2);
 await expect(submit('j1',ids.c,{Design:0,Execution:0,Impact:0}),409);
 assert.equal((await expect(api(null,'get','/results?event=C1&version=1'))).ranking.rows[0].score,'80.00');
});
test('appeals: recorded captain, single criterion, exact deadline, stale review, acceptance and rejection, audit privacy',async()=>{
 const appeal=(a,entry,criterion,grounds)=>api(a,'post','/participant/results/'+entry+'/appeal',{criterion,grounds});
 await expect(appeal('d',ids.c,'Design','Wrong'),403);
 const a=await expect(appeal('c',ids.c,'Design','Review design'),200);const b=await expect(appeal('e',ids.e,'Impact','Review impact'),200);
 await expect(appeal('c',ids.c,'Impact','Another'),409);
 // A second competition is published in the same minute and has an unappealed captain.
 await expect(api('org2','put','/organizer/events/C2/attendance',{decisions:[{entryId:ids.c2,userId:uid('a'),decision:'Present'},{entryId:ids.c2,userId:uid('b'),decision:'Present'}]}));
 await expect(api('org2','post','/organizer/events/C2/attendance/finalize',{}));
 for(const j of ['j1','j2','j3'])await expect(api(j,'post','/judge/competitions/C2/teams/'+ids.c2+'/submit',{scores:{Design:80,Execution:85,Impact:90}}));
 await expect(api('org2','post','/organizer/events/C2/results/publish',{}));
 await expect(clock('2027-01-06T10:00')); // exactly first publication + 24 hours
 await expect(appeal('a',ids.c2,'Impact','Too late'),409);
 const rule=(id,body)=>api('admin','patch','/admin/appeals/'+id,body);
 await expect(rule(a.appeal.id,{decision:'Accepted',reason:'Different score',version:1,certifiedScore:80}),400);
 await expect(rule(a.appeal.id,{decision:'Accepted',reason:'Certified review',version:1,certifiedScore:50,requestId:'ruling1'}));
 await expect(rule(a.appeal.id,{decision:'Accepted',reason:'Certified review',version:1,certifiedScore:50,requestId:'ruling1'}));
 assert.equal(await F.Ranking.countDocuments({eventCode:'C1'}),2);
 await expect(rule(b.appeal.id,{decision:'Rejected',reason:'Evidence insufficient',version:1}),409);
 await expect(rule(b.appeal.id,{decision:'Rejected',reason:'Evidence insufficient',version:2}));assert.equal(await F.Ranking.countDocuments({eventCode:'C1'}),2);
 assert.equal((await expect(api(null,'get','/results?event=C1&version=1'))).ranking.rows[0].entryId,ids.c);
 assert.equal((await expect(api(null,'get','/results?event=C1&version=2'))).ranking.rows[0].entryId,ids.e);
 assert.equal((await expect(api('d','get','/participant/results'))).results.find(t=>t.entryId===ids.c).ranking.score,'69.50');
 assert.ok(await R.Notice.exists({recipient:uid('d'),eventCode:'C1',action:'Ranking updated'}));
 await expect(api('j1','get','/admin/audit'),403);const audit=await expect(api('admin','get','/admin/audit?event=C1&action=Appeal%20accepted'));assert.equal(audit.total,1);assert.equal(audit.rows[0].before.ranking.version,1);assert.equal(audit.rows[0].after.ranking.version,2);
});
