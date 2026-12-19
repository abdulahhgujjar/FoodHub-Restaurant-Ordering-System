import { authenticateToken } from '../services/authService.js';
import { ForbiddenError } from '../errors.js';

function bearerToken(req) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  return scheme === 'Bearer' && token ? token : null;
}

// Reads "Authorization: Bearer <token>" and puts the user on req.user
export async function requireAuth(req, res, next) {
  req.user = await authenticateToken(bearerToken(req));
  next();
}

// For pages anyone may use (placing an order, writing a review): a logged-in
// user is recognised, a guest gets req.user = null. A bad token is refused.
export async function optionalAuth(req, res, next) {
  const token = bearerToken(req);
  req.user = token ? await authenticateToken(token) : null;
  next();
}

// Use after requireAuth, e.g. requireRole('admin')
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) throw new ForbiddenError();
    next();
  };
}

export const adminOnly = [requireAuth, requireRole('admin')];
export const customerOnly = [requireAuth, requireRole('customer')];
