const AppError = require('../utils/AppError');
const v = require('../utils/validators');
const { createUser } = require('./authController');

const ADMIN_CREATABLE = ['organizer', 'judge'];

// POST /api/admin/users - administrator only; organizer and judge only.
exports.createUser = async (req, res) => {
  const body = req.body || {};
  const name = v.clean(body.name);
  const email = v.normalizeEmail(body.email);
  const role = v.clean(body.role);
  const university = v.clean(body.university);
  const { password } = body;

  const errors = {};
  v.validateName(name, errors);
  v.validateEmail(email, errors);
  v.validatePassword(password, errors);
  if (!role) errors.role = 'Role is required.';
  else if (!ADMIN_CREATABLE.includes(role)) errors.role = 'Role must be organizer or judge.';
  if (university.length > 150) errors.university = 'University must be 150 characters or fewer.';
  if (Object.keys(errors).length) throw new AppError(400, 'Please fix the highlighted fields.', errors);

  const user = await createUser({ name, email, password, university, role });
  res.status(201).json({ message: `${role === 'organizer' ? 'Organizer' : 'Judge'} account created.`, user });
};
