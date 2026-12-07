import mongoose from 'mongoose';

const activity = new mongoose.Schema({
  slot: String, title: String, detail: String,
}, { _id: false });

const day = new mongoose.Schema({
  date: String, title: String, activities: [activity],
}, { _id: false });

const schema = new mongoose.Schema({
  tripId: { type: mongoose.Schema.Types.ObjectId, ref: 'Trip', required: true, unique: true },
  tripRevision: { type: Number, required: true },
  overview: { type: String, required: true },
  days: { type: [day], required: true },
  estimatedExpenses: { type: mongoose.Schema.Types.Mixed, required: true },
  travelTips: [String],
  attractions: [String],
  food: [String],
  accommodation: String,
  transportation: String,
  coordinates: { type: [Number], default: undefined },
  weather: mongoose.Schema.Types.Mixed,
  providers: mongoose.Schema.Types.Mixed,
  source: String,
}, { timestamps: true });

export const Itinerary = mongoose.model('Itinerary', schema);
