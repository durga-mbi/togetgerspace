import { Request, Response, NextFunction } from 'express';
import { coupleService } from './couple.service';
import { sendSuccess } from '../../utils/apiResponse';
import { AuthenticatedRequest } from '../../middleware/auth.middleware';
import { getIO } from '../../realtime/socket';

export class CoupleController {
  async invite(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { userId } = (req as AuthenticatedRequest).user;
      const result = await coupleService.generateInvite(userId);
      sendSuccess(res, result, 'Invite code generated', 201);
    } catch (error) {
      next(error);
    }
  }

  async accept(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { userId } = (req as AuthenticatedRequest).user;
      const { couple, room } = await coupleService.acceptInvite(req.body, userId);
      const io = getIO();
      if (io) {
        io.to(`user:${couple.userOne.toString()}`)
          .to(`user:${couple.userTwo.toString()}`)
          .emit('couple:connected', { roomId: room._id });
      }
      sendSuccess(res, { couple, roomId: room._id }, 'Connected! Your space is ready.', 201);
    } catch (error) {
      next(error);
    }
  }

  async getCouple(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { userId } = (req as AuthenticatedRequest).user;
      const data = await coupleService.getCouple(userId);
      sendSuccess(res, data);
    } catch (error: any) {
      if (error?.statusCode === 404 || error?.code === 'NOT_FOUND') {
        sendSuccess(res, null);
        return;
      }
      next(error);
    }
  }
}

export const coupleController = new CoupleController();
