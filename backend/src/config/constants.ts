export const CONSTANTS = {
  API_VERSION: 'v1',
  API_PREFIX: '/api/v1',

  // Redis key prefixes
  REDIS_KEYS: {
    REFRESH_TOKEN_BLACKLIST: (tokenId: string) => `blacklist:${tokenId}`,
    INVITE_CODE: (code: string) => `invite:${code}`,
    PRESENCE: (userId: string) => `presence:${userId}`,
  },

  // TTLs in seconds
  TTL: {
    REFRESH_TOKEN_BLACKLIST: 7 * 24 * 60 * 60, // 7 days
    INVITE_CODE: 24 * 60 * 60,                  // 24 hours
    PRESENCE: 30,                                // 30 seconds (heartbeat)
  },

  // Pagination
  MESSAGES_PAGE_SIZE: 50,

  // Invite code
  INVITE_CODE_LENGTH: 8,
} as const;
