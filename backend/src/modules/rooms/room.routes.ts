import { Router } from 'express';
import crypto from 'crypto';
import { requireAuth } from '../../middleware/auth.middleware';
import { RoomController } from './room.controller';

const router = Router();

router.use(requireAuth);

router.post('/verify-passcode', (req, res) => {
  const input = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
  const expected: string = process.env.PREVIEW_PASSCODE ?? '';
  const a = Buffer.from(input, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  const valid = a.length === b.length && crypto.timingSafeEqual(a, b);
  res.json({ success: true, valid });
});

router.get('/:roomId/media', RoomController.getRoomMedia as any);
router.post('/:roomId/media', RoomController.updateRoomMedia as any);

export default router;
