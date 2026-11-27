import api from '../../services/api';
import type { Message, MessageType } from '../../types';

export const chatApi = {
  /**
   * Fetch chat history for a room
   */
  getMessages: async (roomId: string, limit = 50, before?: string): Promise<Message[]> => {
    const params: Record<string, string | number> = { limit };
    if (before) params.before = before;

    const res = await api.get<{ data: Message[] }>(`/messages/${roomId}`, { params });
    return res.data.data;
  },

  /**
   * Send a message via REST fallback
   */
  sendMessage: async (
    roomId: string,
    content: string,
    type: MessageType = 'text',
    metadata?: any,
  ): Promise<Message> => {
    const res = await api.post<{ data: Message }>(`/messages/${roomId}`, {
      content,
      type,
      metadata,
    });
    return res.data.data;
  },

  /**
   * Mark all unread messages as read
   */
  markAsRead: async (roomId: string): Promise<void> => {
    await api.post(`/messages/${roomId}/read`);
  },
};
