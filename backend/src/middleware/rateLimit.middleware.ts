import rateLimit from 'express-rate-limit';
import { sendError } from '../utils/apiResponse';

export const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    sendError(
      res,
      'Too many requests, please try again later.',
      429,
      'RATE_LIMITED',
    );
  },
});

export const generalRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    sendError(
      res,
      'Too many requests, please try again later.',
      429,
      'RATE_LIMITED',
    );
  },
});
