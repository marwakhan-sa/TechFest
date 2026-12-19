const env = require('./config/env');
const connectDB = require('./config/db');
const app = require('./app');

connectDB()
  .then(async () => {
    await require('./models/User').init();
    await require('./models/Session').init();
    await require('./models/Event').init();
    await require('./models/Registration').init();
    await require('./models/Final').init();
    await require('./services/festivalService').ensureFestival();
    await require('./services/financeService').backfill();
  })
  .then(() =>
    app.listen(env.port, () =>
      console.log(`API listening on port ${env.port}`)
    )
  )
  .catch((err) => {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  });