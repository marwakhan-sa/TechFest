const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const Session = require('../models/Session');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

// 401 = who are you?   403 = I know who you are, but you may not do this.
const authenticate = asyncHandler(async (req, _res, next) => {
  const token = req.cookies?.[env.cookieName];
  if (!token) throw new AppError(401, 'Please sign in to continue.');

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
  } catch (e) {
    throw new AppError(401, e.name === 'TokenExpiredError'
      ? 'Your session has expired. Please sign in again.'
      : 'Invalid session. Please sign in again.');
  }

  const session = await Session.findOne({ jti: payload.jti, user: payload.sub });
  if (!session) throw new AppError(401, 'Your session has ended. Please sign in again.');

  const user = await User.findById(payload.sub);
  if (!user) throw new AppError(401, 'Account not found. Please sign in again.');

  req.user = user;
  req.session = session;
  next();
});

const authorize = (...roles) => (req, _res, next) => {
  if (!req.user) return next(new AppError(401, 'Please sign in to continue.'));
  if (!roles.includes(req.user.role)) {
    return next(new AppError(403, 'You do not have permission to perform this action.'));
  }
  next();
};

module.exports = { authenticate, authorize };
