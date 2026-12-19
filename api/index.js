const connectDB = require('../server/config/db');
const app = require('../server/app');
let initialized;
async function ready(){
  await connectDB();
  if(!initialized) initialized=(async()=>{
    await require('../server/models/User').init();
    await require('../server/models/Session').init();
    await require('../server/models/Event').init();
    await require('../server/models/Registration').init();
    await require('../server/models/Final').init();
    await require('../server/services/festivalService').ensureFestival();
    await require('../server/services/financeService').backfill();
  })().catch(err=>{initialized=null;throw err;});
  await initialized;
}
module.exports = async (req,res)=>{
  try{await ready();return app(req,res);}
  catch(error){console.error('Database connection failed:',error.message);return res.status(503).json({message:'Database connection unavailable.'});}
};
