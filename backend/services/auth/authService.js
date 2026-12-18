import bcrypt from 'bcrypt';
import { User } from '../../models/User.js';
import { AppError } from '../../utils/AppError.js';

let missingUserHash;

export function publicUser(user) {
  if (!user) throw new AppError(401, 'AUTH_REQUIRED', 'Sign in to continue.');
  return { id: user.id, name: user.name, email: user.email, preferences: user.preferences, favourites: user.favourites, emailVerified: Boolean(user.emailVerified) };
}

export async function registerUser({ name, email, password }) {
  await User.init();
  const passwordHash = await bcrypt.hash(password, 12);
  try {
    return await User.create({ name, email, passwordHash });
  } catch (error) {
    if (error.code !== 11000) throw error;
    throw new AppError(409, 'ACCOUNT_EXISTS', 'This email already has an account. Sign in instead.');
  }
}

export async function authenticateUser({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  missingUserHash ??= bcrypt.hash('trippilot-missing-user-timing', 12);
  const passwordHash = user?.passwordHash ?? await missingUserHash;
  const matches = await bcrypt.compare(password, passwordHash);
  if (!user || !matches) throw new AppError(401, 'INVALID_LOGIN', 'The email or password is incorrect.');
  return user;
}
