import mongoose from 'mongoose';
import { categories } from '../validators/expenseValidator.js';

const expense = new mongoose.Schema({
  requestId: { type: String, required: true },
  amountMinor: { type: Number, min: 1, required: true, validate: Number.isSafeInteger },
  currency: { type: String, required: true },
  date: { type: String, required: true },
  category: { type: String, required: true, enum: categories },
  description: { type: String, required: true, maxlength: 120 },
}, { timestamps: true });

const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  previewId: { type: String, select: false },
  expenses: { type: [expense], select: false, default: undefined },
  origin: { type: String, required: true, maxlength: 100 },
  destination: { type: String, required: true, maxlength: 100 },
  startDate: { type: String, required: true },
  endDate: { type: String, required: true },
  travellers: { type: Number, required: true, min: 1, max: 24 },
  budget: { type: Number, required: true, min: 1 },
  currency: { type: String, required: true, enum: ['INR', 'USD', 'EUR', 'GBP', 'JPY', 'AUD', 'SGD'] },
  travelStyle: { type: String, required: true },
  interests: { type: [String], default: [] },
  accommodation: { type: String, default: 'Flexible' },
  transportation: { type: String, default: 'Flexible' },
  notes: { type: String, default: '', maxlength: 1000 },
  status: { type: String, enum: ['planning', 'confirmed', 'completed'], default: 'planning' },
  revision: { type: Number, default: 0 },
  deletedAt: { type: Date, default: null },
}, { timestamps: true, optimisticConcurrency: true });

schema.index({ userId: 1, deletedAt: 1, startDate: 1 });
schema.index({ userId: 1, previewId: 1 }, { unique: true, partialFilterExpression: { previewId: { $type: 'string' } } });

export const Trip = mongoose.model('Trip', schema);
