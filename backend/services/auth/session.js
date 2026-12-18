import { randomBytes } from 'node:crypto';
import { User } from '../../models/User.js';
import jwt from 'jsonwebtoken';
import { AppError } from '../../utils/AppError.js';

const cookieName = 'trippilot_session';
const maxAge = 7 * 24 * 60 * 60 * 1000;
// Local development can boot without configuration. Deployed instances require a shared secret.
const localSecret = randomBytes(48).toString('base64url');

export function createSessions({ secret = localSecret, secure = false } = {}) {
  const options = { httpOnly: true, sameSite: 'lax', secure, path: '/' };
  const claims = { issuer: 'trippilot-api', audience: 'trippilot-web' };

  return {
    hasCookie(request) {
      return Boolean(request.cookies[cookieName]);
    },
    set(response, user) {
      const token = jwt.sign({ version: user.sessionVersion ?? 0 }, secret, { ...claims, algorithm: 'HS256', subject: String(user._id), expiresIn: '7d' });
      response.cookie(cookieName, token, { ...options, maxAge });
    },
    clear(response) {
      response.clearCookie(cookieName, options);
    },
    async require(request, _response, next) {
      const expired = () => new AppError(401, 'AUTH_REQUIRED', 'Sign in to continue.');
      let payload;
      try {
        payload = jwt.verify(request.cookies[cookieName], secret, { ...claims, algorithms: ['HS256'] });
      } catch {
        throw expired();
      }
      const user = await User.findById(payload.sub);
      if (!user || (payload.version ?? 0) !== user.sessionVersion) throw expired();
      request.userId = user.id;
      request.account = user;
      next();
    },
  };
}
