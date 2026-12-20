import jwt from 'jsonwebtoken';
import { AppError } from '../utils/AppError.js';

/** Requires a valid "Authorization: Bearer <token>" header. */
export const requireAuth = (req, _res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return next(new AppError(401, 'Authentication required'));
  }
  try {
    const payload = jwt.verify(token, req.app.locals.config.jwtSecret);
    req.userId = payload.sub;
    next();
  } catch {
    next(new AppError(401, 'Invalid or expired token'));
  }
};
