import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcrypt';
import { User } from '../../models/User.js';
import { AppError } from '../../utils/AppError.js';

const digest = token => createHash('sha256').update(token).digest('hex');
const invalid = () => new AppError(400, 'LINK_INVALID', 'This link expired or was already used. Request a new one.');
const disabled = () => new AppError(503, 'MAIL_DISABLED', 'Email delivery is unavailable. Please try again later.');

export function mailOrigin() {
  const { PUBLIC_ORIGIN, RESEND_API_KEY, MAIL_FROM } = process.env;
  if (!RESEND_API_KEY || !MAIL_FROM || !URL.canParse(PUBLIC_ORIGIN)) return;
  const url = new URL(PUBLIC_ORIGIN);
  if (url.origin !== PUBLIC_ORIGIN || (url.protocol !== 'https:' &&
      !(process.env.NODE_ENV !== 'production' && ['localhost', '127.0.0.1'].includes(url.hostname)))) return;
  return url.origin;
}

async function issue(user, purpose) {
  const reset = purpose === 'reset';
  const token = randomBytes(32).toString('hex');
  const minutes = reset ? 20 : 60;
  const hash = purpose + 'Hash', until = purpose + 'Until';
  const saved = await User.updateOne({ _id: user._id, updatedAt: user.updatedAt }, {
    $set: { [hash]: digest(token), [until]: new Date(Date.now() + minutes * 60_000) },
  });
  if (!saved.matchedCount) return;
  const subject = reset ? 'Reset your TripPilot password' : 'Verify your TripPilot email';
  const link = mailOrigin() + '/' + purpose + '#' + token;
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8000),
      headers: { Authorization: 'Bearer ' + process.env.RESEND_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: process.env.MAIL_FROM, to: [user.email], subject,
        text: subject + '\n\n' + link + '\n\nThis link expires in ' + minutes + ' minutes. Ignore this email if you did not request it.' }),
    });
    if (!response.ok) throw disabled();
  } catch {
    await User.updateOne({ _id: user._id, [hash]: digest(token) }, { $unset: { [hash]: 1, [until]: 1 } });
    throw disabled();
  }
}

export async function requestReset(email) {
  if (!mailOrigin()) throw disabled();
  // Identical HTTP response and timing for registered and unknown addresses.
  void User.findOne({ email }).then(user => user && issue(user, 'reset'))
    .catch(() => console.warn('Password recovery delivery failed.'));
}

export async function requestVerification(user) {
  if (user.emailVerified) return;
  if (!mailOrigin()) throw disabled();
  await issue(user, 'verify');
}

export async function consumeLink(token, password) {
  const purpose = password ? 'reset' : 'verify';
  const match = { [purpose + 'Hash']: digest(token), [purpose + 'Until']: { $gt: new Date() } };
  const update = { $unset: { [purpose + 'Hash']: 1, [purpose + 'Until']: 1 } };
  if (password) {
    if (!await User.exists(match)) throw invalid();
    update.$set = { passwordHash: await bcrypt.hash(password, 12), emailVerified: true };
    update.$inc = { sessionVersion: 1 };
    Object.assign(update.$unset, { verifyHash: 1, verifyUntil: 1 });
    match.resetUntil.$gt = new Date();
  } else update.$set = { emailVerified: true };
  const result = await User.updateOne(match, update);
  if (!result.modifiedCount) throw invalid();
}
