const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  code: { type: String, required: true, unique: true, immutable: true, validate: v => Boolean(v) && !/[^A-Z0-9]/.test(v) },
  title: { type: String, required: true, trim: true },
  description: { type: String, required: true, trim: true },
  format: { type: String, required: true, enum: ['Workshop', 'Competition'] },
  capacity: { type: Number, required: true, min: 1, max: 24, validate: Number.isInteger },
  fee: { type: Number, required: true, min: 0, max: 4000, validate: Number.isInteger },
  openingTime: { type: Date, required: true },
  closingTime: { type: Date, required: true },
  organizer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true, index: true },
  canceledAt: { type: Date, default: null },
  canceledBy: String,
  cancelReason: String,
  isPublished: { type: Boolean, default: false },
}, { timestamps: true });
schema.index({ organizer: 1, isPublished: 1, format: 1 });
module.exports = mongoose.model('Event', schema);
