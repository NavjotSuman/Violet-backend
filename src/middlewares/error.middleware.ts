import { Request, Response, NextFunction } from 'express';

// Shape every error response the same way
interface ApiError extends Error {
  statusCode?: number;
}

// Global error handler — must have 4 params for Express to treat it as error middleware
export const errorHandler = (
  err: ApiError,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void => {
  const statusCode = err.statusCode ?? 500;
  const message = err.message ?? 'Internal server error';

  if (process.env.NODE_ENV !== 'production') {
    console.error(`[ERROR] ${statusCode} — ${message}`);
    if (err.stack) console.error(err.stack);
  }

  res.status(statusCode).json({
    success: false,
    message,
  });
};

// 404 handler — catches any route that doesn't match
export const notFoundHandler = (_req: Request, res: Response): void => {
  res.status(404).json({
    success: false,
    message: 'Route not found',
  });
};

// Helper to create consistent errors anywhere in the app
// Usage: throw createError(400, 'Invalid input')
export const createError = (statusCode: number, message: string): ApiError => {
  const err = new Error(message) as ApiError;
  err.statusCode = statusCode;
  return err;
};
