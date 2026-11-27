import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware';
import { RoomController } from './room.controller';

const router = Router();

router.use(requireAuth);

router.get('/:roomId/media', RoomController.getRoomMedia as any);
router.post('/:roomId/media', RoomController.updateRoomMedia as any);

export default router;
