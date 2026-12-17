const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const ctrl = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const h = require('../utils/asyncHandler');

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: process.env.NODE_ENV === 'test' ? 100000 : 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many attempts. Please try again in a few minutes.' },
});

router.post('/register', limiter, h(ctrl.register));
router.post('/login', limiter, h(ctrl.login));
router.post('/logout', authenticate, h(ctrl.logout));
router.get('/me', authenticate, ctrl.me);

module.exports = router;
