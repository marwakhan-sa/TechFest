const {Venue,Allocation,Attendance,Evaluation,Invoice}=require('../models/Final');
const {Entry,Invitation}=require('../models/Registration'),Event=require('../models/Event'),User=require('../models/User');
const c=require('./finalCommon'),p=require('./policy'),fs=require('./festivalService'),fin=require('./financeService');
const {id,find,one,make,plain,stamp,audit,input,whole,mutate,notify,owned,activeEvent}=c;
const reg=()=>require('./registrationService');
const need=e=>e.capacity*(e.format==='Competition'?4:1);
const overlap=(a,b)=>a.day===b.day&&a.start<b.end&&b.start<a.end;
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const timeOrder=(a,b)=>cmp(a.day,b.day)||cmp(a.start,b.start)||cmp(a.eventCode,b.eventCode);
async function allocation(code,s){return one(Allocation,{eventCode:code,active:true},s);}
async function blocks(code,memberIds,s){
 const a=await allocation(code,s);if(!a)return [];
 const others=(await find(Allocation,{active:true,eventCode:{$ne:code},day:a.day},s)).filter(x=>overlap(a,x));
 const entries=await find(Entry,{status:'Confirmed',eventCode:{$in:others.map(x=>x.eventCode)},memberIds:{$in:memberIds}},s);
 return memberIds.map(userId=>({userId,eventCodes:[...new Set(entries.filter(e=>e.memberIds.includes(userId)).map(e=>e.eventCode))]})).filter(x=>x.eventCodes.length);
}
function view(a,venues,includeJudges=false){if(!a)return null;const v=venues.find(x=>x.code===a.venueCode);return {eventCode:a.eventCode,venueCode:a.venueCode,venueName:v?.name||a.venueCode,day:a.day,start:a.start,end:a.end,version:a.version,...(includeJudges?{judgeIds:a.judgeIds}:{})};}
async function decorate(events,s){
 const allocations=await find(Allocation,{active:true,eventCode:{$in:events.map(e=>e.code)}},s),venues=await find(Venue,{},s);
 return events.map(e=>({...e,session:view(allocations.find(a=>a.eventCode===e.code),venues)}));
}
async function saveVenue(u,code,b,mode="upsert"){
 code=input(code,'Venue code',80);
 return mutate(u,mode==='create'?'Create venue':'Save venue',code,b,async(f,s)=>{
  const name=input(b.name,'Venue name',120),seats=whole(b.seats,'Seat count',1);
  const old=await one(Venue,{code},s);
  if(mode==='create'&&old)p.fail('Venue code already exists.',409);
  if(mode==='edit'&&!old)p.fail('Venue not found.',404);
  const alloc=await find(Allocation,{venueCode:code,active:true},s);
  const events=await find(Event,{code:{$in:alloc.map(a=>a.eventCode)}},s);
  const bad=events.filter(e=>need(e)>seats);
  if(bad.length)p.fail('Seat reduction conflicts with '+bad.map(e=>e.code+' (needs '+need(e)+')').join(', '),409);
  if(old&&old.name===name&&old.seats===seats)return {venue:plain(old),message:'Venue unchanged.'};
  const before=plain(old);let v=old;if(v){v.name=name;v.seats=seats;await v.save({session:s});}else v=await make(Venue,{code,name,seats},s);
  await audit('VENUE:'+code,'Venue saved',u,f.clock,before,plain(v),s);return {venue:plain(v),message:'Venue saved.'};
 });
}
async function allocate(u,code,b){
 return mutate(u,'Allocate session',code,b,async(f,s)=>{
  const e=await owned(u,code,s);activeEvent(e);
  const old=await allocation(code,s),version=whole(b.version,'Session version');
  if(version!==(old?.version||0))p.fail('Stale session version. Refresh to obtain current allocation (version '+(old?.version||0)+').',409);
  const day=b.day,start=b.start,end=b.end,venueCode=b.venueCode;
  const validTime=x=>typeof x==='string'&&/^(09|1[0-7]):(00|30)$|^18:00$/.test(x);
  if(!p.days(f.firstDate).includes(day)||!validTime(start)||!validTime(end)||start>=end)p.fail('Select a festival day and a positive session on half-hour boundaries from 09:00 to 18:00.');
  const venue=await one(Venue,{code:venueCode},s);if(!venue)p.fail('Venue not found.',404);
  if(venue.seats<need(e))p.fail('Venue needs at least '+need(e)+' seats for this event.',409);
  const judgeIds=b.judgeIds??[];
  if(!Array.isArray(judgeIds)||judgeIds.some(x=>typeof x!=='string'||!/^[a-fA-F0-9]{24}$/.test(x)))p.fail('Select valid judge accounts.');
  if(e.format==='Workshop'&&judgeIds.length)p.fail('Workshops do not have judges.');
  if(e.format==='Competition'&&(judgeIds.length!==3||new Set(judgeIds).size!==3||await User.countDocuments({_id:{$in:judgeIds},role:'judge'}).session(s)!==3))p.fail('Select three distinct judges.');
  const candidate={eventCode:code,venueCode,day,start,end,judgeIds:[...judgeIds].sort()};
  const moved=!old||['venueCode','day','start','end'].some(k=>old[k]!==candidate[k]);
  const judgesChanged=!old||JSON.stringify([...old.judgeIds].sort())!==JSON.stringify(candidate.judgeIds);
  if(old&&!moved&&!judgesChanged)return {message:'Session unchanged.',allocation:view(old,[venue],true)};
  if(moved&&await one(Attendance,{_id:code},s))p.fail('Attendance has opened; the session and venue are frozen.',409);
  if(judgesChanged&&await Evaluation.exists({eventCode:code,'submissions.0':{$exists:true}}).session(s))p.fail('Judge assignments are frozen after the first submitted evaluation.',409);
  const conflicts=[];
  const neighbors=(await find(Allocation,{eventCode:{$ne:code},active:true,day},s)).filter(x=>overlap(candidate,x));
  for(const a of neighbors){
   if(a.venueCode===venueCode)conflicts.push('Venue '+venueCode+' overlaps '+a.eventCode);
   const judges=a.judgeIds.filter(x=>judgeIds.includes(x));if(judges.length)conflicts.push('Assigned judge(s) overlap '+a.eventCode+' ('+judges.join(', ')+')');
  }
  const entries=await find(Entry,{eventCode:code,status:'Confirmed'},s);
  const others=await find(Entry,{eventCode:{$in:neighbors.map(a=>a.eventCode)},status:'Confirmed',memberIds:{$in:entries.flatMap(x=>x.memberIds)}},s);
  for(const ent of entries)for(const m of ent.roster){
   const codes=[...new Set(others.filter(x=>x.memberIds.includes(m.userId)).map(x=>x.eventCode))];
   if(codes.length)conflicts.push('Entry '+ent._id+' ('+m.name+') overlaps '+codes.join(', '));
  }
  if(conflicts.length)p.fail('Session conflicts: '+conflicts.join('; '),409);
  const before=plain(old);let a=old;
  if(a){Object.assign(a,candidate,{version:a.version+1,updatedAt:f.clock});await a.save({session:s});}
  else a=await make(Allocation,{_id:code,...candidate,version:1,active:true,createdAt:f.clock,updatedAt:f.clock},s);
  await audit(code,!old?'Session allocated':moved?'Session moved':'Judge assignments changed',u,f.clock,before,plain(a),s);
  if(moved){for(const ent of entries)await notify(ent.memberIds,!old?'Session allocated':'Session moved',ent,f.clock,s,day+' '+start+'–'+end+' PKT • '+venue.name);await reg().settle(f,s);}
  return {message:'Session saved.',allocation:view(a,[venue],true)};
 });
}
async function publicProgram(query={}){
 const f=await fs.getFestival(), events=await find(Event,{isPublished:true});
 const list=await reg().metrics(events.map(e=>require('./eventService').serialize(e,f?.clock)));
 const venues=await find(Venue,{});const scheduled=list.filter(e=>e.session&&!e.canceledAt).sort((a,b)=>timeOrder(a.session,b.session));
 if(query.day&&!p.days(f?.firstDate).includes(query.day))p.fail('Invalid festival day.');
 return {festival:fs.publicFestival(f),venues,scheduled:scheduled.filter(e=>(!query.day||e.session.day===query.day)&&(!query.venue||e.session.venueCode===query.venue)),unscheduled:list.filter(e=>!e.session&&!e.canceledAt),canceled:list.filter(e=>e.canceledAt)};
}
async function mySchedule(u){
 const f=await fs.getFestival(),all=await find(Entry,{memberIds:id(u)}), events=await find(Event,{code:{$in:all.map(e=>e.eventCode)}}), venues=await find(Venue,{}), alloc=await find(Allocation,{active:true,eventCode:{$in:events.map(e=>e.code)}});
 const rows=all.map(e=>({...reg().entryView(e),title:events.find(x=>x.code===e.eventCode)?.title,session:view(alloc.find(a=>a.eventCode===e.eventCode),venues)}));
 return {festival:fs.publicFestival(f),confirmed:rows.filter(e=>e.status==='Confirmed'&&e.session).sort((a,b)=>timeOrder(a.session,b.session)),waiting:rows.filter(e=>e.status==='Waiting'),unscheduled:rows.filter(e=>e.status==='Confirmed'&&!e.session),history:rows.filter(e=>!['Confirmed','Waiting'].includes(e.status))};
}
async function adminProgram(){const f=await fs.getFestival(),venues=await find(Venue,{}),events=await find(Event,{isPublished:true}),a=await find(Allocation,{active:true}),att=await find(Attendance,{});return {festival:fs.publicFestival(f),venues,events:events.map(e=>({...require('./eventService').serialize(e,f.clock),session:view(a.find(x=>x.eventCode===e.code),venues,true),attendance:att.find(x=>x.eventCode===e.code)?.status||null}))};}
async function organizerData(u,code){
 const e=await owned(u,code),f=await fs.getFestival(),a=await allocation(code),venues=await find(Venue,{}),att=await one(Attendance,{_id:code});
 const judges=await User.find({role:'judge'}).select('name email').lean();
 const evaluations=await find(Evaluation,{eventCode:code,'submissions.0':{$exists:true}});
 const invoices=await find(Invoice,{eventCode:code});
 return {festival:fs.publicFestival(f),event:require('./eventService').serialize(e,f.clock),allocation:view(a,venues,true),requiredSeats:need(e),venues,judges,attendance:att?{...plain(att),openedAt:stamp(att.openedAt),finalizedAt:stamp(att.finalizedAt),roster:att.roster.map(m=>({...plain(m),settled:fin.settled(invoices.find(i=>i.entryId===m.entryId))}))}:null,judgesFrozen:evaluations.length>0,submittedCount:evaluations.length};
}
async function openAttendance(u,code,b){
 return mutate(u,'Open attendance',code,b,async(f,s)=>{
  const e=await owned(u,code,s);activeEvent(e);
  const old=await one(Attendance,{_id:code},s);if(old)return {message:'Attendance already opened.',status:old.status};
  if(p.state(e,f.clock)!=='Closed'||!await allocation(code,s))p.fail('Registration must be closed and the event scheduled before attendance can open.',409);
  const entries=await find(Entry,{eventCode:code,status:'Confirmed'},s);
  const roster=entries.flatMap(ent=>ent.roster.map(m=>({entryId:ent._id,userId:m.userId,name:m.name,teamName:ent.teamName,captain:m.userId===ent.captain,decision:null})));
  const a=await make(Attendance,{_id:code,eventCode:code,status:'Open',openedAt:f.clock,roster},s);
  await audit(code,'Attendance opened',u,f.clock,null,plain(a),s);return {message:'Attendance opened.',status:a.status};
 });
}
async function markAttendance(u,code,b){
 return mutate(u,'Save attendance',code,b,async(f,s)=>{
  const e=await owned(u,code,s);activeEvent(e);
  const a=await one(Attendance,{_id:code},s);if(!a||a.status!=='Open')p.fail('Attendance is not editable.',409);
  if(!Array.isArray(b.decisions)||!b.decisions.length)p.fail('Provide attendance decisions.');
  const before=plain(a),seen=new Set();
  for(const d of b.decisions){
   const key=d.entryId+':'+d.userId;if(seen.has(key))p.fail('Duplicate attendance decision.');seen.add(key);
   const m=a.roster.find(x=>x.entryId===d.entryId&&x.userId===d.userId);
   if(!m||!['Present','Absent'].includes(d.decision))p.fail('Invalid roster member or attendance decision.');
   if(d.decision==='Present'&&!fin.settled(await one(Invoice,{_id:m.entryId},s)))p.fail(m.name+' cannot be marked present until the invoice is fully settled.',409);
   m.decision=d.decision;
  }
  if(JSON.stringify(before)===JSON.stringify(plain(a)))return {message:'Attendance unchanged.'};
  await a.save({session:s});await audit(code,'Attendance recorded',u,f.clock,before,plain(a),s);return {message:'Attendance saved.'};
 });
}
async function finalizeAttendance(u,code,b){
 return mutate(u,'Finalize attendance',code,b,async(f,s)=>{
  const e=await owned(u,code,s);activeEvent(e);const a=await one(Attendance,{_id:code},s);
  if(!a)p.fail('Open attendance first.',409);if(a.status==='Final')return {message:'Attendance already finalized.'};
  if(a.roster.some(m=>!m.decision))p.fail('Record present or absent for every confirmed member.',409);
  for(const m of a.roster.filter(x=>x.decision==='Present'))if(!fin.settled(await one(Invoice,{_id:m.entryId},s)))p.fail('Present members require settled invoices.',409);
  const before=plain(a);
  if(e.format==='Competition'){
   const ids=[...new Set(a.roster.map(m=>m.entryId))];
   a.eligibility=ids.map(entryId=>{const members=a.roster.filter(m=>m.entryId===entryId),present=members.filter(m=>m.decision==='Present').length,required=Math.ceil(3*members.length/4),captainPresent=members.some(m=>m.captain&&m.decision==='Present'),eligible=captainPresent&&present>=required;return {entryId,present,required,captainPresent,eligible,reason:eligible?'Eligible':(!captainPresent?'Captain absent. ':'')+(present<required?'Only '+present+' of '+required+' required members present.':'')};});
  }
  a.status='Final';a.finalizedAt=f.clock;await a.save({session:s});await audit(code,'Attendance finalized',u,f.clock,before,plain(a),s);return {message:'Attendance finalized.'};
 });
}
async function cancel(u,code,b){
 return mutate(u,'Cancel event',code,b,async(f,s)=>{
  const e=await c.event(code,s);if(e.canceledAt)return {message:'Event already canceled.'};activeEvent(e);
  if(await one(Attendance,{_id:code},s))p.fail('An event cannot be canceled after attendance has opened.',409);
  const reason=p.text(b.reason)||'Canceled by administrator',a=await allocation(code,s),before={event:plain(e),allocation:plain(a)};
  e.canceledAt=f.clock;e.canceledBy=id(u);e.cancelReason=reason;await e.save({session:s});
  if(a){a.active=false;a.version++;a.updatedAt=f.clock;await a.save({session:s});}
  await reg().expireInvites({eventCode:code},'Event canceled',f.clock,s);
  for(const ent of await find(Entry,{eventCode:code},s)){
   const active=['Confirmed','Waiting'].includes(ent.status);
   const outcome=await fin.voidInvoice(ent,e,f,s,'cancel',u);
   if(active){ent.status='Withdrawn';ent.reason=reason;ent.resolvedAt=f.clock;await ent.save({session:s});await reg().unlockEntry(ent,s);}
   if(active||outcome?.changed)await notify(ent.memberIds,'Event canceled',ent,f.clock,s,reason+(outcome?' • Refund due PKR '+(outcome.invoice.refundEntitlement-outcome.invoice.refundPaid):''));
  }
  await audit(code,'Event canceled',u,f.clock,before,{event:plain(e),allocation:plain(a)},s);await reg().settle(f,s);
  return {message:'Event canceled. Eligible waiting claims settled.'};
 });
}
module.exports={need,overlap,allocation,blocks,view,decorate,saveVenue,allocate,publicProgram,mySchedule,adminProgram,organizerData,openAttendance,markAttendance,finalizeAttendance,cancel};
