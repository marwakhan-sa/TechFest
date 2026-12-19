// Validate dedicated assessment credentials without printing them or altering
// existing accounts. Optional --program adds missing allocations without
// changing the stored clock or existing registrations/sessions.
const mongoose=require('mongoose'),bcrypt=require('bcryptjs');
const env=require('../config/env'),User=require('../models/User'),Event=require('../models/Event'),fs=require('../services/festivalService'),p=require('../services/policy'),v=require('../utils/validators'),program=require('../services/programService'),finance=require('../services/financeService'),F=require('../models/Final');
async function account(email,password,role,name,extra={},create=false){
 email=v.normalizeEmail(email);const errors={};v.validateEmail(email,errors);v.validatePassword(password,errors);
 if(Object.keys(errors).length||String(password).startsWith('replace-with-'))throw Error('Configure a valid private email/password for '+name+'.');
 let u=await User.findOne({email}).select('+password');
 if(u){if(u.role!==role||!await bcrypt.compare(password,u.password))throw Error('Credentials do not match existing '+name+' account. Set the actual password or choose a fresh dedicated account.');}
 else if(create)u=await User.create({email,role,name,password:await bcrypt.hash(password,12),...extra});
 else throw Error(name+' account not found.');
 return u;
}
async function run(){
 await mongoose.connect(env.mongoUri);await Promise.all([User.init(),Event.init(),require('../models/Registration').init(),F.init()]);
 const f=await fs.getFestival();if(!p.configured(f))throw Error('Configure the existing festival first.');
 const admin=await account(process.env.ADMIN_EMAIL,process.env.ADMIN_PASSWORD,'administrator','Administrator');
 const organizers=[];
 for(const l of ['A','B'])organizers.push(await account(process.env['DEMO_ORGANIZER_'+l+'_EMAIL'],process.env['ORGANIZER_'+l+'_PASSWORD'],'organizer','Organizer '+l));
 if(String(organizers[0]._id)===String(organizers[1]._id))throw Error('Two distinct organizer accounts required.');
 const division=process.env.TASK2_PARTICIPANT_DIVISION||'A';
 if(!['A','B','C'].includes(division))throw Error('Invalid participant division.');
 const participant=await account(process.env.TASK2_PARTICIPANT_EMAIL,process.env.TASK2_PARTICIPANT_PASSWORD,'participant','Assessment Participant',{university:'Test University',academicDivision:division},true);
 const judges=[];
 for(let i=1;i<=3;i++)judges.push(await account(process.env['TASK3_JUDGE_'+i+'_EMAIL'],process.env['TASK3_JUDGE_'+i+'_PASSWORD'],'judge','Assessment Judge '+i,{},true));
 if(new Set(judges.map(j=>String(j._id))).size!==3)throw Error('Three distinct judge accounts required.');
 await finance.backfill();
 if(process.argv.includes('--program')){
  let venue=await F.Venue.findOne({code:'TFHALL'});
  if(!venue){await program.saveVenue(admin,'TFHALL',{name:'TechFest Main Hall',seats:96});venue=await F.Venue.findOne({code:'TFHALL'});}
  if(venue.seats<96)throw Error('Existing TFHALL has fewer than 96 seats. Select or create suitable venues in the admin UI instead.');
  const events=await Event.find({isPublished:true,canceledAt:null}).sort({code:1});
  for(const e of events){
   if(await program.allocation(e.code))continue;
   const owner=await User.findById(e.organizer);let saved=false;
   for(const day of p.days(f.firstDate)){
    if(saved)break;
    for(let hour=9;hour<18;hour++){
     const time=h=>String(h).padStart(2,'0')+':00';
     try{await program.allocate(owner,e.code,{version:0,venueCode:venue.code,day,start:time(hour),end:time(hour+1),judgeIds:e.format==='Competition'?judges.map(j=>String(j._id)):[]});console.log('Allocated:',e.code,day,time(hour));saved=true;break;}
     catch(err){if(err.status!==409)throw err;}
    }
   }
   if(!saved)console.log('Still unscheduled: '+e.code+' — no valid one-hour slot; allocate manually.');
  }
 }
 const events=await Event.find({isPublished:true,canceledAt:null}),allocations=await F.Allocation.find({active:true});
 console.log('Assessment accounts verified:',[admin,...organizers,participant,...judges].map(u=>u.email).join(', '));
 console.log('Festival clock:',p.minuteString(f.clock),'PKT');
 console.log('Open workshops:',events.filter(e=>e.format==='Workshop'&&p.state(e,f.clock)==='Open').map(e=>e.code).join(', ')||'none');
 console.log('Open competitions:',events.filter(e=>e.format==='Competition'&&p.state(e,f.clock)==='Open').map(e=>e.code).join(', ')||'none');
 console.log('Active allocations:',allocations.length,'of',events.length,'published noncanceled events.');
 console.log('No clock, existing password, event or existing allocation was reset. Share dedicated credentials privately.');
}
run().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(()=>mongoose.disconnect());
