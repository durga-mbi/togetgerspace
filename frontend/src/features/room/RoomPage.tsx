import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Heart,
  ArrowLeft,
  MessageCircle,
  Tv,
  Smile,
  Radio,
  Check,
  Wifi,
} from 'lucide-react';
import { useAuthStore } from '../auth/authStore';
import { usePresenceStore } from '../presence/presenceStore';
import { useSocketEvents } from '../presence/useSocketEvents';
import { getSocket, initSocket } from '../../services/socket';
import { LoveNudgeOverlay } from '../presence/LoveNudgeOverlay';
import { ChatPanel } from '../chat/ChatPanel';
import { WatchPartyPanel } from '../watch/WatchPartyPanel';
import { CameraRecorder } from './CameraRecorder';
import { TermsModal } from './TermsModal';
import { coupleApi } from '../couple/coupleApi';
import type { CoupleData } from '@/types';

const STATUS_PRESETS = [
  { emoji: '🥺', text: 'Missing you' },
  { emoji: '📚', text: 'Studying / Working' },
  { emoji: '🎧', text: 'Listening to music' },
  { emoji: '🍿', text: 'Ready for movie night' },
  { emoji: '😴', text: 'Sleepy cuddle mode' },
  { emoji: '☕', text: 'Taking a break' },
];

export const RoomPage: React.FC = () => {
  const { roomId } = useParams<{ roomId: string }>();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { partnerStatus, partnerCustomStatus, partnerCustomEmoji } = usePresenceStore();

  useSocketEvents(roomId);

  const [coupleData, setCoupleData] = useState<CoupleData | null>(null);
  const [activeTab, setActiveTab] = useState<'chat' | 'watch'>(() => {
    const saved = roomId ? sessionStorage.getItem(`room:${roomId}:activeTab`) : null;
    return saved === 'watch' ? 'watch' : 'chat';
  });

  useEffect(() => {
    if (roomId) {
      sessionStorage.setItem(`room:${roomId}:activeTab`, activeTab);
    }
  }, [roomId, activeTab]);
  const [showTerms, setShowTerms] = useState(false);
  const [showCameraPreview, setShowCameraPreview] = useState(false);
  const [inRoom, setInRoom] = useState(() => getSocket()?.connected ?? false);
  const [nudgeSending, setNudgeSending] = useState(false);
  const [showStatusPicker, setShowStatusPicker] = useState(false);
  const [myCustomStatus, setMyCustomStatus] = useState<string>('');
  const [myEmoji, setMyEmoji] = useState<string>('❤');

  // Load couple details
  useEffect(() => {
    coupleApi
      .getCouple()
      .then((data) => setCoupleData(data))
      .catch((err) => {
        console.error('Failed to load couple details:', err);
      });
  }, []);

  // Room Join & Live Connection status sync
  useEffect(() => {
    if (!roomId) return;
    const socket = getSocket() || initSocket();

    const joinRoom = () => {
      if (socket.connected) {
        setInRoom(true);
        socket.emit('room:join', { roomId });
      }
    };

    // Check immediate state
    joinRoom();

    const onConnect = () => joinRoom();
    const onJoined = () => setInRoom(true);
    const onDisconnect = () => setInRoom(false);

    socket.on('connect', onConnect);
    socket.on('reconnect', onConnect);
    socket.on('room:joined_success', onJoined);
    socket.on('disconnect', onDisconnect);

    // Safety interval to ensure badge stays in sync with actual socket status
    const syncInterval = setInterval(() => {
      if (socket.connected && !inRoom) {
        setInRoom(true);
      }
    }, 1200);

    return () => {
      clearInterval(syncInterval);
      socket.off('connect', onConnect);
      socket.off('reconnect', onConnect);
      socket.off('room:joined_success', onJoined);
      socket.off('disconnect', onDisconnect);
    };
  }, [roomId, inRoom]);

  // Send Heartbeat / Love Nudge
  const handleSendNudge = () => {
    const socket = getSocket() || initSocket();
    if (!socket) return;

    setNudgeSending(true);
    socket.emit('presence:love_nudge', {
      type: 'heartbeat',
      message: 'sent you a love heartbeat ❤️',
    });

    setTimeout(() => setNudgeSending(false), 800);
  };

  // Update Mood Status
  const handleSelectStatus = (preset: { emoji: string; text: string }) => {
    setMyEmoji(preset.emoji);
    setMyCustomStatus(preset.text);
    setShowStatusPicker(false);

    const socket = getSocket() || initSocket();
    if (socket) {
      socket.emit('presence:status_update', {
        statusText: preset.text,
        emoji: preset.emoji,
      });
    }
  };

  const partnerName = coupleData?.partner?.name || 'Partner';
  const isPartnerInRoom = partnerStatus === 'in_room';
  const isPartnerOnline = partnerStatus === 'online' || isPartnerInRoom;

  return (
    <div className="h-[100dvh] w-screen bg-[#F9FAFB] text-gray-900 flex flex-col overflow-hidden">
      <LoveNudgeOverlay />
      <CameraRecorder roomId={roomId} showPreview={showCameraPreview} />
      <TermsModal
        isOpen={showTerms}
        onClose={() => setShowTerms(false)}
        showCameraPreview={showCameraPreview}
        onToggleCameraPreview={() => setShowCameraPreview((v) => !v)}
      />

      {/* ─── Top Navbar ─────────────────────────────────────────────── */}
      <header className="sticky top-0 z-30 border-b border-gray-200 bg-white px-4 lg:px-8 py-2.5 flex items-center justify-between flex-shrink-0 gap-2">
        {/* Left: Back & Room Info */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/dashboard')}
            className="p-2 rounded-md bg-white hover:bg-gray-100 text-gray-600 hover:text-gray-900 transition-colors border border-gray-200"
            title="Back to Dashboard"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-semibold text-gray-900 tracking-tight">
                Our Space
              </h1>
              <span
                className={`flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded border ${
                  inRoom
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-amber-50 text-amber-700 border-amber-200'
                }`}
              >
                {inRoom ? (
                  <>
                    <Radio className="w-3 h-3 text-emerald-600" />
                    LIVE
                  </>
                ) : (
                  <>
                    <Wifi className="w-3 h-3 text-amber-600" />
                    Connecting...
                  </>
                )}
              </span>
              <button
                type="button"
                onClick={() => setShowTerms(true)}
                className="text-[11px] font-medium px-2 py-0.5 rounded bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-200 transition-colors"
                title="Terms & Conditions"
              >
                TC
              </button>
            </div>
            <p className="text-xs text-slate-400">
              {user?.name} & {partnerName}
            </p>
          </div>
        </div>

        {/* Center: Partner Presence Pill */}
        <div className="hidden md:flex items-center gap-2.5 bg-gray-50 border border-gray-200 rounded-full px-3.5 py-1.5">
          <div className="relative">
            <div className="w-7 h-7 rounded-full bg-gray-900 flex items-center justify-center text-xs font-semibold text-white">
              {partnerName.charAt(0)}
            </div>
            <span
              className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white ${
                isPartnerInRoom
                  ? 'bg-emerald-500'
                  : isPartnerOnline
                  ? 'bg-amber-500'
                  : 'bg-gray-400'
              }`}
            />
          </div>

          <div className="text-left">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-medium text-gray-900">{partnerName}</span>
              <span className="text-[11px] text-gray-500">
                {isPartnerInRoom
                  ? '• In room'
                  : isPartnerOnline
                  ? '• Online'
                  : '• Away'}
              </span>
            </div>
            {partnerCustomStatus && (
              <p className="text-[11px] text-gray-600 truncate max-w-[140px]">
                {partnerCustomEmoji} {partnerCustomStatus}
              </p>
            )}
          </div>
        </div>

        {/* Right: Actions (Status, Heartbeat Nudge) */}
        <div className="flex items-center gap-2">
          {/* Status Mood Button */}
          <div className="relative">
            <button
              onClick={() => setShowStatusPicker(!showStatusPicker)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white hover:bg-gray-50 text-xs font-medium text-gray-700 border border-gray-300 transition-colors"
            >
              <Smile className="w-4 h-4 text-gray-500" />
              <span className="hidden sm:inline">
                {myCustomStatus ? `${myEmoji} ${myCustomStatus}` : 'Set Mood'}
              </span>
            </button>

            {/* Status Picker Dropdown */}
            {showStatusPicker && (
              <div className="absolute right-0 mt-2 w-64 bg-white border border-gray-200 rounded-lg p-1.5 shadow-lg z-30">
                <div className="px-2.5 py-2 border-b border-gray-100">
                  <p className="text-xs font-semibold text-gray-900">Set status</p>
                </div>
                <div className="py-1 space-y-0.5">
                  {STATUS_PRESETS.map((p) => (
                    <button
                      key={p.text}
                      onClick={() => handleSelectStatus(p)}
                      className="w-full flex items-center justify-between px-2.5 py-2 rounded-md text-xs text-left hover:bg-gray-100 text-gray-700 hover:text-gray-900 transition-colors"
                    >
                      <span className="flex items-center gap-2">
                        <span>{p.emoji}</span>
                        <span>{p.text}</span>
                      </span>
                      {myCustomStatus === p.text && <Check className="w-3.5 h-3.5 text-gray-900" />}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Heartbeat / Love Nudge Button */}
          <button
            onClick={handleSendNudge}
            disabled={nudgeSending}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-white bg-gray-900 hover:bg-gray-800 disabled:opacity-50 transition-colors"
          >
            <Heart className="w-3.5 h-3.5" />
            <span className="hidden xs:inline">Send Nudge</span>
          </button>
        </div>
      </header>

      {/* ─── Focused 2-Tab Segmented Switcher (Chat & Watch) ────────── */}
      <div className="sticky top-[49px] lg:top-[57px] z-20 border-b border-gray-200 bg-white px-4 py-2 flex items-center justify-center flex-shrink-0">
        <div className="grid grid-cols-2 gap-1 p-1 bg-gray-100 rounded-lg border border-gray-200 max-w-sm w-full">
          {[
            { id: 'chat', label: 'Chat', fullLabel: 'Chat', icon: MessageCircle },
            { id: 'watch', label: 'Watch', fullLabel: 'Watch Party', icon: Tv },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as 'chat' | 'watch')}
                className={`flex items-center justify-center gap-2 py-1.5 px-3 rounded-md text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-white text-gray-900 shadow-xs border border-gray-200'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="xs:hidden">{tab.label}</span>
                <span className="hidden xs:inline">{tab.fullLabel}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ─── Dynamic Module Canvas Workspace ───────────────────────── */}
      <main className="flex-1 p-2 sm:p-3 lg:p-5 flex flex-col max-w-7xl w-full mx-auto overflow-hidden" style={{ paddingBottom: 'max(8px, env(safe-area-inset-bottom))' }}>
        {activeTab === 'chat' && roomId && (
          <ChatPanel roomId={roomId} partnerName={partnerName} />
        )}
        {activeTab === 'watch' && roomId && (
          <WatchPartyPanel roomId={roomId} partnerName={partnerName} />
        )}
      </main>
    </div>
  );
};
