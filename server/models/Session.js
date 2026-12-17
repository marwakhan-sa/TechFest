const mongoose = require('mongoose');

// One document per active login. Deleting it on logout makes the JWT useless
// even though the token itself has not yet expired. MongoDB's TTL index
// removes expired sessions automatically.
const sessionSchema = new mongoose.Schema({
  jti: { type: String, required: true, unique: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
});

module.exports = mongoose.model('Session', sessionSchema);
