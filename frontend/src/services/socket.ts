import { io, Socket } from 'socket.io-client';
import { useAuthStore } from '../features/auth/authStore';
import { ensureAuthToken } from './api';

let socket: Socket | null = null;

// Connect via relative proxy in dev or explicitly configured URL
const BACKEND_URL =
  import.meta.env.VITE_BACKEND_URL || import.meta.env.VITE_SOCKET_URL || '';

export const getSocket = (): Socket | null => socket;

export const initSocket = (): Socket => {
  if (socket) {
    if (socket.connected) {
      return socket;
    }
    const token = useAuthStore.getState().accessToken;
    if (token) {
      socket.auth = { token };
      socket.connect();
      return socket;
    }
  }

  // Pre-fetch token if missing
  if (!useAuthStore.getState().accessToken) {
    ensureAuthToken().then((token) => {
      if (token && socket && !socket.connected) {
        socket.auth = { token };
        socket.connect();
      }
    });
  }

  socket = io(BACKEND_URL, {
    auth: (cb) => {
      const currentToken = useAuthStore.getState().accessToken;
      if (currentToken) {
        cb({ token: currentToken });
      } else {
        ensureAuthToken().then((tok) => cb({ token: tok || '' }));
      }
    },
    transports: ['websocket', 'polling'],
    autoConnect: true,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
  });

  socket.on('connect', () => {
    console.log('✅ [Socket.IO] Connected successfully! ID:', socket?.id);
  });

  socket.on('disconnect', (reason) => {
    console.warn('⚠️ [Socket.IO] Disconnected:', reason);
  });

  socket.on('connect_error', async (error) => {
    console.warn('❌ [Socket.IO] Connection error:', error.message);
    if (error.message.includes('Authentication') || error.message.includes('Unauthorized') || error.message.includes('Token')) {
      // Refresh token and retry
      const newToken = await ensureAuthToken();
      if (newToken && socket) {
        socket.auth = { token: newToken };
        socket.connect();
      }
    }
  });

  return socket;
};

export const disconnectSocket = (): void => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};
