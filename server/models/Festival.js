const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  _id: { type: String }, // one festival profile
  profileId: { type: String, required: true, immutable: true },
  title: { type: String, trim: true, default: '' },
  firstDate: { type: String, default: null }, // calendar date in Pakistan
  clock: { type: Date, default: null },
  datesLocked: { type: Boolean, default: false },
  policyVersion: { type: Number, default: 0 },
}, { timestamps: true });
module.exports = mongoose.model('Festival', schema);
