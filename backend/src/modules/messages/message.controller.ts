import { Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { Message } from './message.model';
import { Couple } from '../couples/couple.model';
import { sendSuccess, sendError } from '../../utils/apiResponse';
import { AuthenticatedRequest } from '../../middleware/auth.middleware';
import { SocketServer } from '../../realtime/socket';

export const messageController = {
  /**
   * GET /api/v1/messages/:roomId
   * Fetch paginated messages for a couple's room
   */
  getRoomMessages: async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const user = req.user!;
      const { roomId } = req.params;
      const limit = Math.min(parseInt(req.query.limit as string) || 50, 100);
      const before = req.query.before as string;

      if (!mongoose.Types.ObjectId.isValid(roomId)) {
        sendError(res, 'Invalid room ID', 400, 'INVALID_ROOM_ID');
        return;
      }

      // Verify user has access to this room
      const couple = await Couple.findOne({
        $or: [{ userOne: user.userId }, { userTwo: user.userId }],
        roomId: new mongoose.Types.ObjectId(roomId),
        status: 'active',
      });

      if (!couple) {
        sendError(res, 'Access to this room is denied', 403, 'FORBIDDEN');
        return;
      }

      const query: any = { roomId: new mongoose.Types.ObjectId(roomId) };
      if (before) {
        query.createdAt = { $lt: new Date(before) };
      }

      const messages = await Message.find(query)
        .sort({ createdAt: -1 })
        .limit(limit)
        .populate('senderId', 'name username avatar')
        .lean();

      // Return messages chronologically (oldest -> newest)
      sendSuccess(res, messages.reverse(), 'Messages fetched', 200);
    } catch (error) {
      next(error);
    }
  },

  /**
   * POST /api/v1/messages/:roomId
   * Send a message via REST API
   */
  sendMessage: async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const user = req.user!;
      const { roomId } = req.params;
      const { content, type = 'text', metadata } = req.body;

      if (!content || !content.trim()) {
        sendError(res, 'Message content is required', 400, 'EMPTY_CONTENT');
        return;
      }

      if (!mongoose.Types.ObjectId.isValid(roomId)) {
        sendError(res, 'Invalid room ID', 400, 'INVALID_ROOM_ID');
        return;
      }

      const couple = await Couple.findOne({
        $or: [{ userOne: user.userId }, { userTwo: user.userId }],
        status: 'active',
      });

      if (!couple) {
        sendError(res, 'Couple relationship required', 403, 'NO_COUPLE');
        return;
      }

      const newMessage = await Message.create({
        roomId: new mongoose.Types.ObjectId(roomId),
        coupleId: couple._id,
        senderId: new mongoose.Types.ObjectId(user.userId),
        content: content.trim(),
        type,
        metadata,
        readBy: [new mongoose.Types.ObjectId(user.userId)],
      });

      const populatedMessage = await Message.findById(newMessage._id)
        .populate('senderId', 'name username avatar')
        .lean();

      // Broadcast via socket if initialized
      try {
        const socketServer = SocketServer.getInstance();
        socketServer.io.to(`room:${roomId}`).emit('chat:new_message', populatedMessage);
      } catch {
        // Socket server not ready or test environment
      }

      sendSuccess(res, populatedMessage, 'Message sent', 201);
    } catch (error) {
      next(error);
    }
  },

  /**
   * POST /api/v1/messages/:roomId/read
   * Mark all unread messages as read by current user
   */
  markAsRead: async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const user = req.user!;
      const { roomId } = req.params;

      if (!mongoose.Types.ObjectId.isValid(roomId)) {
        sendError(res, 'Invalid room ID', 400, 'INVALID_ROOM_ID');
        return;
      }

      await Message.updateMany(
        {
          roomId: new mongoose.Types.ObjectId(roomId),
          senderId: { $ne: new mongoose.Types.ObjectId(user.userId) },
          readBy: { $ne: new mongoose.Types.ObjectId(user.userId) },
        },
        {
          $addToSet: { readBy: new mongoose.Types.ObjectId(user.userId) },
        },
      );

      sendSuccess(res, { markedRead: true }, 'Messages marked as read', 200);
    } catch (error) {
      next(error);
    }
  },
};
