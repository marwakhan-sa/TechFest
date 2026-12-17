// Explicit administrator credential rotation. No password is printed.
const mongoose=require('mongoose');
const bcrypt=require('bcryptjs');
const env=require('../config/env');
const User=require('../models/User');
const Session=require('../models/Session');
const v=require('../utils/validators');
async function run(){
  const email=v.normalizeEmail(process.env.ADMIN_EMAIL), password=process.env.ADMIN_PASSWORD, errors={};
  v.validateEmail(email,errors);v.validatePassword(password,errors);
  if(Object.keys(errors).length) throw Error('Set a valid ADMIN_EMAIL and new ADMIN_PASSWORD in the private server .env.');
  await mongoose.connect(env.mongoUri);
  const user=await User.findOne({email,role:'administrator'});
  if(!user)throw Error('Administrator not found.');
  await User.updateOne({_id:user._id},{password:await bcrypt.hash(password,12)});
  await Session.deleteMany({user:user._id});
  console.log('Administrator password changed; existing sessions revoked.');
}
run().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(()=>mongoose.disconnect());
