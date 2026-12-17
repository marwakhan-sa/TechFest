const router = require('express').Router();
const ctrl = require('../controllers/adminController');
const { authenticate, authorize } = require('../middleware/auth');
const h = require('../utils/asyncHandler');

router.use(authenticate, authorize('administrator'));
router.post('/users', h(ctrl.createUser));

module.exports = router;
