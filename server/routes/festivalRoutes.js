const router = require('express').Router();
const h = require('../utils/asyncHandler');
const { authenticate, authorize } = require('../middleware/auth');
const User = require('../models/User');
const Event = require('../models/Event');
const p = require('../services/policy');
const fs = require('../services/festivalService');
const es = require('../services/eventService');
const registration = require('../services/registrationService');
const v = require('../utils/validators');
const AppError = require('../utils/AppError');
const env = require('../config/env');

const role = name => [authenticate, authorize(name)];
const festival = async () => fs.getFestival();
const allEvents = () => Event.find().lean();
async function namesFor(events) {
  const ids = [...new Set(events.map(e=>String(e.organizer)))];
  const users = await User.find({_id:{$in:ids}}).select('name').lean();
  return Object.fromEntries(users.map(u=>[String(u._id),u.name]));
}
async function views(events,clock) {
  const names=await namesFor(events);
  return require('../services/programService').decorate(events.map(e=>es.serialize(e,clock,names)));
}
const result = (res, f, extra={}) => res.json({ festival:fs.publicFestival(f), ...extra });
function optionalAuth(req,res,next) {
  if (!req.cookies?.[env.cookieName]) return next();
  return authenticate(req,res,err=>err && err.status!==401 ? next(err) : next());
}
router.get('/festival', h(async (_req,res)=> result(res,await festival())));
router.get('/home', h(async(_req,res)=>{
  const f=await festival(), events=await Event.find({isPublished:true}).lean();
  result(res,f,{ publishedCount:events.length, deadlines:await views(p.deadlines(events,f?.clock),f?.clock) });
}));
router.get('/events', optionalAuth, h(async(req,res)=>{
  const f=await festival();
  const r=p.catalog(await Event.find({isPublished:true}).lean(),f?.clock,req.query);
  result(res,f,{...r,events:await registration.metrics(await views(r.events,f?.clock),req.user)});
}));
router.get('/events/:code', optionalAuth, h(async(req,res)=>{
  const f=await festival(), e=await Event.findOne({code:req.params.code}).lean();
  if (!e) p.fail('Event not found.',404);
  if (!e.isPublished && req.user?.role!=='administrator' && String(req.user?._id)!==String(e.organizer)) p.fail('You do not have permission to view this draft.',403);
  result(res,f,{event:(await registration.metrics(await views([e],f?.clock),req.user))[0]});
}));
router.get('/organizer/dashboard', ...role('organizer'), h(async(req,res)=>{
  const f=await festival(), events=await Event.find({organizer:req.user._id}).lean();
  result(res,f,{counts:p.counts(events,f?.clock)});
}));
router.get('/organizer/events', ...role('organizer'), h(async(req,res)=>{
  const f=await festival(), search=p.text(req.query.search).toLowerCase();
  const events=(await Event.find({organizer:req.user._id}).lean()).filter(e=>e.code.toLowerCase().includes(search)||e.title.toLowerCase().includes(search)).sort((a,b)=> a.code < b.code?1:-1);
  result(res,f,{events:await registration.metrics(await views(events,f?.clock),req.user)});
}));
router.post('/organizer/events', ...role('organizer'), h(async(req,res)=>{
  res.status(201).json({event:await es.create(req.user._id,req.body || {}),message:'Event created as a draft.'});
}));
router.put('/organizer/events/:code', ...role('organizer'), h(async(req,res)=>{
  res.json({event:await es.edit(req.user._id,req.params.code,req.body || {}),message:'Event saved.'});
}));
for (const action of ['publish','unpublish']) {
  router.patch('/organizer/events/:code/'+action, ...role('organizer'), h(async(req,res)=>{
    res.json({event:await es.publication(req.user._id,req.params.code,action==='publish'),message:action==='publish'?'Event published.':'Event unpublished.'});
  }));
}
router.get('/participant/dashboard', ...role('participant'), h(async(req,res)=>{
  const f=await festival(), events=(await Event.find({isPublished:true}).lean()).filter(e=>p.state(e,f?.clock)==='Open');
  result(res,f,{user:req.user,events:await registration.metrics(await views(p.sortEvents(events,'closingAsc',f?.clock),f?.clock),req.user)});
}));
router.get('/participant/profile', ...role('participant'), (req,res)=>res.json({user:req.user}));
router.put('/participant/profile', ...role('participant'), h(async(req,res)=>{
  const body=req.body || {};
  if (Object.keys(body).some(k=> !['name','university'].includes(k))) p.fail('Only Name and University may be changed.',403);
  const name=body.name===undefined?req.user.name:p.text(body.name), university=body.university===undefined?req.user.university:p.text(body.university);
  const errors={}; v.validateName(name,errors);
  if (!university || university.length>150) errors.university='Enter a university (1–150 characters).';
  if (Object.keys(errors).length) throw new AppError(400,'Please fix the highlighted fields.',errors);
  req.user.name=name; req.user.university=university; await req.user.save();
  res.json({user:req.user,message:'Profile saved.'});
}));
router.get('/admin/dashboard', ...role('administrator'), h(async(_req,res)=>{
  const f=await festival(), events=await allEvents();
  const users={participant:0,organizer:0,administrator:0,judge:0};
  for(const u of await User.aggregate([{$group:{_id:'$role',count:{$sum:1}}}])) users[u._id]=u.count;
  result(res,f,{counts:p.counts(events,f?.clock),users,events:await views(events.sort((a,b)=>a.code<b.code?1:-1),f?.clock)});
}));
router.put('/admin/festival', ...role('administrator'), h(async(req,res)=>{
  res.json({festival:await fs.configure(req.body||{}),message:'Festival configuration saved.'});
}));
router.patch('/admin/festival/clock', ...role('administrator'), h(async(req,res)=>{
  res.json({festival:await fs.advance(req.body?.clock,req.user,req.body||{}),message:'Festival clock advanced.'});
}));
router.get('/admin/users', ...role('administrator'), h(async(req,res)=>{
  const search=p.text(req.query.search).toLowerCase(), role=p.text(req.query.role);
  if (role && !User.ROLES.includes(role)) p.fail('Invalid role filter.');
  const users=(await User.find(role?{role}:{}).sort({name:1,email:1})).filter(u=>u.name.toLowerCase().includes(search)||u.email.toLowerCase().includes(search));
  res.json({users,total:users.length});
}));
module.exports=router;
