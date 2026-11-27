import { getRedis } from '../database/redis';
import { CONSTANTS } from '../config/constants';
import { logger } from '../utils/logger';

export interface UserPresence {
  userId: string;
  status: 'online' | 'in_room' | 'away' | 'offline';
  customStatus?: string;
  customEmoji?: string;
  currentRoomId?: string;
  lastActive: string;
  socketCount: number;
}

export const presenceService = {
  /**
   * Mark user as connected / online
   */
  setUserOnline: async (
    userId: string,
    socketId: string,
    roomId?: string,
  ): Promise<UserPresence> => {
    const redis = getRedis();
    const userSocketsKey = `${CONSTANTS.REDIS_KEYS.PRESENCE(userId)}:sockets`;
    const userPresenceKey = `${CONSTANTS.REDIS_KEYS.PRESENCE(userId)}:data`;

    // Add socket to set
    await redis.sadd(userSocketsKey, socketId);
    // Refresh TTL for the sockets key (e.g. 24 hours max)
    await redis.expire(userSocketsKey, 86400);

    const socketCount = await redis.scard(userSocketsKey);

    const existingRaw = await redis.get(userPresenceKey);
    let presence: UserPresence = existingRaw
      ? JSON.parse(existingRaw)
      : {
          userId,
          status: roomId ? 'in_room' : 'online',
          lastActive: new Date().toISOString(),
          socketCount: 1,
        };

    presence.status = roomId ? 'in_room' : 'online';
    if (roomId) presence.currentRoomId = roomId;
    presence.lastActive = new Date().toISOString();
    presence.socketCount = socketCount;

    await redis.set(userPresenceKey, JSON.stringify(presence), 'EX', 86400);

    logger.debug(`User ${userId} is now online (${socketCount} active sockets)`);
    return presence;
  },

  /**
   * Set user custom status / mood
   */
  setCustomStatus: async (
    userId: string,
    customStatus: string,
    customEmoji?: string,
  ): Promise<UserPresence | null> => {
    const redis = getRedis();
    const userPresenceKey = `${CONSTANTS.REDIS_KEYS.PRESENCE(userId)}:data`;
    const existingRaw = await redis.get(userPresenceKey);

    if (!existingRaw) return null;

    const presence: UserPresence = JSON.parse(existingRaw);
    presence.customStatus = customStatus;
    if (customEmoji) presence.customEmoji = customEmoji;
    presence.lastActive = new Date().toISOString();

    await redis.set(userPresenceKey, JSON.stringify(presence), 'EX', 86400);
    return presence;
  },

  /**
   * Mark user socket disconnected
   */
  setUserOffline: async (
    userId: string,
    socketId: string,
  ): Promise<{ isCompletelyOffline: boolean; presence: UserPresence }> => {
    const redis = getRedis();
    const userSocketsKey = `${CONSTANTS.REDIS_KEYS.PRESENCE(userId)}:sockets`;
    const userPresenceKey = `${CONSTANTS.REDIS_KEYS.PRESENCE(userId)}:data`;

    await redis.srem(userSocketsKey, socketId);
    const remainingSockets = await redis.scard(userSocketsKey);

    const existingRaw = await redis.get(userPresenceKey);
    let presence: UserPresence = existingRaw
      ? JSON.parse(existingRaw)
      : {
          userId,
          status: 'offline',
          lastActive: new Date().toISOString(),
          socketCount: 0,
        };

    if (remainingSockets === 0) {
      presence.status = 'offline';
      presence.socketCount = 0;
      presence.currentRoomId = undefined;
      presence.lastActive = new Date().toISOString();
      await redis.set(userPresenceKey, JSON.stringify(presence), 'EX', 604800); // retain for 7 days
      await redis.del(userSocketsKey);
      return { isCompletelyOffline: true, presence };
    } else {
      presence.socketCount = remainingSockets;
      presence.lastActive = new Date().toISOString();
      await redis.set(userPresenceKey, JSON.stringify(presence), 'EX', 86400);
      return { isCompletelyOffline: false, presence };
    }
  },

  /**
   * Get presence of a specific user
   */
  getUserPresence: async (userId: string): Promise<UserPresence> => {
    const redis = getRedis();
    const userPresenceKey = `${CONSTANTS.REDIS_KEYS.PRESENCE(userId)}:data`;
    const data = await redis.get(userPresenceKey);

    if (data) {
      return JSON.parse(data);
    }

    return {
      userId,
      status: 'offline',
      lastActive: new Date(0).toISOString(),
      socketCount: 0,
    };
  },

  /**
   * Update heartbeat ping from user
   */
  touchHeartbeat: async (userId: string): Promise<void> => {
    const redis = getRedis();
    const userPresenceKey = `${CONSTANTS.REDIS_KEYS.PRESENCE(userId)}:data`;
    const existingRaw = await redis.get(userPresenceKey);
    if (existingRaw) {
      const presence: UserPresence = JSON.parse(existingRaw);
      presence.lastActive = new Date().toISOString();
      await redis.set(userPresenceKey, JSON.stringify(presence), 'EX', 86400);
    }
  },
};
