// Populate a NEW festival with valid submission data. Never reset an existing festival.
const mongoose=require('mongoose');
const bcrypt=require('bcryptjs');
const env=require('../config/env');
const User=require('../models/User');
const Event=require('../models/Event');
const fs=require('../services/festivalService');
const p=require('../services/policy');
const v=require('../utils/validators');
const definitions=[
  // code, title, description, format, capacity, fee, organizer, opens day offset/time, closes day offset/time
  ['AI101','Applied AI Workshop','Build a small machine learning model and evaluate its results.','Workshop',24,500,0,-13,'10:00',-10,'15:00'],
  ['WEB201','Web Development Sprint','Build a responsive web interface with a mentor-led workshop.','Workshop',20,800,0,-10,'09:00',-6,'16:00'],
  ['CLOUD301','Cloud Computing Lab','Explore cloud architecture and deploy a sample service.','Workshop',18,1200,0,-7,'09:00',-3,'16:00'],
  ['CYBER401','Cybersecurity Challenge','Solve a set of defensive security and cryptography puzzles as a team.','Competition',16,1000,0,-12,'10:00',-5,'18:00'],
  ['ROBO501','Robotics Competition','Design and demonstrate a robot that completes technical challenges.','Competition',12,2500,1,-7,'08:00',-2,'17:00'],
  ['DATA601','Data Science Competition','Analyze a provided dataset and explain your findings to the judges.','Competition',20,1500,1,-13,'09:00',-11,'18:00'],
  ['UX701','UI/UX Design Workshop','Create and test an accessible prototype for a university service.','Workshop',24,0,1,-10,'11:00',-4,'17:00'],
];
async function run(){
  await mongoose.connect(env.mongoUri);
  await User.init(); await Event.init();
  const admin=await User.findOne({email:v.normalizeEmail(process.env.ADMIN_EMAIL),role:'administrator'}).select('+password');
  if(!admin) throw Error('Run npm run seed:admin first.');
  if(!process.env.ADMIN_PASSWORD || !await bcrypt.compare(process.env.ADMIN_PASSWORD,admin.password)) throw Error('ADMIN_PASSWORD does not match the stored administrator. Update it securely before submission.');
  const organizers=[];
  for(const [i,letter] of ['A','B'].entries()){
    const email=v.normalizeEmail(process.env['DEMO_ORGANIZER_'+letter+'_EMAIL']||'organizer.'+letter.toLowerCase()+'@example.com');
    const password=process.env['ORGANIZER_'+letter+'_PASSWORD'];
    const errors={};v.validateEmail(email,errors);v.validatePassword(password,errors);
    if(Object.keys(errors).length) throw Error('Set valid ORGANIZER_'+letter+'_PASSWORD and DEMO_ORGANIZER_'+letter+'_EMAIL.');
    if(organizers.some(u=>u.email===email)) throw Error('Organizer emails must be different.');
    let user=await User.findOne({email}).select('+password');
    if(user){
      if(user.role!=='organizer'||!await bcrypt.compare(password,user.password)) throw Error('Existing account does not match Organizer '+letter+' credentials. Choose a fresh dedicated email.');
    }else user=await User.create({name:'Organizer '+letter,email,role:'organizer',password:await bcrypt.hash(password,12)});
    organizers[i]=user;
  }
  const add=(date,offset)=>new Date(+new Date(date+'T00:00:00Z')+offset*86400000).toISOString().slice(0,10);
  const today=p.minuteString(new Date()).slice(0,10);
  const first=p.dateOnly(process.env.DEMO_FIRST_DATE||add(today,21));
  const initial=p.parseMinute(add(first,-14)+'T09:00'), finalClock=p.parseMinute(add(first,-8)+'T12:00');
  const output=await fs.policyWrite(async(f,session)=>{
    const existing=await Event.find().session(session);
    if(existing.length){
      if(definitions.every(d=>existing.some(e=>e.code===d[0]&&e.isPublished)) && f.datesLocked) return {message:'Submission records already exist. Nothing changed.',festival:fs.publicFestival(f)};
      throw Error('Existing events found; seed refuses to overwrite them. Use the administrator and organizer interfaces.');
    }
    if(f.datesLocked) throw Error('Festival dates are locked; seed refused.');
    if(f.firstDate && (f.firstDate!==first || +f.clock>+initial)) throw Error('Existing festival configuration conflicts with seed. Use DEMO_FIRST_DATE matching your configured date and a sufficiently early stored clock.');
    f.title=f.title||'TechFest – University Technology Festival';f.firstDate=first;f.clock=f.clock||initial;
    const events=definitions.map(([code,title,description,format,capacity,fee,i,od,ot,cd,ct])=>({...p.eventInput({code,title,description,format,capacity,fee,openingTime:add(first,od)+'T'+ot,closingTime:add(first,cd)+'T'+ct},first),organizer:organizers[i]._id,isPublished:true}));
    for(const e of events) if(+f.clock>=+e.openingTime)throw Error('Seed publication would not precede opening.');
    for(const owner of organizers)p.checkOverlap(events.filter(e=>String(e.organizer)===String(owner._id)));
    await Event.insertMany(events,{session});
    f.datesLocked=true;f.clock=finalClock;await f.save({session});
    return {message:'Seven valid published events created.',festival:fs.publicFestival(f),counts:p.counts(events,finalClock)};
  });
  console.log(JSON.stringify(output,null,2));
  console.log('Test account emails:',admin.email,...organizers.map(o=>o.email));
}
run().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(()=>mongoose.disconnect());
