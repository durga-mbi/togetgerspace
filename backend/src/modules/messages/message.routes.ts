import { Router, Request, Response, NextFunction } from 'express';
import { messageController } from './message.controller';
import { requireAuth, AuthenticatedRequest } from '../../middleware/auth.middleware';

const router = Router();

router.use(requireAuth);

// GET /api/v1/messages/:roomId
router.get('/:roomId', (req: Request, res: Response, next: NextFunction) =>
  messageController.getRoomMessages(req as unknown as AuthenticatedRequest, res, next),
);

// POST /api/v1/messages/:roomId
router.post('/:roomId', (req: Request, res: Response, next: NextFunction) =>
  messageController.sendMessage(req as unknown as AuthenticatedRequest, res, next),
);

// POST /api/v1/messages/:roomId/read
router.post('/:roomId/read', (req: Request, res: Response, next: NextFunction) =>
  messageController.markAsRead(req as unknown as AuthenticatedRequest, res, next),
);

export default router;
