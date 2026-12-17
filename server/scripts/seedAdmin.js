// Creates the first administrator from environment variables. Safe to re-run.
//   ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const env = require('../config/env');
const User = require('../models/User');
const { normalizeEmail, validatePassword, validateEmail } = require('../utils/validators');

(async () => {
  const name = (process.env.ADMIN_NAME || 'Festival Administrator').trim();
  const email = normalizeEmail(process.env.ADMIN_EMAIL);
  const password = process.env.ADMIN_PASSWORD;
  const errors = {};
  validateEmail(email, errors);
  validatePassword(password, errors);
  if (errors.email || errors.password) {
    console.error('Set valid ADMIN_EMAIL and ADMIN_PASSWORD:', errors);
    process.exit(1);
  }

  await mongoose.connect(env.mongoUri);
  const existing = await User.findOne({ email });
  if (existing) {
    console.log(`Account ${email} already exists (role: ${existing.role}). Nothing changed.`);
  } else {
    await User.create({ name, email, password: await bcrypt.hash(password, 12), role: 'administrator', university: '' });
    console.log(`Administrator created: ${email}`);
  }
  await mongoose.disconnect();
})().catch((e) => { console.error(e); process.exit(1); });
