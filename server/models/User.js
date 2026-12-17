const mongoose = require('mongoose');

const ROLES = ['participant', 'organizer', 'administrator', 'judge'];
const DIVISIONS = ['A', 'B', 'C'];

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, trim: true, lowercase: true, unique: true },
    password: { type: String, required: true, select: false },
    university: { type: String, trim: true, default: '' },
    academicDivision: {
      type: String,
      enum: DIVISIONS,
      required: function () { return this.role === 'participant'; },
    },
    // immutable: a role can never be changed after creation through Mongoose.
    role: { type: String, enum: ROLES, required: true, immutable: true },
  },
  { timestamps: true }
);

// Never leak the hash, even by accident.
userSchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.password;
    delete ret.__v;
    ret.id = String(ret._id);
    delete ret._id;
    return ret;
  },
});

userSchema.pre('validate', function () {
  if (this.role === 'participant' && !this.university) {
    this.invalidate('university', 'University is required for participants.');
  }
});

module.exports = mongoose.model('User', userSchema);
module.exports.ROLES = ROLES;
module.exports.DIVISIONS = DIVISIONS;
