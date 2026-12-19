const {Team,Invitation,Entry,Notice} = require('../models/Registration');
const User=require('../models/User'), Event=require('../models/Event');
const fsvc=require('./festivalService'), p=require('./policy');
const finance=()=>require('./financeService'),program=()=>require('./programService'),common=()=>require('./finalCommon');
const ACTIVE=['Confirmed','Waiting'], LIMIT=5, divisionRank={B:0,A:1,C:2};
const sid=x=>String(x?._id||x);
const asc=(a,b)=>a===b?0:a<b?-1:1;
const claimOrder=(a,b)=>divisionRank[a.division]-divisionRank[b.division]||a.sequence-b.sequence;
const find=(M,q,s)=>M.find(q).session(s||null);
const one=(M,q,s)=>M.findOne(q).session(s||null);
const create=async(M,data,s)=>(await M.create([data],{session:s}))[0];
const snapshot=u=>({userId:sid(u),name:u.name,email:u.email,division:u.academicDivision});
const time=p.minuteString;
function entryView(e){return {...e.toObject(),id:e._id,submittedAt:time(e.submittedAt),confirmedAt:time(e.confirmedAt),resolvedAt:time(e.resolvedAt)};}
function inviteView(i,people){return {...i.toObject(),id:i._id,senderName:people[i.sender]?.name||i.sender,recipientName:people[i.recipient]?.name||i.recipient,senderEmail:people[i.sender]?.email,recipientEmail:people[i.recipient]?.email,submittedAt:time(i.submittedAt),resolvedAt:time(i.resolvedAt)};}
async function peopleFor(ids,s){
  const users=await find(User,{_id:{$in:[...new Set(ids)]}},s);
  return Object.fromEntries(users.map(u=>[sid(u),snapshot(u)]));
}
async function notices(recipients,action,source,at,s,reason=''){
  const entryId=source.roster?source._id:undefined, invitationId=source.recipient?source._id:undefined;
  const label=source.teamName? ' • '+source.teamName : entryId?' • Entry '+entryId:'';
  await Notice.insertMany([...new Set(recipients)].map(recipient=>({recipient,eventCode:source.eventCode,
    teamId:source.teamId,teamName:source.teamName,entryId,invitationId,action,
    at,message:source.eventCode+label+': '+action+(reason?' — '+reason:'')})),{session:s});
}
async function eventOpen(code,f,s,format){
  fsvc.requireConfigured(f);
  if(typeof code!=='string'||!/^[A-Z0-9]+$/.test(code))p.fail('Enter a valid Event Code.');
  const e=await one(Event,{code,isPublished:true},s);
  if(!e)p.fail('Published event not found.',404);
  if(p.state(e,f.clock)!=='Open')p.fail('Registration is not open.',409);
  if(format&&e.format!==format)p.fail('This action is only available for '+format.toLowerCase()+' events.',409);
  return e;
}
async function teamFor(id,f,s){
  const t=await one(Team,{_id:id},s);
  if(!t)p.fail('Team not found.',404);
  await eventOpen(t.eventCode,f,s,'Competition');
  return t;
}
function unlocked(t){if(t.activeEntry)p.fail('The roster and captain are locked while an entry is active.',409);}
function captain(t,u){if(t.captain!==sid(u))p.fail('Only the captain may perform this action.',403);}
function memberOf(t,u){if(!t.members.includes(sid(u)))p.fail('You are not a member of this team.',403);}
async function expireInvites(query,reason,at,s){
  for(const i of await find(Invitation,{...query,status:'Pending'},s)){
    i.status='Expired';i.resolvedAt=at;i.reason=reason;await i.save({session:s});
    await notices([i.sender,i.recipient],'Invitation expired',i,at,s,reason);
  }
}
async function formTeam(u,code,name,body={}){
  return common().mutate(u,'Form team',code,body,async(f,s)=>{
    await eventOpen(code,f,s,'Competition');
    name=p.text(name);if(!name||name.length>100)p.fail('Enter a team name (1–100 characters).');
    if(await one(Team,{eventCode:code,members:sid(u)},s))p.fail('You already belong to a team for this competition.',409);
    const t=await create(Team,{eventCode:code,name,captain:sid(u),members:[sid(u)],createdAt:f.clock},s);
    await expireInvites({eventCode:code,recipient:sid(u)},'Joined or formed another team',f.clock,s);
    return {id:t._id,message:'Team created.'};
  });
}
async function invite(u,id,email,body={}){
  return common().mutate(u,'Invite teammate',id,body,async(f,s)=>{
    const t=await teamFor(id,f,s);captain(t,u);unlocked(t);
    const target=await one(User,{email:p.text(email).toLowerCase(),role:'participant'},s);
    if(!target)p.fail('No registered participant with that email.',404);
    if(t.members.length>=4)p.fail('The team already has four members.',409);
    if(await one(Team,{eventCode:t.eventCode,members:sid(target)},s))p.fail('This participant already belongs to a team in this competition.',409);
    if(await one(Invitation,{teamId:id,recipient:sid(target),status:'Pending'},s))p.fail('An outstanding invitation already exists.',409);
    const i=await create(Invitation,{eventCode:t.eventCode,teamId:id,teamName:t.name,sender:sid(u),recipient:sid(target),submittedAt:f.clock,status:'Pending'},s);
    await notices([i.recipient],'Invitation received',i,f.clock,s);
    return {id:i._id,message:'Invitation sent.'};
  });
}
async function resolveInvite(u,id,action,body={}){
  return common().mutate(u,'Resolve invitation'+' '+action,id,body,async(f,s)=>{
    const i=await one(Invitation,{_id:id},s);if(!i)p.fail('Invitation not found.',404);
    const t=await one(Team,{_id:i.teamId},s);if(!t)p.fail('Team not found.',404);
    if(action==='revoke')captain(t,u);else if(i.recipient!==sid(u))p.fail('Only the invitee may respond.',403);
    if(i.status!=='Pending')p.fail('Invitation is no longer outstanding.',409);
    await eventOpen(i.eventCode,f,s,'Competition');unlocked(t);
    if(action==='accept'){
      if(t.members.length>=4)p.fail('The team already has four accepted members.',409);
      if(await one(Team,{eventCode:i.eventCode,members:sid(u)},s))p.fail('You already belong to a team in this competition.',409);
      t.members.push(sid(u));await t.save({session:s});
    }
    i.status={accept:'Accepted',decline:'Declined',revoke:'Revoked'}[action];i.resolvedAt=f.clock;await i.save({session:s});
    await notices([action==='revoke'?i.recipient:t.captain],'Invitation '+i.status.toLowerCase(),i,f.clock,s);
    if(action==='accept')await expireInvites({eventCode:i.eventCode,recipient:sid(u),_id:{$ne:id}},'Joined another team',f.clock,s);
    return {message:'Invitation '+i.status.toLowerCase()+'.'};
  });
}
async function changeTeam(u,id,action,target,body={}){
  return common().mutate(u,'Change team membership'+' '+action,id,body,async(f,s)=>{
    const t=await teamFor(id,f,s);memberOf(t,u);unlocked(t);
    if(action==='leave'){
      if(t.captain===sid(u))p.fail('Transfer captaincy to another accepted member before leaving.',409);
      t.members=t.members.filter(x=>x!==sid(u));
    }else{
      captain(t,u);
      if(target===sid(u)||!t.members.includes(target))p.fail('Select another accepted team member.');
      t.captain=target;
    }
    await t.save({session:s});
    return {message:action==='leave'?'You left the team.':'Captaincy transferred.'};
  });
}
async function allowance(s){
  const confirmed=await find(Entry,{status:'Confirmed'},s), counts=new Map();
  for(const e of confirmed)for(const id of e.memberIds)counts.set(id,(counts.get(id)||0)+1);
  return counts;
}
const blockers=(e,counts)=>e.memberIds.filter(id=>(counts.get(id)||0)>=LIMIT);
function bump(e,counts){for(const id of e.memberIds)counts.set(id,(counts.get(id)||0)+1);}
async function unlockEntry(e,s){if(e.teamId)await Team.updateOne({_id:e.teamId,activeEntry:e._id},{$set:{activeEntry:null}},{session:s});}
async function settle(f,s){
  const counts=await allowance(s);
  const events=(await find(Event,{isPublished:true,canceledAt:null,openingTime:{$lte:f.clock},closingTime:{$gt:f.clock}},s)).sort((a,b)=>asc(a.code,b.code));
  for(const event of events){
    const occupied=await Entry.countDocuments({eventCode:event.code,status:'Confirmed'}).session(s);
    let vacancies=event.capacity-occupied;if(vacancies<=0)continue;
    const queue=(await find(Entry,{eventCode:event.code,status:'Waiting'},s)).sort(claimOrder);
    for(const e of queue){
      if(!vacancies)break;
      if(blockers(e,counts).length||(await program().blocks(event.code,e.memberIds,s)).length)continue;
      const old=entryView(e);
      e.status='Confirmed';e.confirmedAt=f.clock;await e.save({session:s});
      await finance().ensureInvoice(e,event,f,s);
      await common().audit(e.eventCode,'Waiting claim promoted',null,f.clock,old,entryView(e),s);
      bump(e,counts);vacancies--;
      await notices(e.memberIds,'Promoted to confirmed',e,f.clock,s);
    }
  }
}
async function submit(u,code,teamId,body={}){
  return common().mutate(u,'Submit entry',code,body,async(f,s)=>{
    const event=await eventOpen(code,f,s);let team=null,ids=[sid(u)];
    if(event.format==='Competition'){
      if(typeof teamId!=='string')p.fail('Select your team.');
      team=await one(Team,{_id:teamId,eventCode:code},s);if(!team)p.fail('Team not found.',404);
      captain(team,u);unlocked(team);ids=[...team.members];
      if(ids.length<2||ids.length>4)p.fail('A competition entry requires 2 to 4 accepted members.');
    }else if(teamId)p.fail('Workshops accept individual entries only.');
    if(await one(Entry,{eventCode:code,status:{$in:ACTIVE},memberIds:{$in:ids}},s))p.fail('A member already has an active entry for this event.',409);
    const people=await peopleFor(ids,s), roster=ids.map(id=>people[id]);
    if(roster.some(x=>!x))p.fail('Every member must be a registered participant.',409);
    await settle(f,s);
    const occupied=await Entry.countDocuments({eventCode:code,status:'Confirmed'}).session(s);
    const counts=await allowance(s),full=occupied>=event.capacity;
    if(!full && blockers({memberIds:ids},counts).length)p.fail('A place is available, but the confirmed-entry limit of five has been reached by: '+roster.filter(x=>(counts.get(x.userId)||0)>=LIMIT).map(x=>x.name).join(', ')+'.',409);
    if(!full){const conflicts=await program().blocks(code,ids,s);if(conflicts.length)p.fail('Schedule conflict: '+conflicts.map(x=>roster.find(m=>m.userId===x.userId)?.name+' ('+x.eventCodes.join(', ')+')').join('; '),409);}
    const e=await create(Entry,{eventCode:code,teamId:team?._id,teamName:team?.name,captain:sid(u),roster,memberIds:ids,division:people[sid(u)].division,sequence:f.policyVersion,submittedAt:f.clock,confirmedAt:full?null:f.clock,status:full?'Waiting':'Confirmed'},s);
    if(team){team.activeEntry=e._id;await team.save({session:s});await expireInvites({teamId:team._id},'Team roster locked by entry',f.clock,s);}
    if(!full)await finance().ensureInvoice(e,event,f,s);
    await common().audit(code,full?'Waiting claim created':'Entry confirmed',u,f.clock,null,entryView(e),s);
    await notices(ids,full?'Placed on waiting list':'Entry confirmed',e,f.clock,s);
    return {entry:entryView(e),message:full?'Placed on waiting list.':'Entry confirmed.'};
  });
}
async function withdraw(u,id,reason,body={}){
  return common().mutate(u,'Withdraw entry',id,body,async(f,s)=>{
    const e=await one(Entry,{_id:id},s);if(!e)p.fail('Entry not found.',404);
    const event=await one(Event,{code:e.eventCode},s);
    const owner=u.role==='organizer'&&sid(event.organizer)===sid(u);
    if(!owner && !(u.role==='participant'&&e.captain===sid(u)))p.fail('Only the entrant, recorded captain or event owner may withdraw.',403);
    if(e.status==='Withdrawn')return {message:'Entry was already withdrawn.'};
    if(!ACTIVE.includes(e.status))p.fail('This entry is no longer active.',409);
    await eventOpen(e.eventCode,f,s);
    reason=p.text(reason);
    if(owner&&!reason)p.fail('A withdrawal reason is required for organizers.');
    if(reason.length>500)p.fail('Withdrawal reason must be at most 500 characters.');
    const old=entryView(e);
    await finance().voidInvoice(e,event,f,s,owner?'owner':'voluntary',u);
    e.status='Withdrawn';e.reason=reason;e.resolvedAt=f.clock;await e.save({session:s});
    await common().audit(e.eventCode,'Entry withdrawn',u,f.clock,old,entryView(e),s);
    await unlockEntry(e,s);await notices(e.memberIds,'Entry withdrawn',e,f.clock,s,reason);
    await settle(f,s);
    return {message:'Entry withdrawn. Eligible waiting claims have been settled.'};
  });
}
// Called inside the same clock transaction, before publishing the new clock.
async function closeCrossed(oldClock,next,s){
  const events=(await find(Event,{isPublished:true,canceledAt:null,closingTime:{$gt:oldClock,$lte:next}},s))
    .sort((a,b)=>+a.closingTime-+b.closingTime||asc(a.code,b.code));
  for(const event of events){
    const at=event.closingTime;
    await expireInvites({eventCode:event.code},'Registration closed',at,s);
    for(const e of await find(Entry,{eventCode:event.code,status:'Waiting'},s)){
      const old=entryView(e);e.status='Expired';e.resolvedAt=at;e.reason='Registration closed';await e.save({session:s});
      await common().audit(e.eventCode,'Waiting entry expired',null,at,old,entryView(e),s);
      await unlockEntry(e,s);await notices(e.memberIds,'Waiting entry expired',e,at,s,e.reason);
    }
  }
}
async function metrics(events,user){
  const codes=events.map(e=>e.code);
  const entries=await find(Entry,{eventCode:{$in:codes},status:{$in:ACTIVE}});
  const uid=user?.role==='participant'?sid(user):null;
  const history=uid?await find(Entry,{eventCode:{$in:codes},memberIds:uid}):[];
  return program().decorate(events.map(e=>{
    const list=entries.filter(x=>x.eventCode===e.code),occupied=list.filter(x=>x.status==='Confirmed').length;
    const mine=uid&&history.filter(x=>x.eventCode===e.code).sort((a,b)=>b.sequence-a.sequence);
    const own=mine&&(mine.find(x=>ACTIVE.includes(x.status))||mine[0]);
    return {...e,occupancy:occupied,vacancies:e.state==='Canceled'?0:e.capacity-occupied,queueSize:list.filter(x=>x.status==='Waiting').length,...(uid?{myStatus:own?.status||'Not entered',myEntryId:own?._id}: {})};
  }));
}
async function participantData(u){
  const id=sid(u),f=await fsvc.getFestival();
  const entries=(await find(Entry,{memberIds:id})).sort((a,b)=>b.sequence-a.sequence);
  const teams=await find(Team,{members:id});
  const teamEntries=(await find(Entry,{teamId:{$in:teams.map(t=>t._id)}})).sort((a,b)=>b.sequence-a.sequence);
  const invitations=await find(Invitation,{$or:[{recipient:id},{sender:id},{teamId:{$in:teams.map(t=>t._id)}}]});
  const visibleInvites=invitations.filter(i=>i.recipient===id||i.sender===id||teams.some(t=>t._id===i.teamId&&t.captain===id));
  const people=await peopleFor([...teams.flatMap(t=>t.members),...invitations.flatMap(i=>[i.sender,i.recipient])]);
  const events=await find(Event,{isPublished:true});
  const byCode=Object.fromEntries(events.map(e=>[e.code,e]));
  const confirmed=entries.filter(e=>e.status==='Confirmed').length;
  const teamViews=teams.map(t=>({id:t._id,eventCode:t.eventCode,name:t.name,captain:t.captain,members:t.members.map(id=>people[id]),activeEntry:t.activeEntry,
    status:t.activeEntry?teamEntries.find(e=>e._id===t.activeEntry)?.status||'Active':teamEntries.find(e=>e.teamId===t._id)?.status||'Not entered',eventState:byCode[t.eventCode]?p.state(byCode[t.eventCode],f?.clock):'Closed',
    outstanding:invitations.filter(i=>i.teamId===t._id&&i.status==='Pending').map(i=>inviteView(i,people))}));
  const ns=await Notice.find({recipient:id}).sort({at:-1,_id:-1});
  return {festival:fsvc.publicFestival(f),confirmed,remaining:LIMIT-confirmed,entries:entries.map(e=>({...entryView(e),eventState:byCode[e.eventCode]?p.state(byCode[e.eventCode],f?.clock):'Closed'})),teams:teamViews,
    competitions:events.filter(e=>e.format==='Competition'&&p.state(e,f?.clock)==='Open').map(e=>({code:e.code,title:e.title})),
    invitations:visibleInvites.map(i=>({...inviteView(i,people),direction:i.recipient===id?'Received':i.sender===id?'Sent':'Team'})).sort((a,b)=>String(b.submittedAt).localeCompare(String(a.submittedAt))),
    notices:ns.map(n=>({...n.toObject(),id:n._id,at:time(n.at),readAt:time(n.readAt)})),unread:ns.filter(n=>!n.readAt).length};
}
async function readNotice(u,id,body={}){
  return common().mutate(u,'Read notice',id,body,async(f,s)=>{
    const n=await one(Notice,{_id:id,recipient:sid(u)},s);if(!n)p.fail('Notice not found.',404);
    if(!n.readAt){n.readAt=f.clock;await n.save({session:s});}return {message:'Notice marked as read.'};
  });
}
async function organizerData(u,code){
  const f=await fsvc.getFestival(), event=await one(Event,{code});
  if(!event)p.fail('Event not found.',404);
  if(sid(event.organizer)!==sid(u))p.fail('You may inspect only your own events.',403);
  const all=await find(Entry,{eventCode:code}),counts=await allowance();
  const queue=all.filter(e=>e.status==='Waiting').sort(claimOrder);
  const sorted=[...queue,...all.filter(e=>e.status!=='Waiting').sort((a,b)=>a.sequence-b.sequence)];
  const [view]=await metrics([require('./eventService').serialize(event,f?.clock)]);
  const rows=[];for(const e of sorted){const conflicts=e.status==='Waiting'?await program().blocks(code,e.memberIds):[];const limited=blockers(e,counts);rows.push({...entryView(e),position:e.status==='Waiting'?queue.findIndex(x=>x._id===e._id)+1:null,blockingMembers:e.status==='Waiting'?e.roster.filter(m=>limited.includes(m.userId)||conflicts.some(x=>x.userId===m.userId)).map(m=>({...m.toObject(),confirmed:counts.get(m.userId)||0,limitReached:limited.includes(m.userId),conflictingEvents:conflicts.find(x=>x.userId===m.userId)?.eventCodes||[]})):[]});}
  return {festival:fsvc.publicFestival(f),event:view,entries:rows};
}
module.exports={formTeam,invite,resolveInvite,changeTeam,submit,withdraw,closeCrossed,metrics,participantData,readNotice,organizerData,claimOrder,notices,expireInvites,unlockEntry,settle,entryView};
