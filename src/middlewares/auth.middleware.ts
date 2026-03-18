import { Request, Response, NextFunction } from 'express';
import { verifyAccessToken, TokenPayload } from '../utils/jwt';
import { getRedis } from '../config/redis';
import { createError } from './error.middleware';

// Extend Express Request so controllers can read req.user
declare global {
  namespace Express {
    interface Request {
      user?: TokenPayload;
    }
  }
}

export const protect = async (
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw createError(401, 'No token provided. Please log in.');
    }

    const token = authHeader.split(' ')[1];

    // Check if token has been blacklisted (logged out)
    const redis     = getRedis();
    const blacklisted = await redis.get(`blacklist:${token}`);
    if (blacklisted) {
      throw createError(401, 'Token has been invalidated. Please log in again.');
    }

    // Verify signature + expiry
    let payload: TokenPayload;
    try {
      payload = verifyAccessToken(token);
    } catch {
      throw createError(401, 'Invalid or expired token. Please log in again.');
    }

    req.user = payload;
    next();
  } catch (err) {
    next(err);
  }
};
