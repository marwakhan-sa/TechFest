const mongoose=require('mongoose');
const {randomUUID}=require('crypto');
const M=mongoose.Schema.Types.Mixed;
const create=(name,fields,indexes=[])=>{
 const schema=new mongoose.Schema({_id:{type:String,default:randomUUID},...fields},{versionKey:false});
 for(const [keys,options] of indexes)schema.index(keys,options);
 return mongoose.model(name,schema);
};
const Venue=create('Venue',{code:{type:String,required:true,unique:true},name:String,seats:Number});
const Allocation=create('Allocation',{_id:String,eventCode:{type:String,unique:true},venueCode:String,day:String,start:String,end:String,judgeIds:[String],version:Number,active:{type:Boolean,default:true},createdAt:Date,updatedAt:Date},[[{active:1,venueCode:1,day:1}]]);
const Invoice=create('Invoice',{_id:String,eventCode:String,entryId:{type:String,unique:true},payerId:String,originalFee:Number,discount:Number,discountPercent:Number,charge:Number,confirmedAt:Date,verifiedAmount:{type:Number,default:0},refundEntitlement:{type:Number,default:0},refundPaid:{type:Number,default:0},voided:{type:Boolean,default:false},voidReason:String},[[{eventCode:1}]]);
const Payment=create('Payment',{entryId:String,eventCode:String,payerId:String,reference:String,referenceKey:{type:String,unique:true},amount:Number,status:{type:String,enum:['Pending','Verified','Rejected','Voided']},submittedAt:Date,decidedAt:Date,decidedBy:String,reason:String},[[{entryId:1,status:1},{unique:true,partialFilterExpression:{status:'Pending'}}]]);
const Refund=create('Refund',{entryId:String,eventCode:String,payerId:String,transactionId:{type:String,unique:true},amount:Number,at:Date,actor:String});
const Attendance=create('Attendance',{_id:String,eventCode:{type:String,unique:true},status:{type:String,enum:['Open','Final']},openedAt:Date,finalizedAt:Date,roster:[{_id:false,entryId:String,userId:String,name:String,teamName:String,captain:Boolean,decision:{type:String,enum:['Present','Absent',null],default:null}}],eligibility:[{_id:false,entryId:String,eligible:Boolean,reason:String,present:Number,required:Number,captainPresent:Boolean}]});
const Evaluation=create('Evaluation',{eventCode:String,entryId:String,judgeId:String,draft:M,submissions:[{_id:false,version:Number,author:String,at:Date,scores:M}]},[[{eventCode:1,entryId:1,judgeId:1},{unique:true}]]);
const Ranking=create('Ranking',{eventCode:String,version:Number,publishedAt:Date,publishedBy:String,appealId:String,rows:[M]},[[{eventCode:1,version:1},{unique:true}]]);
const Appeal=create('Appeal',{eventCode:String,entryId:String,teamName:String,captain:String,criterion:String,grounds:String,filedAt:Date,filedVersion:Number,status:{type:String,enum:['Pending','Accepted','Rejected']},decidedAt:Date,decidedBy:String,decisionVersion:Number,newVersion:Number,certifiedScore:Number,reason:String},[[{eventCode:1,entryId:1},{unique:true}]]);
const Audit=create('Audit',{eventCode:String,action:String,actor:M,at:Date,before:M,after:M},[[{eventCode:1,action:1,at:-1}]]);
const Operation=create('Operation',{_id:String,actorId:String,action:String,target:String,fingerprint:String,result:M,at:Date});
const models={Venue,Allocation,Invoice,Payment,Refund,Attendance,Evaluation,Ranking,Appeal,Audit,Operation};
async function init(){await Promise.all(Object.values(models).map(m=>m.init()));}
module.exports={...models,init,models};
