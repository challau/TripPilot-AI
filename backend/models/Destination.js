import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  slug: { type: String, unique: true, required: true },
  name: { type: String, required: true },
  country: { type: String, required: true },
  description: { type: String, required: true },
  images: [String],
  attractions: [String],
  food: [String],
  interests: [String],
  bestTimeToVisit: String,
  estimatedBudget: { min: Number, max: Number, currency: String },
  coordinates: [Number],
  airport: String,
  accommodation: String,
  transportation: String,
  source: { type: String, default: 'Editorial guide' },
});

export const Destination = mongoose.model('Destination', schema);
