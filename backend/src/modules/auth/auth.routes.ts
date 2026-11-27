import { Router } from 'express';
import { authController } from './auth.controller';
import { validate } from '../../middleware/validate.middleware';
import { requireAuth } from '../../middleware/auth.middleware';
import { authRateLimit } from '../../middleware/rateLimit.middleware';
import { registerSchema, loginSchema } from './auth.schema';

const router = Router();

// POST /api/v1/auth/register
router.post(
  '/register',
  authRateLimit,
  validate(registerSchema),
  (req, res, next) => authController.register(req, res, next),
);

// POST /api/v1/auth/login
router.post(
  '/login',
  authRateLimit,
  validate(loginSchema),
  (req, res, next) => authController.login(req, res, next),
);

// POST /api/v1/auth/refresh
router.post('/refresh', (req, res, next) => authController.refresh(req, res, next));

// POST /api/v1/auth/logout
router.post('/logout', (req, res, next) => authController.logout(req, res, next));

// GET /api/v1/auth/me
router.get('/me', requireAuth, (req, res, next) => authController.me(req, res, next));

export default router;
