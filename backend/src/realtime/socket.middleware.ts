import { Socket } from 'socket.io';
import { verifyAccessToken } from '../utils/jwt';
import { getRedis } from '../database/redis';
import { CONSTANTS } from '../config/constants';
import { logger } from '../utils/logger';

export interface AuthenticatedSocket extends Socket {
  data: {
    user: {
      userId: string;
      email: string;
      username: string;
    };
    roomId?: string;
    coupleId?: string;
  };
}

export const socketAuthMiddleware = async (
  socket: Socket,
  next: (err?: Error) => void,
): Promise<void> => {
  try {
    const token =
      socket.handshake.auth?.token ||
      socket.handshake.headers?.authorization?.replace('Bearer ', '');

    if (!token) {
      return next(new Error('Authentication required'));
    }

    // Verify token
    const payload = verifyAccessToken(token);

    // Check if token has been blacklisted in Redis
    const redis = getRedis();
    const isBlacklisted = await redis.get(
      CONSTANTS.REDIS_KEYS.REFRESH_TOKEN_BLACKLIST(payload.userId),
    );
    if (isBlacklisted) {
      return next(new Error('Token revoked'));
    }

    // Attach user to socket data
    socket.data.user = {
      userId: payload.userId,
      email: payload.email,
      username: payload.username,
    };

    logger.debug(`Socket authenticated for user: ${payload.username} (${socket.id})`);
    next();
  } catch (error) {
    logger.warn('Socket authentication failed', { error });
    next(new Error('Unauthorized socket connection'));
  }
};
