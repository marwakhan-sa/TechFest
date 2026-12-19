const {Invoice,Payment,Refund}=require('../models/Final'),{Entry}=require('../models/Registration'),Event=require('../models/Event'),User=require('../models/User');
const c=require('./finalCommon'),p=require('./policy'),fs=require('./festivalService');
const {id,find,one,make,plain,stamp,audit,input,whole,mutate,notify}=c;
const halfUp=(n,d)=>Math.floor((2*n+d)/(2*d));
function invoiceAmounts(event,confirmedAt){
 const originalFee=event.fee;
 const early=2*+confirmedAt < +event.openingTime + +event.closingTime;
 const charge=early?halfUp(originalFee*80,100):originalFee;
 return {originalFee,discount:originalFee-charge,charge,discountPercent:early?20:0};
}
async function ensureInvoice(e,event,f,s){
 if(!e.confirmedAt)return null;
 let i=await one(Invoice,{_id:e._id},s);if(i)return i;
 const data=invoiceAmounts(event,e.confirmedAt);
 i=await make(Invoice,{_id:e._id,entryId:e._id,eventCode:e.eventCode,payerId:e.captain,...data,confirmedAt:e.confirmedAt,voided:e.status==='Withdrawn'||!!event.canceledAt,voidReason:e.status==='Withdrawn'?'Entry withdrawn':event.canceledAt?'Event canceled':undefined},s);
 await audit(e.eventCode,'Invoice created',null,f.clock,null,plain(i),s);return i;
}
async function backfill(){
 const entries=await Entry.find({confirmedAt:{$ne:null,$exists:true}}).select('_id').lean();
 if(!entries.length)return;
 const ids=await Invoice.find({_id:{$in:entries.map(e=>e._id)}}).distinct('_id');
 if(ids.length===entries.length)return;
 await fs.policyWrite(async(f,s)=>{
  for(const e of await find(Entry,{confirmedAt:{$ne:null,$exists:true}},s)){
   const ev=await one(Event,{code:e.eventCode},s);if(ev)await ensureInvoice(e,ev,f,s);
  }
 });
}
const settled=i=>!!i&&!i.voided&&i.verifiedAmount===i.charge;
function summary(i){
 return {...plain(i),id:i._id,confirmedAt:stamp(i.confirmedAt),balance:i.voided?0:i.charge-i.verifiedAmount,refundDue:i.refundEntitlement-i.refundPaid,settled:settled(i),status:i.voided?'Voided':settled(i)?'Settled':'Outstanding'};
}
async function statement(i,s){
 const payments=await find(Payment,{entryId:i.entryId},s),refunds=await find(Refund,{entryId:i.entryId},s);
 return {...summary(i),payments:payments.sort((a,b)=>+a.submittedAt-+b.submittedAt).map(x=>({...plain(x),id:x._id,submittedAt:stamp(x.submittedAt),decidedAt:stamp(x.decidedAt)})),refunds:refunds.sort((a,b)=>+a.at-+b.at).map(x=>({...plain(x),id:x._id,at:stamp(x.at)}))};
}
async function voidInvoice(e,event,f,s,kind,u){
 const i=await ensureInvoice(e,event,f,s);if(!i)return;
 const before=summary(i);
 const entitlement=kind==='voluntary'?halfUp(i.verifiedAmount*90,100):i.verifiedAmount;
 i.voided=true;i.voidReason=kind==='cancel'?'Event canceled':kind==='owner'?'Organizer withdrawal':'Voluntary withdrawal';
 i.refundEntitlement=entitlement;await i.save({session:s});
 for(const payment of await find(Payment,{entryId:e._id,status:'Pending'},s)){
  const old=plain(payment);payment.status='Voided';payment.reason=i.voidReason;payment.decidedAt=f.clock;payment.decidedBy='System';await payment.save({session:s});
  await audit(e.eventCode,'Payment voided',null,f.clock,old,plain(payment),s);
 }
 if(JSON.stringify(before)!==JSON.stringify(summary(i)))await audit(e.eventCode,'Invoice void / refund entitlement',u,f.clock,before,summary(i),s);
 return {changed:before.refundEntitlement!==entitlement,invoice:i};
}
async function invoiceEntry(entryId,f,s){
 const e=await one(Entry,{_id:entryId},s);if(!e)p.fail('Entry not found.',404);
 const ev=await c.event(e.eventCode,s);const i=await ensureInvoice(e,ev,f,s);if(!i)p.fail('No confirmation invoice exists for this entry.',409);
 return {e,ev,i};
}
async function pay(u,entryId,b){
 return mutate(u,'Submit payment',entryId,b,async(f,s)=>{
  const {e,ev,i}=await invoiceEntry(entryId,f,s);
  if(i.payerId!==id(u))p.fail('Only the recorded payer may submit payment.',403);
  const reference=input(b.reference,'Payment reference',120),referenceKey=reference.toLowerCase();
  const amount=whole(b.amount,'Payment amount',1,4000);
  const existing=await one(Payment,{referenceKey},s);
  if(existing){
   if(existing.entryId===entryId&&existing.payerId===id(u)&&existing.amount===amount&&['Pending','Verified'].includes(existing.status))return {message:'Payment submission already recorded.',paymentId:existing._id};
   p.fail('Payment reference has already been used. Use a fresh reference.',409);
  }
  if(ev.canceledAt||i.voided||e.status!=='Confirmed'||settled(i))p.fail('This invoice cannot accept payment.',409);
  if(amount!==i.charge-i.verifiedAmount)p.fail('Submit the entire outstanding balance.',409);
  if(await one(Payment,{entryId,status:'Pending'},s))p.fail('A payment is already awaiting administrator decision.',409);
  const payment=await make(Payment,{entryId,eventCode:e.eventCode,payerId:id(u),reference,referenceKey,amount,status:'Pending',submittedAt:f.clock},s);
  await audit(e.eventCode,'Payment submitted',u,f.clock,null,plain(payment),s);
  return {message:'Simulated payment submitted for verification.',paymentId:payment._id};
 });
}
async function decide(u,paymentId,b){
 return mutate(u,'Decide payment',paymentId,b,async(f,s)=>{
  const payment=await one(Payment,{_id:paymentId},s);if(!payment)p.fail('Payment not found.',404);
  if(!['Verified','Rejected'].includes(b.decision))p.fail('Choose Verified or Rejected.');
  const reason=b.decision==='Rejected'?input(b.reason,'Rejection reason',500):p.text(b.reason);
  if(payment.status!=='Pending'){
   if(payment.status===b.decision&&payment.reason===reason)return {message:'Payment decision already recorded.'};
   p.fail('Payment is no longer pending.',409);
  }
  const {e,ev,i}=await invoiceEntry(payment.entryId,f,s);
  if(ev.canceledAt||i.voided||e.status!=='Confirmed')p.fail('Payment was voided; it cannot be decided.',409);
  const before={payment:plain(payment),invoice:summary(i)};
  if(b.decision==='Verified'){
   if(payment.amount!==i.charge-i.verifiedAmount||settled(i))p.fail('Outstanding balance changed.',409);
   i.verifiedAmount+=payment.amount;await i.save({session:s});
  }
  payment.status=b.decision;payment.reason=reason;payment.decidedAt=f.clock;payment.decidedBy=id(u);await payment.save({session:s});
  await audit(e.eventCode,'Payment '+b.decision.toLowerCase(),u,f.clock,before,{payment:plain(payment),invoice:summary(i)},s);
  await notify(e.memberIds,'Payment '+b.decision.toLowerCase(),e,f.clock,s,reason);
  return {message:'Payment '+b.decision.toLowerCase()+'.'};
 });
}
async function refund(u,entryId,b){
 if(!b.transactionId)p.fail('A distinct refund transaction ID is required.');
 return mutate(u,'Refund installment',entryId,b,async(f,s)=>{
  const {e,i}=await invoiceEntry(entryId,f,s);
  const amount=whole(b.amount,'Refund installment',1,4000);
  const key=c.norm(b.transactionId);
  if(await one(Refund,{transactionId:key},s))p.fail('Refund transaction ID already used.',409);
  if(amount>i.refundEntitlement-i.refundPaid)p.fail('Installment exceeds the unpaid refund entitlement.',409);
  const before=summary(i);i.refundPaid+=amount;await i.save({session:s});
  const record=await make(Refund,{entryId,eventCode:e.eventCode,payerId:i.payerId,transactionId:key,amount,at:f.clock,actor:id(u)},s);
  await audit(e.eventCode,'Refund installment paid',u,f.clock,before,{invoice:summary(i),installment:plain(record)},s);
  await notify(e.memberIds,'Refund installment recorded',e,f.clock,s,'PKR '+amount+'; refund due PKR '+(i.refundEntitlement-i.refundPaid));
  return {message:'Refund installment recorded.',refundId:record._id};
 });
}
async function myStatements(u){
 await backfill();const entries=await find(Entry,{memberIds:id(u)});const invoices=await find(Invoice,{entryId:{$in:entries.map(e=>e._id)}});
 const statements=[];for(const i of invoices)statements.push({...await statement(i),canPay:i.payerId===id(u)&&!i.voided&&!settled(i),teamName:entries.find(e=>e._id===i.entryId)?.teamName});
 return {festival:fs.publicFestival(await fs.getFestival()),statements};
}
async function report(q){
 await backfill();
 const organizer=p.text(q.organizer),eventCode=p.text(q.event),search=p.text(q.search);
 let events=await find(Event,{});const organizers=await User.find({role:'organizer'}).select('name email').lean();
 const options=events.map(e=>({code:e.code,title:e.title,organizer:id(e.organizer)}));
 events=events.filter(e=>(!organizer||id(e.organizer)===organizer)&&(!eventCode||e.code===eventCode));
 const codes=events.map(e=>e.code);
 const allEntries=await find(Entry,{eventCode:{$in:codes}});
 if(search){
  const payment=await one(Payment,{referenceKey:search.toLowerCase()});
  const target=payment?.entryId||search;
  if(!allEntries.some(e=>e._id===target))return {festival:fs.publicFestival(await fs.getFestival()),organizers,events:options,statements:[],payments:[],counts:{Confirmed:0,Waiting:0,Withdrawn:0,Expired:0},totals:{receipts:0,refundsPaid:0,refundsOutstanding:0,net:0}};
 }
 const selected=search?allEntries.filter(e=>e._id===search):allEntries;
 const paymentMatch=search?await one(Payment,{referenceKey:search.toLowerCase()}):null;
 const entries=paymentMatch?allEntries.filter(e=>e._id===paymentMatch.entryId):selected;
 const invoices=await find(Invoice,{entryId:{$in:entries.map(e=>e._id)}});
 const counts={Confirmed:0,Waiting:0,Withdrawn:0,Expired:0},totals={receipts:0,refundsPaid:0,refundsOutstanding:0,net:0};
 for(const e of entries)counts[e.status]++;
 const statements=[];for(const i of invoices){
  const e=entries.find(e=>e._id===i.entryId);totals.receipts+=i.verifiedAmount;totals.refundsPaid+=i.refundPaid;totals.refundsOutstanding+=i.refundEntitlement-i.refundPaid;
  statements.push({...await statement(i),entryStatus:e.status,teamName:e.teamName, payer:e.roster.find(m=>m.userId===i.payerId)?.name});
 }
 totals.net=totals.receipts-totals.refundsPaid;
 return {festival:fs.publicFestival(await fs.getFestival()),organizers,events:options,statements,counts,totals};
}
module.exports={halfUp,invoiceAmounts,ensureInvoice,backfill,settled,summary,statement,voidInvoice,pay,decide,refund,myStatements,report};
