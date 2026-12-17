const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const normalizeEmail = (v) => String(v ?? '').trim().toLowerCase();
const clean = (v) => String(v ?? '').trim();

function validateName(name, errors) {
  if (!name) errors.name = 'Name is required.';
  else if (name.length > 100) errors.name = 'Name must be 100 characters or fewer.';
}
function validateEmail(email, errors) {
  if (!email) errors.email = 'Email is required.';
  else if (email.length > 254 || !EMAIL_RE.test(email)) errors.email = 'Enter a valid email address.';
}
function validatePassword(password, errors) {
  if (typeof password !== 'string' || !password) errors.password = 'Password is required.';
  else if (password.length < 8) errors.password = 'Password must be at least 8 characters.';
  else if (password.length > 72) errors.password = 'Password must be 72 characters or fewer.';
  else if (!/[A-Za-z]/.test(password) || !/\d/.test(password))
    errors.password = 'Password must contain at least one letter and one number.';
}

module.exports = { EMAIL_RE, normalizeEmail, clean, validateName, validateEmail, validatePassword };
