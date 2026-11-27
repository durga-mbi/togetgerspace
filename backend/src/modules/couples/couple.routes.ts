import { Router } from 'express';
import { coupleController } from './couple.controller';
import { requireAuth } from '../../middleware/auth.middleware';
import { validate } from '../../middleware/validate.middleware';
import { acceptInviteSchema } from './couple.schema';

const router = Router();

// All couple routes require authentication
router.use(requireAuth);

// POST /api/v1/couple/invite
router.post('/invite', (req, res, next) => coupleController.invite(req, res, next));

// POST /api/v1/couple/accept
router.post(
  '/accept',
  validate(acceptInviteSchema),
  (req, res, next) => coupleController.accept(req, res, next),
);

// GET /api/v1/couple
router.get('/', (req, res, next) => coupleController.getCouple(req, res, next));

export default router;
