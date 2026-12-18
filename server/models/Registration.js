const mongoose = require('mongoose');
const { randomUUID } = require('crypto');
const id = () => ({type:String, default:randomUUID});
const schema = fields => new mongoose.Schema({_id:id(),...fields},{versionKey:false});
const team = schema({
  eventCode:{type:String,required:true}, name:{type:String,required:true}, captain:{type:String,required:true},
  members:[String], activeEntry:{type:String,default:null}, createdAt:Date
});
team.index({eventCode:1,members:1},{unique:true});
const invitation = schema({
  eventCode:String, teamId:String, teamName:String, sender:String, recipient:String,
  submittedAt:Date, resolvedAt:Date, status:{type:String,enum:['Pending','Accepted','Declined','Revoked','Expired']}, reason:String
});
invitation.index({teamId:1,recipient:1},{unique:true,partialFilterExpression:{status:'Pending'}});
invitation.index({eventCode:1,recipient:1,status:1});
const member = new mongoose.Schema({userId:String,name:String,email:String,division:String},{_id:false});
const entry = schema({
  eventCode:String, teamId:String,teamName:String,captain:String,roster:[member], memberIds:[String],
  division:{type:String,enum:['A','B','C']},sequence:Number,submittedAt:Date,confirmedAt:Date,
  status:{type:String,enum:['Confirmed','Waiting','Withdrawn','Expired']},resolvedAt:Date,reason:String
});
entry.index({eventCode:1,memberIds:1},{unique:true,partialFilterExpression:{status:{$in:['Confirmed','Waiting']}}});
entry.index({status:1,eventCode:1,sequence:1});
entry.index({memberIds:1,status:1});
const notice = schema({
  recipient:String,eventCode:String,teamId:String,teamName:String,entryId:String,invitationId:String,
  action:String,message:String,at:Date,readAt:{type:Date,default:null}
});
notice.index({recipient:1,readAt:1,at:-1});
const Team=mongoose.model('Team',team), Invitation=mongoose.model('Invitation',invitation),
  Entry=mongoose.model('Entry',entry), Notice=mongoose.model('Notice',notice);
async function init(){await Promise.all([Team.init(),Invitation.init(),Entry.init(),Notice.init()]);}
module.exports={Team,Invitation,Entry,Notice,init};
