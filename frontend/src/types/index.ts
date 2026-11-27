// Shared TypeScript types across the frontend

export type UserStatus = 'online' | 'away' | 'offline';

export interface User {
  _id: string;
  name: string;
  username: string;
  email: string;
  avatar: string | null;
  status: UserStatus;
  lastSeen: string;
  createdAt: string;
  updatedAt: string;
}

export interface Couple {
  _id: string;
  userOne: string;
  userTwo: string;
  roomId: string;
  status: 'pending' | 'active' | 'ended';
  createdAt: string;
}

export interface Room {
  _id: string;
  coupleId: string;
  name: string;
  activeMedia: {
    provider: 'youtube' | 'instagram' | null;
    mediaId: string | null;
    status: 'playing' | 'paused' | 'idle';
    position: number;
  } | null;
}

export type MessageType = 'text' | 'image' | 'voice' | 'love_note' | 'nudge';

export interface MessageReaction {
  userId: string;
  emoji: string;
}

export interface Message {
  _id: string;
  roomId: string;
  coupleId: string;
  senderId: {
    _id: string;
    name: string;
    username: string;
    avatar?: string | null;
  } | string;
  content: string;
  type: MessageType;
  metadata?: {
    color?: string;
    mediaUrl?: string;
    duration?: number;
    title?: string;
  };
  reactions: MessageReaction[];
  readBy: string[];
  createdAt: string;
  updatedAt: string;
}

// API response shapes
export interface ApiSuccess<T> {
  success: true;
  data: T;
  message?: string;
}

export interface ApiError {
  success: false;
  error: string;
  code?: string;
  details?: unknown;
}

// Auth
export interface AuthData {
  user: User;
  accessToken: string;
}

// Couple
export interface CoupleData {
  couple: Couple;
  partner: User;
  roomId: string;
}

export interface InviteData {
  code: string;
  expiresIn: number;
}
