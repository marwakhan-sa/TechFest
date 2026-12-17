const connectDB = require('../server/config/db');
const app = require('../server/app');

module.exports = async (req, res) => {
  try {
    await connectDB();
    return app(req, res);
  } catch (error) {
    console.error('Database connection failed:', error.message);

    return res.status(503).json({
      message: 'Database connection unavailable.'
    });
  }
};