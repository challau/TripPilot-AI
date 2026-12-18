import { randomBytes } from 'node:crypto';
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
      const token = jwt.sign({}, secret, { ...claims, algorithm: 'HS256', subject: String(user._id), expiresIn: '7d' });
      response.cookie(cookieName, token, { ...options, maxAge });
    },
    clear(response) {
      response.clearCookie(cookieName, options);
    },
    require(request, _response, next) {
      try {
        request.userId = jwt.verify(request.cookies[cookieName], secret, { ...claims, algorithms: ['HS256'] }).sub;
      } catch {
        throw new AppError(401, 'AUTH_REQUIRED', 'Sign in to continue.');
      }
      next();
    },
  };
}
