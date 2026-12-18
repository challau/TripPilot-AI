import bcrypt from 'bcrypt';
import { User } from '../../models/User.js';
import { Trip } from '../../models/Trip.js';
import { Chat } from '../../models/Chat.js';
import { Itinerary } from '../../models/Itinerary.js';
import { AppError } from '../../utils/AppError.js';
import { publicUser } from './authService.js';

export async function updateProfile(userId, changes) {
  return publicUser(await User.findByIdAndUpdate(userId, { $set: changes }, { returnDocument: 'after', runValidators: true }));
}

export async function deleteAccount(userId, password) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user || !await bcrypt.compare(password, user.passwordHash)) {
    throw new AppError(403, 'INCORRECT_PASSWORD', 'Check your current password.');
  }
  const match = { _id: userId, passwordHash: user.passwordHash };
  const locked = await User.updateOne(match, { $inc: { sessionVersion: 1 },
    $unset: { resetHash: 1, resetUntil: 1, verifyHash: 1, verifyUntil: 1 } });
  if (!locked.matchedCount) throw new AppError(409, 'ACCOUNT_CHANGED', 'Please sign in again.');
  const ids = await Trip.distinct('_id', { userId });
  await Itinerary.deleteMany({ tripId: { $in: ids } });
  await Chat.deleteMany({ userId });
  await Trip.deleteMany({ userId });
  await User.deleteOne(match);
}
