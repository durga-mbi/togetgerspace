import { create } from 'zustand';

export type PresenceStatus = 'online' | 'in_room' | 'away' | 'offline';

export interface LoveNudge {
  id: string;
  fromUsername: string;
  type: string;
  message: string;
  timestamp: string;
}

interface PresenceState {
  partnerStatus: PresenceStatus;
  partnerCustomStatus?: string;
  partnerCustomEmoji?: string;
  partnerLastActive?: string;
  isInRoomWithPartner: boolean;
  activeNudge: LoveNudge | null;

  setPartnerPresence: (presence: {
    status: PresenceStatus;
    lastActive?: string;
    currentRoomId?: string;
  }, currentRoomId?: string) => void;
  setPartnerCustomStatus: (statusText: string, emoji?: string) => void;
  triggerNudge: (nudge: Omit<LoveNudge, 'id'>) => void;
  clearNudge: () => void;
  reset: () => void;
}

export const usePresenceStore = create<PresenceState>((set) => ({
  partnerStatus: 'offline',
  partnerCustomStatus: undefined,
  partnerCustomEmoji: undefined,
  partnerLastActive: undefined,
  isInRoomWithPartner: false,
  activeNudge: null,

  setPartnerPresence: (presence, currentRoomId) =>
    set((state) => ({
      partnerStatus: presence.status,
      partnerLastActive: presence.lastActive || state.partnerLastActive,
      isInRoomWithPartner:
        presence.status === 'in_room' &&
        !!currentRoomId &&
        presence.currentRoomId === currentRoomId,
    })),

  setPartnerCustomStatus: (statusText, emoji) =>
    set({
      partnerCustomStatus: statusText,
      partnerCustomEmoji: emoji,
    }),

  triggerNudge: (nudge) => {
    const id = Math.random().toString(36).substring(2, 9);
    set({ activeNudge: { ...nudge, id } });
  },

  clearNudge: () => set({ activeNudge: null }),

  reset: () =>
    set({
      partnerStatus: 'offline',
      partnerCustomStatus: undefined,
      partnerCustomEmoji: undefined,
      partnerLastActive: undefined,
      isInRoomWithPartner: false,
      activeNudge: null,
    }),
}));
