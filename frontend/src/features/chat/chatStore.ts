import { create } from 'zustand';
import type { Message, MessageReaction } from '../../types';

interface ChatState {
  messages: Message[];
  isPartnerTyping: boolean;
  activeReactionMessageId: string | null;

  setMessages: (messages: Message[]) => void;
  addMessage: (message: Message) => void;
  updateReactions: (messageId: string, reactions: MessageReaction[]) => void;
  setPartnerTyping: (isTyping: boolean) => void;
  setActiveReactionMessageId: (id: string | null) => void;
  clearMessages: () => void;
}

export const useChatStore = create<ChatState>((set) => ({
  messages: [],
  isPartnerTyping: false,
  activeReactionMessageId: null,

  setMessages: (messages) => set({ messages }),

  addMessage: (message) =>
    set((state) => {
      // Avoid duplicates
      if (state.messages.some((m) => m._id === message._id)) {
        return state;
      }
      return { messages: [...state.messages, message] };
    }),

  updateReactions: (messageId, reactions) =>
    set((state) => ({
      messages: state.messages.map((m) =>
        m._id === messageId ? { ...m, reactions } : m,
      ),
    })),

  setPartnerTyping: (isTyping) => set({ isPartnerTyping: isTyping }),

  setActiveReactionMessageId: (id) => set({ activeReactionMessageId: id }),

  clearMessages: () => set({ messages: [], isPartnerTyping: false }),
}));
