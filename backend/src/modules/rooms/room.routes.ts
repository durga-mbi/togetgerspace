import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware';
import { RoomController } from './room.controller';

const router = Router();

router.use(requireAuth);

router.get('/:roomId/media', RoomController.getRoomMedia);
router.post('/:roomId/media', RoomController.updateRoomMedia);

export default router;
