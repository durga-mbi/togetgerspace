import { Response } from 'express';
import mongoose from 'mongoose';
import { AuthenticatedRequest } from '../../middleware/auth.middleware';
import { Room } from './room.model';
import { logger } from '../../utils/logger';

export class RoomController {
  public static async getRoomMedia(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { roomId } = req.params;

      if (!mongoose.Types.ObjectId.isValid(roomId)) {
        res.status(400).json({ success: false, error: 'Invalid room ID' });
        return;
      }

      const room = await Room.findById(roomId).lean();
      if (!room) {
        res.status(404).json({ success: false, error: 'Room not found' });
        return;
      }

      res.status(200).json({
        success: true,
        data: room.activeMedia || {
          provider: 'youtube',
          mediaId: 'jfKfPfyJRdk',
          title: 'Lofi Hip Hop Radio ☕ Beats to Relax & Study',
          status: 'playing',
          position: 0,
        },
      });
    } catch (err: any) {
      logger.error('Error fetching room media', { error: err.message });
      res.status(500).json({ success: false, error: 'Failed to fetch media state' });
    }
  }

  public static async updateRoomMedia(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { roomId } = req.params;
      const { mediaId, title, status = 'playing', position = 0, provider = 'youtube' } = req.body;

      if (!mongoose.Types.ObjectId.isValid(roomId)) {
        res.status(400).json({ success: false, error: 'Invalid room ID' });
        return;
      }

      const updated = await Room.findByIdAndUpdate(
        roomId,
        {
          activeMedia: {
            provider,
            mediaId,
            title: title || 'YouTube Video',
            status,
            position,
            updatedBy: new mongoose.Types.ObjectId(req.user!.userId),
            updatedAt: new Date(),
          },
        },
        { new: true },
      ).lean();

      res.status(200).json({
        success: true,
        data: updated?.activeMedia,
      });
    } catch (err: any) {
      logger.error('Error updating room media', { error: err.message });
      res.status(500).json({ success: false, error: 'Failed to update media state' });
    }
  }
}
