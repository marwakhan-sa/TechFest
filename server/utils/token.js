const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const Session = require('../models/Session');

const ms = (s) => {
  const m = /^(\d+)([smhd])$/.exec(s);
  if (!m) return 24 * 3600 * 1000;
  return Number(m[1]) * { s: 1e3, m: 6e4, h: 36e5, d: 864e5 }[m[2]];
};

// Deploy on a single browser-facing origin (Express or a Vercel proxy).
function cookieOptions(maxAge) {
  return {
    httpOnly: true,
    secure: env.isProd,
    sameSite: 'lax',
    path: '/',
    ...(maxAge !== undefined ? { maxAge } : {}),
  };
}

async function issueSession(res, user) {
  const jti = crypto.randomUUID();
  const lifetime = ms(env.jwtExpiresIn);
  const token = jwt.sign({ sub: String(user._id), jti }, env.jwtSecret, {
    expiresIn: Math.floor(lifetime / 1000),
  });
  await Session.create({ jti, user: user._id, expiresAt: new Date(Date.now() + lifetime) });
  res.cookie(env.cookieName, token, cookieOptions(lifetime));
}

module.exports = { issueSession, cookieOptions };
