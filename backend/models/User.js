import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, maxlength: 254 },
  passwordHash: { type: String, required: true, select: false },
  emailVerified: { type: Boolean, default: false },
  sessionVersion: { type: Number, default: 0 },
  resetHash: { type: String, select: false },
  resetUntil: { type: Date, select: false },
  verifyHash: { type: String, select: false },
  verifyUntil: { type: Date, select: false },
  favourites: { type: [String], default: [] },
  preferences: { type: [String], default: [] },
}, { timestamps: true });

export const User = mongoose.model('User', schema);
