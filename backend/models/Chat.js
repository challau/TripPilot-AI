import mongoose from 'mongoose';

const message = new mongoose.Schema({
  role: { type: String, required: true, enum: ['user', 'assistant'] },
  content: { type: String, required: true, maxlength: 4000 },
  source: String,
  sourceUrl: String,
  proposal: mongoose.Schema.Types.Mixed,
  createdAt: { type: Date, default: Date.now },
}, { _id: true });

const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  tripId: { type: mongoose.Schema.Types.ObjectId, ref: 'Trip', default: null },
  title: { type: String, required: true, maxlength: 100 },
  messages: { type: [message], default: [] },
}, { timestamps: true });

schema.index({ userId: 1, updatedAt: -1 });

export const Chat = mongoose.model('Chat', schema);
