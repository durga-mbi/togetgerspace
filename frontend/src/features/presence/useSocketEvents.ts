import { useEffect } from 'react';
import { initSocket } from '../../services/socket';
import { usePresenceStore, PresenceStatus } from './presenceStore';
import { useAuthStore } from '../auth/authStore';

export const useSocketEvents = (currentRoomId?: string): void => {
  const { user } = useAuthStore();
  const { setPartnerPresence, setPartnerCustomStatus, triggerNudge } = usePresenceStore();

  useEffect(() => {
    if (!user) return;

    const socket = initSocket();

    const onPartnerPresence = (data: {
      userId: string;
      status: PresenceStatus;
      currentRoomId?: string;
      lastActive?: string;
    }) => {
      setPartnerPresence(data, currentRoomId);
    };

    const onPartnerCustomStatus = (data: {
      customStatus: string;
      customEmoji?: string;
    }) => {
      setPartnerCustomStatus(data.customStatus, data.customEmoji);
    };

    const onLoveNudge = (data: {
      fromUsername: string;
      type: string;
      message: string;
      timestamp: string;
    }) => {
      triggerNudge(data);
      // Auto clear nudge after 4.5 seconds
      setTimeout(() => {
        usePresenceStore.getState().clearNudge();
      }, 4500);
    };

    socket.on('partner:presence', onPartnerPresence);
    socket.on('partner:custom_status', onPartnerCustomStatus);
    socket.on('presence:love_nudge_received', onLoveNudge);

    // Heartbeat every 20 seconds
    const heartbeatInterval = setInterval(() => {
      if (socket.connected) {
        socket.emit('presence:heartbeat');
      }
    }, 20000);

    return () => {
      socket.off('partner:presence', onPartnerPresence);
      socket.off('partner:custom_status', onPartnerCustomStatus);
      socket.off('presence:love_nudge_received', onLoveNudge);
      clearInterval(heartbeatInterval);
    };
  }, [user, currentRoomId, setPartnerPresence, setPartnerCustomStatus, triggerNudge]);
};
