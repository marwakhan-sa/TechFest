const {Allocation,Attendance,Evaluation,Ranking,Appeal,Venue}=require('../models/Final');
const {Entry}=require('../models/Registration'),Event=require('../models/Event');
const c=require('./finalCommon'),p=require('./policy'),fs=require('./festivalService'),program=require('./programService'),fin=require('./financeService');
const {id,find,one,make,plain,stamp,audit,input,whole,mutate,notify,owned,activeEvent}=c;
const criteria=['Design','Execution','Impact'];
const latest=(code,s)=>Ranking.findOne({eventCode:code}).sort({version:-1}).session(s||null);
const display=(n,d)=>(fin.halfUp(n*100,d)/100).toFixed(2);
function rankRows(rows){
 const all=rows.map(r=>({...r,weighted:35*r.sums.Design+45*r.sums.Execution+20*r.sums.Impact}));
 all.sort((a,b)=>b.weighted-a.weighted||b.sums.Impact-a.sums.Impact||a.sequence-b.sequence);
 return all.map((r,i)=>({...r,rank:i+1,averages:Object.fromEntries(criteria.map(k=>[k,display(r.sums[k],3)])),score:display(r.weighted,300)}));
}
const rankingView=r=>r?{eventCode:r.eventCode,version:r.version,publishedAt:stamp(r.publishedAt),rows:r.rows.map(x=>({entryId:x.entryId,teamName:x.teamName,rank:x.rank,averages:x.averages,score:x.score}))}:null;
async function judgeContext(u,code,s){
 const e=await c.event(code,s);activeEvent(e);
 const a=await one(Allocation,{eventCode:code,active:true,judgeIds:id(u)},s);
 if(e.format!=='Competition'||!a)p.fail('You are not assigned to this competition.',403);
 const att=await one(Attendance,{_id:code,status:'Final'},s);
 return {e,a,att};
}
async function judgeDashboard(u){
 const f=await fs.getFestival(), alloc=await find(Allocation,{active:true,judgeIds:id(u)}),venues=await find(Venue,{}),events=await find(Event,{code:{$in:alloc.map(a=>a.eventCode)},isPublished:true,canceledAt:null});
 const rows=[];
 for(const e of events){
  const att=await one(Attendance,{_id:e.code}), evaluations=await find(Evaluation,{eventCode:e.code,judgeId:id(u),'submissions.0':{$exists:true}});
  rows.push({code:e.code,title:e.title,session:program.view(alloc.find(a=>a.eventCode===e.code),venues),attendance:att?.status||null,eligible:att?.status==='Final'?att.eligibility.filter(x=>x.eligible).length:0,submitted:evaluations.length,published:!!await latest(e.code)});
 }
 return {festival:fs.publicFestival(f),competitions:rows};
}
async function judgeData(u,code){
 const {e,a,att}=await judgeContext(u,code),f=await fs.getFestival(),venues=await find(Venue,{});
 const eligible=att?.eligibility.filter(x=>x.eligible)||[],entries=await find(Entry,{_id:{$in:eligible.map(x=>x.entryId)}}),evaluations=await find(Evaluation,{eventCode:code,judgeId:id(u)});
 return {festival:fs.publicFestival(f),event:{code,title:e.title},session:program.view(a,venues),attendanceFinal:!!att,published:!!await latest(code),teams:entries.map(ent=>({entryId:ent._id,teamName:ent.teamName,evaluation:(()=>{const v=evaluations.find(x=>x.entryId===ent._id);return v?{...plain(v),submissions:v.submissions.map(x=>({...plain(x),at:stamp(x.at)}))}:null;})()}))};
}
async function evaluate(u,code,entryId,b,submit){
 return mutate(u,submit?'Submit evaluation':'Save evaluation draft',code+':'+entryId,b,async(f,s)=>{
  const {att}=await judgeContext(u,code,s);
  if(!att||!att.eligibility.some(x=>x.entryId===entryId&&x.eligible))p.fail('Only eligible teams can be scored after final attendance.',409);
  if(await latest(code,s))p.fail('Results have been published. Evaluations are locked.',409);
  if(!b.scores||typeof b.scores!=='object'||Array.isArray(b.scores)||Object.keys(b.scores).some(k=>!criteria.includes(k)))p.fail('Enter valid criterion scores.');
  const scores={};for(const key of criteria){if(b.scores[key]===undefined||b.scores[key]===null||b.scores[key]===''){if(submit)p.fail('All three scores are required.');continue;}scores[key]=whole(b.scores[key],key,0,100);}
  let v=await one(Evaluation,{eventCode:code,entryId,judgeId:id(u)},s),before=plain(v);
  if(!v)v=await make(Evaluation,{eventCode:code,entryId,judgeId:id(u),draft:{}},s);
  const prior=v.submissions.at(-1);
  if(submit&&!b.requestId&&!b.transactionId&&prior&&JSON.stringify(prior.scores)===JSON.stringify(scores)&&JSON.stringify(v.draft)===JSON.stringify(scores))return {message:'This submission is already recorded.',version:prior.version};
  if(!submit&&JSON.stringify(v.draft)===JSON.stringify(scores))return {message:'Draft unchanged.'};
  v.draft=scores;
  if(submit)v.submissions.push({version:v.submissions.length+1,author:id(u),at:f.clock,scores});
  await v.save({session:s});
  // Private draft and score contents are not exposed in admin audit before publication.
  if(submit)await audit(code,'Evaluation submitted',u,f.clock,{entryId,version:before?.submissions?.length||0},{entryId,version:v.submissions.length},s);
  return {message:submit?'Evaluation submitted.':'Private draft saved.',version:v.submissions.length};
 });
}
async function ownerResults(u,code){
 const e=await owned(u,code);if(e.format!=='Competition')p.fail('Workshops do not have results.',409);
 const f=await fs.getFestival(),att=await one(Attendance,{_id:code,status:'Final'}),a=await program.allocation(code),r=await latest(code),entries=await find(Entry,{eventCode:code,status:'Confirmed'}),scores=await find(Evaluation,{eventCode:code,'submissions.0':{$exists:true}});
 return {festival:fs.publicFestival(f),event:{code,title:e.title},final:!!att,ranking:rankingView(r),teams:(att?.eligibility||[]).map(x=>({...plain(x),teamName:entries.find(e=>e._id===x.entryId)?.teamName,submitted:scores.filter(v=>v.entryId===x.entryId&&a?.judgeIds.includes(v.judgeId)).length}))};
}
async function publish(u,code,b){
 return mutate(u,'Publish results',code,b,async(f,s)=>{
  const e=await owned(u,code,s);activeEvent(e);if(e.format!=='Competition')p.fail('Workshops do not have rankings.');
  const existing=await latest(code,s);if(existing)return {message:'Results already published.',ranking:rankingView(existing)};
  const a=await program.allocation(code,s),att=await one(Attendance,{_id:code,status:'Final'},s);
  if(!a||!att||a.judgeIds.length!==3)p.fail('Final attendance and three assigned judges are required.',409);
  const qualified=att.eligibility.filter(x=>x.eligible);if(!qualified.length)p.fail('At least one team must qualify.',409);
  const rows=[],entries=[];
  for(const team of qualified){
   const ent=await one(Entry,{_id:team.entryId},s);entries.push(ent);
   const evaluations=await find(Evaluation,{eventCode:code,entryId:ent._id,judgeId:{$in:a.judgeIds},'submissions.0':{$exists:true}},s);
   if(evaluations.length!==3)p.fail('All eligible teams require three submitted evaluations: '+ent.teamName,409);
   const sums=Object.fromEntries(criteria.map(k=>[k,evaluations.reduce((n,v)=>n+v.submissions.at(-1).scores[k],0)]));
   rows.push({entryId:ent._id,teamName:ent.teamName,sequence:ent.sequence,sums});
  }
  const ranking=await make(Ranking,{eventCode:code,version:1,publishedAt:f.clock,publishedBy:id(u),rows:rankRows(rows)},s);
  await audit(code,'Results published',u,f.clock,null,rankingView(ranking),s);
  for(const ent of entries)await notify(ent.memberIds,'Results published',ent,f.clock,s,'Ranking version 1');
  return {message:'Results published.',ranking:rankingView(ranking)};
 });
}
async function publicResults(q){
 const all=await Ranking.find().sort({version:1}),codes=[...new Set(all.map(r=>r.eventCode))],events=await find(Event,{code:{$in:codes},isPublished:true,canceledAt:null});
 const opts=events.map(e=>({code:e.code,title:e.title,versions:all.filter(r=>r.eventCode===e.code).map(r=>r.version)}));
 const code=q.event||opts[0]?.code;const allowed=opts.find(e=>e.code===code);
 const versions=allowed?.versions||[],version=q.version===undefined||q.version===''?versions.at(-1):Number(q.version);
 if(q.event&&!allowed)p.fail('Published competition not found.',404);
 if(q.version&&!versions.includes(version))p.fail('Ranking version not found.',404);
 return {competitions:opts,ranking:rankingView(all.find(r=>r.eventCode===code&&r.version===version))};
}
async function myResults(u){
 const f=await fs.getFestival(),entries=await find(Entry,{memberIds:id(u)}),out=[];
 for(const ent of entries.filter(e=>e.status==='Confirmed')){
  const att=await one(Attendance,{_id:ent.eventCode,status:'Final'}),eligibility=att?.eligibility.find(x=>x.entryId===ent._id);if(!eligibility)continue;
  const first=await one(Ranking,{eventCode:ent.eventCode,version:1}),r=await latest(ent.eventCode),appeal=await one(Appeal,{eventCode:ent.eventCode,entryId:ent._id});
  const deadline=first?new Date(+first.publishedAt+86400000):null;
  out.push({eventCode:ent.eventCode,entryId:ent._id,teamName:ent.teamName,eligibility,ranking:rankingView(r)?.rows.find(x=>x.entryId===ent._id)||null,version:r?.version,appeal:appeal?appealView(appeal):null,deadline:stamp(deadline),canAppeal:!!r&&eligibility.eligible&&ent.captain===id(u)&&!appeal&&+f.clock<+deadline});
 }
 return {festival:fs.publicFestival(f),results:out};
}
function appealView(a){return {...plain(a),id:a._id,filedAt:stamp(a.filedAt),decidedAt:stamp(a.decidedAt)};}
async function fileAppeal(u,entryId,b){
 return mutate(u,'File appeal',entryId,b,async(f,s)=>{
  const ent=await one(Entry,{_id:entryId},s);if(!ent)p.fail('Entry not found.',404);
  if(ent.captain!==id(u))p.fail('Only the recorded captain may appeal.',403);
  const first=await one(Ranking,{eventCode:ent.eventCode,version:1},s),r=await latest(ent.eventCode,s);if(!first||!r.rows.some(x=>x.entryId===entryId))p.fail('Only ranked teams may appeal.',409);
  if(+f.clock>=+first.publishedAt+86400000||+f.clock<+first.publishedAt)p.fail('The 24-hour appeal window has closed.',409);
  if(await one(Appeal,{eventCode:ent.eventCode,entryId},s))p.fail('This team has already appealed.',409);
  if(!criteria.includes(b.criterion))p.fail('Choose one criterion.');
  const grounds=input(b.grounds,'Written grounds',2000);
  const a=await make(Appeal,{eventCode:ent.eventCode,entryId,teamName:ent.teamName,captain:id(u),criterion:b.criterion,grounds,filedAt:f.clock,filedVersion:r.version,status:'Pending'},s);
  await audit(ent.eventCode,'Appeal filed',u,f.clock,null,appealView(a),s);return {message:'Appeal filed.',appeal:appealView(a)};
 });
}
async function adminAppeals(){
 const appeals=await find(Appeal,{});const rows=[];
 for(const a of appeals){const r=await latest(a.eventCode);rows.push({...appealView(a),currentVersion:r?.version,currentAverage:r?.rows.find(x=>x.entryId===a.entryId)?.averages[a.criterion]});}return {appeals:rows};
}
async function rule(u,appealId,b){
 return mutate(u,'Rule on appeal',appealId,b,async(f,s)=>{
  const a=await one(Appeal,{_id:appealId},s);if(!a)p.fail('Appeal not found.',404);
  if(!['Accepted','Rejected'].includes(b.decision))p.fail('Choose Accepted or Rejected.');
  const reason=input(b.reason,'Decision reason',2000);
  if(a.status!=='Pending'){
   if(a.status===b.decision&&a.reason===reason&&(b.decision==='Rejected'||a.certifiedScore===b.certifiedScore))return {message:'Appeal decision already recorded.'};
   p.fail('This appeal has already been ruled on.',409);
  }
  const r=await latest(a.eventCode,s);
  if(whole(b.version,'Reviewed ranking version',1)!==r.version)p.fail('Ranking has changed. Refresh and review the current version before ruling.',409);
  const before={appeal:appealView(a),ranking:rankingView(r)},ent=await one(Entry,{_id:a.entryId},s);
  a.status=b.decision;a.reason=reason;a.decidedAt=f.clock;a.decidedBy=id(u);a.decisionVersion=r.version;
  let next=r;
  if(b.decision==='Accepted'){
   const score=whole(b.certifiedScore,'Certified score',0,100),target=r.rows.find(x=>x.entryId===a.entryId);
   if(score*3===target.sums[a.criterion])p.fail('Certified score must differ from the current disputed average.');
   a.certifiedScore=score;
   const rows=r.rows.map(row=>({...row,sums:{...row.sums,...(row.entryId===a.entryId?{[a.criterion]:score*3}:{})}}));
   next=await make(Ranking,{eventCode:a.eventCode,version:r.version+1,publishedAt:f.clock,publishedBy:id(u),appealId:a._id,rows:rankRows(rows)},s);
   a.newVersion=next.version;
  }
  await a.save({session:s});
  await audit(a.eventCode,'Appeal '+a.status.toLowerCase(),u,f.clock,before,{appeal:appealView(a),ranking:rankingView(next)},s);
  const recipients=new Set([a.captain]);
  if(next!==r)for(const row of next.rows){const old=r.rows.find(x=>x.entryId===row.entryId);if(old.rank!==row.rank||old.score!==row.score){const entry=await one(Entry,{_id:row.entryId},s);const members=entry.memberIds.filter(x=>!recipients.has(x));for(const member of members)recipients.add(member);await notify(members,'Ranking updated',entry,f.clock,s,'Version '+next.version+' • rank '+row.rank+' • score '+row.score);}}
  await notify([a.captain],'Appeal '+a.status.toLowerCase(),ent,f.clock,s,reason+(next!==r?' • Ranking version '+next.version+' • Rank '+next.rows.find(x=>x.entryId===a.entryId).rank+' • Score '+next.rows.find(x=>x.entryId===a.entryId).score:''));
  return {message:'Appeal '+a.status.toLowerCase()+'.',version:next.version};
 });
}
module.exports={criteria,rankRows,judgeDashboard,judgeData,evaluate,ownerResults,publish,publicResults,myResults,fileAppeal,adminAppeals,rule};
