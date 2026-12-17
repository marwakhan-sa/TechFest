// Creates demo accounts for testing. Safe to re-run (skips existing emails).
// Password comes from DEMO_PASSWORD (never hard-coded or committed).
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const env = require('../config/env');
const User = require('../models/User');
const { validatePassword } = require('../utils/validators');

const DEMO = [
  { name: 'Organizer A', email: process.env.DEMO_ORGANIZER_A_EMAIL || 'organizer.a@example.com', role: 'organizer' },
  { name: 'Organizer B', email: process.env.DEMO_ORGANIZER_B_EMAIL || 'organizer.b@example.com', role: 'organizer' },
  { name: 'Demo Judge', email: process.env.DEMO_JUDGE_EMAIL || 'judge@example.com', role: 'judge' },
  { name: 'Demo Participant', email: process.env.DEMO_PARTICIPANT_EMAIL || 'participant@example.com', role: 'participant', university: 'Demo University', academicDivision: 'A' },
];

(async () => {
  const password = process.env.DEMO_PASSWORD;
  const errs = {};
  validatePassword(password, errs);
  if (errs.password) { console.error('Set DEMO_PASSWORD:', errs.password); process.exit(1); }

  await mongoose.connect(env.mongoUri);
  const hash = await bcrypt.hash(password, 12);
  for (const u of DEMO) {
    const email = u.email.trim().toLowerCase();
    if (await User.exists({ email })) { console.log(`exists  ${email}`); continue; }
    await User.create({ university: '', ...u, email, password: hash });
    console.log(`created ${email} (${u.role})`);
  }
  await mongoose.disconnect();
})().catch((e) => { console.error(e); process.exit(1); });
