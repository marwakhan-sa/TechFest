const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Session = require('../models/Session');
const AppError = require('../utils/AppError');
const env = require('../config/env');
const { issueSession, cookieOptions } = require('../utils/token');
const v = require('../utils/validators');

const BCRYPT_ROUNDS = process.env.NODE_ENV === 'test' ? 4 : 12;
// Lets a login for an unknown email cost the same time as a real one.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password-1', BCRYPT_ROUNDS);

async function createUser(fields) {
  const hash = await bcrypt.hash(fields.password, BCRYPT_ROUNDS);
  try {
    return await User.create({ ...fields, password: hash });
  } catch (err) {
    if (err.code === 11000) {
      throw new AppError(409, 'An account with this email already exists.', {
        email: 'An account with this email already exists.',
      });
    }
    throw err;
  }
}

// POST /api/auth/register - public, ALWAYS creates a participant.
exports.register = async (req, res) => {
  const body = req.body || {};
  if (body.role !== undefined) {
    throw new AppError(403, 'Role cannot be chosen during registration.');
  }
  const name = v.clean(body.name);
  const email = v.normalizeEmail(body.email);
  const university = v.clean(body.university);
  const academicDivision = v.clean(body.academicDivision);
  const { password } = body;

  const errors = {};
  v.validateName(name, errors);
  v.validateEmail(email, errors);
  v.validatePassword(password, errors);
  if (!university) errors.university = 'University is required.';
  else if (university.length > 150) errors.university = 'University must be 150 characters or fewer.';
  if (!academicDivision) errors.academicDivision = 'Academic division is required.';
  else if (!User.DIVISIONS.includes(academicDivision)) errors.academicDivision = 'Academic division must be A, B, or C.';
  if (Object.keys(errors).length) throw new AppError(400, 'Please fix the highlighted fields.', errors);

  const user = await createUser({ name, email, password, university, academicDivision, role: 'participant' });
  res.status(201).json({ message: 'Registration successful. Please sign in.', user });
};

// POST /api/auth/login
exports.login = async (req, res) => {
  const email = v.normalizeEmail(req.body?.email);
  const password = req.body?.password;

  if (!email || typeof password !== 'string' || !password) {
    throw new AppError(400, 'Email and password are required.', {
      ...(!email && { email: 'Email is required.' }),
      ...(!password && { password: 'Password is required.' }),
    });
  }

  const user = await User.findOne({ email }).select('+password');
  const ok = await bcrypt.compare(password, user ? user.password : DUMMY_HASH);
  if (!user || !ok) throw new AppError(401, 'Invalid email or password.');

  await issueSession(res, user);
  res.json({ message: 'Signed in successfully.', user });
};

// POST /api/auth/logout - deletes the server-side session and clears the cookie.
exports.logout = async (req, res) => {
  await Session.deleteOne({ _id: req.session._id });
  res.clearCookie(env.cookieName, cookieOptions());
  res.json({ message: 'Signed out.' });
};

// GET /api/auth/me
exports.me = (req, res) => res.json({ user: req.user });

exports.createUser = createUser;
