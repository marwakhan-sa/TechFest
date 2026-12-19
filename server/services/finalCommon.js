const crypto=require('crypto');
const {Operation,Audit}=require('../models/Final');
const Event=require('../models/Event'),fs=require('./festivalService'),p=require('./policy');
const id=x=>String(x?._id||x);
const find=(M,q,s)=>M.find(q).session(s||null);
const one=(M,q,s)=>M.findOne(q).session(s||null);
const make=async(M,data,s)=>(await M.create([data],{session:s}))[0];
const plain=x=>x?.toObject?x.toObject():x;
const actor=u=>u?{id:id(u),name:u.name,role:u.role}:{id:'System',name:'System',role:'system'};
const stamp=p.minuteString;
const audit=(eventCode,action,u,at,before,after,s)=>make(Audit,{eventCode,action,actor:actor(u),at,before:plain(before)??null,after:plain(after)??null},s);
const input=(v,label,max=300)=>{const a=p.text(v);if(!a||a.length>max)p.fail(label+' is required (1–'+max+' characters).');return a;};
const whole=(x,label,min=0,max=Number.MAX_SAFE_INTEGER)=>{if(!Number.isSafeInteger(x)||x<min||x>max)p.fail(label+' must be a whole number from '+min+' to '+max+'.');return x;};
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const norm=x=>input(x,'Transaction ID',120).toLowerCase();
async function mutate(u,action,target,body,work){
 const b=body||{},raw=b.transactionId??b.requestId;
 if(b.transactionId!==undefined&&b.requestId!==undefined&&norm(b.transactionId)!==norm(b.requestId))p.fail('Use one transaction ID per operation.');
 const key=raw===undefined?null:norm(raw);
 const payload={...b};delete payload.requestId;delete payload.transactionId;
 const fingerprint=crypto.createHash('sha256').update(JSON.stringify(canonical(payload))).digest('hex');
 return fs.policyWrite(async(f,s)=>{
  fs.requireConfigured(f);
  if(key){
   const previous=await one(Operation,{_id:key},s);
   if(previous){
    if(previous.actorId!==id(u)||previous.action!==action||previous.target!==target||previous.fingerprint!==fingerprint)p.fail('Transaction ID has already been used for a different operation.',409);
    return previous.result;
   }
  }
  const result=await work(f,s);
  if(key)await make(Operation,{_id:key,actorId:id(u),action,target,fingerprint,result,at:f.clock},s);
  return result;
 });
}
async function event(code,s){const e=await one(Event,{code},s);if(!e)p.fail('Event not found.',404);return e;}
async function owned(u,code,s){const e=await event(code,s);if(id(e.organizer)!==id(u))p.fail('Only the event owner may perform this action.',403);return e;}
function activeEvent(e){if(!e.isPublished||e.canceledAt)p.fail('Event must be published and not canceled.',409);}
const notify=async(ids,action,e,at,s,reason='')=>require('./registrationService').notices(ids,action,e,at,s,reason);
module.exports={id,find,one,make,plain,actor,stamp,audit,input,whole,mutate,event,owned,activeEvent,notify,norm};
