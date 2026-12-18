// Non-destructive submission preflight. Creates only a dedicated participant if needed.
const mongoose=require('mongoose'),bcrypt=require('bcryptjs');
const env=require('../config/env'),User=require('../models/User'),Event=require('../models/Event');
const fs=require('../services/festivalService'),p=require('../services/policy'),v=require('../utils/validators');
async function run(){
  await mongoose.connect(env.mongoUri);await User.init();
  await require('../models/Registration').init();
  const f=await fs.getFestival();if(!p.configured(f))throw Error('Configure the festival and publish events first (see README).');
  const events=(await Event.find({isPublished:true})).filter(e=>p.state(e,f.clock)==='Open');
  for(const format of ['Workshop','Competition'])if(!events.some(e=>e.format===format))throw Error('No open '+format+'. Do not advance the clock further. Use valid existing events or configure a separate fresh submission database if the original festival has ended.');
  if(await User.countDocuments({role:'administrator'})<1||await User.countDocuments({role:'organizer'})<2)throw Error('At least one administrator and two organizers are required.');
  const email=v.normalizeEmail(process.env.TASK2_PARTICIPANT_EMAIL),password=process.env.TASK2_PARTICIPANT_PASSWORD,division=process.env.TASK2_PARTICIPANT_DIVISION||'A';
  const errors={};v.validateEmail(email,errors);v.validatePassword(password,errors);
  if(Object.keys(errors).length||!['A','B','C'].includes(division))throw Error('Set valid TASK2_PARTICIPANT_EMAIL, TASK2_PARTICIPANT_PASSWORD and TASK2_PARTICIPANT_DIVISION privately in server/.env.');
  const existing=await User.findOne({email}).select('+password');
  if(existing){
    if(existing.role!=='participant'||!await bcrypt.compare(password,existing.password)||existing.academicDivision!==division)throw Error('Existing account does not match the supplied participant. Choose another dedicated email or use the actual existing credentials.');
  }else await User.create({name:'Task 2 Test Participant',email,password:await bcrypt.hash(password,12),role:'participant',university:'Test University',academicDivision:division});
  console.log('Task 2 preflight passed. Festival clock:',p.minuteString(f.clock));
  console.log('Open workshops:',events.filter(e=>e.format==='Workshop').map(e=>e.code).join(', '));
  console.log('Open competitions:',events.filter(e=>e.format==='Competition').map(e=>e.code).join(', '));
  console.log('Dedicated participant:',email);
}
run().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(()=>mongoose.disconnect());
