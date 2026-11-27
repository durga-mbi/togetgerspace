import { Request, Response, NextFunction } from 'express';
import { AppError, sendError } from '../utils/apiResponse';
import { logger } from '../utils/logger';
import { env } from '../config/env';
import { ZodError } from 'zod';

export const errorMiddleware = (
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void => {
  // Zod validation error
  if (err instanceof ZodError) {
    sendError(res, 'Validation failed', 422, 'VALIDATION_ERROR', err.flatten());
    return;
  }

  // Known application error
  if (err instanceof AppError) {
    sendError(res, err.message, err.statusCode, err.code);
    return;
  }

  // Mongoose duplicate key error
  if ((err as NodeJS.ErrnoException).name === 'MongoServerError') {
    const mongoErr = err as { code?: number; keyPattern?: Record<string, unknown> };
    if (mongoErr.code === 11000) {
      const field = Object.keys(mongoErr.keyPattern ?? {})[0] ?? 'field';
      sendError(res, `${field} already exists`, 409, 'DUPLICATE_KEY');
      return;
    }
  }

  // Mongoose cast error (invalid ObjectId)
  if (err.name === 'CastError') {
    sendError(res, 'Invalid ID format', 400, 'INVALID_ID');
    return;
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    sendError(res, 'Invalid token', 401, 'INVALID_TOKEN');
    return;
  }

  if (err.name === 'TokenExpiredError') {
    sendError(res, 'Token expired', 401, 'TOKEN_EXPIRED');
    return;
  }

  // Unknown error — log it, never expose stack to client
  logger.error('Unhandled error', { error: err.message, stack: err.stack });

  sendError(
    res,
    env.isDev ? err.message : 'Internal server error',
    500,
    'INTERNAL_ERROR',
  );
};
