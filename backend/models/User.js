import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, maxlength: 254 },
  passwordHash: { type: String, required: true, select: false },
  preferences: { type: [String], default: [] },
}, { timestamps: true });

export const User = mongoose.model('User', schema);
