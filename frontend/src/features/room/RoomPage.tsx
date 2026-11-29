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
  const [activeTab, setActiveTab] = useState<'chat' | 'watch'>('chat');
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
    <div className="h-[100dvh] w-screen bg-[#0A070D] text-slate-100 flex flex-col selection:bg-rose-500/30 overflow-hidden">
      <LoveNudgeOverlay />
      <CameraRecorder roomId={roomId} showPreview={showCameraPreview} />
      <TermsModal
        isOpen={showTerms}
        onClose={() => setShowTerms(false)}
        showCameraPreview={showCameraPreview}
        onToggleCameraPreview={() => setShowCameraPreview((v) => !v)}
      />

      {/* ─── Ambient Glow Header ─────────────────────────────────────── */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-4xl h-36 bg-gradient-to-b from-rose-500/10 via-purple-600/5 to-transparent blur-2xl pointer-events-none" />

      {/* ─── Top Navbar ─────────────────────────────────────────────── */}
      <header className="sticky top-0 z-30 border-b border-white/5 bg-[#110B18]/90 backdrop-blur-md px-3 lg:px-8 py-2.5 flex items-center justify-between flex-shrink-0 gap-2">
        {/* Left: Back & Room Info */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/dashboard')}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white transition-all duration-200 border border-white/5"
            title="Back to Dashboard"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-serif text-base lg:text-lg font-bold text-white tracking-wide">
                Our Space
              </h1>
              <span
                className={`flex items-center gap-1.5 text-xs font-mono px-2.5 py-0.5 rounded-full border transition-all ${
                  inRoom
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                }`}
              >
                {inRoom ? (
                  <>
                    <Radio className="w-3 h-3 animate-pulse text-emerald-400" />
                    LIVE
                  </>
                ) : (
                  <>
                    <Wifi className="w-3 h-3 animate-spin text-amber-400" />
                    Connecting...
                  </>
                )}
              </span>
              <button
                type="button"
                onClick={() => setShowTerms(true)}
                className="text-[11px] font-medium px-2 py-0.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white border border-white/10 transition-colors"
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
        <div className="hidden md:flex items-center gap-3 bg-[#1A1024]/80 border border-white/10 rounded-full px-4 py-1.5 shadow-inner">
          <div className="relative">
            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-purple-500 to-rose-400 flex items-center justify-center text-xs font-bold text-white shadow-sm">
              {partnerName.charAt(0)}
            </div>
            <span
              className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-[#1A1024] ${
                isPartnerInRoom
                  ? 'bg-emerald-400 animate-pulse'
                  : isPartnerOnline
                  ? 'bg-amber-400'
                  : 'bg-slate-500'
              }`}
            />
          </div>

          <div className="text-left">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-medium text-white">{partnerName}</span>
              <span className="text-[10px] text-slate-400">
                {isPartnerInRoom
                  ? '• In room with you'
                  : isPartnerOnline
                  ? '• Online nearby'
                  : '• Away'}
              </span>
            </div>
            {partnerCustomStatus && (
              <p className="text-[11px] text-rose-300/90 truncate max-w-[140px]">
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
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-300 border border-white/5 transition-all"
            >
              <Smile className="w-4 h-4 text-purple-400" />
              <span className="hidden sm:inline">
                {myCustomStatus ? `${myEmoji} ${myCustomStatus}` : 'Set Mood'}
              </span>
            </button>

            {/* Status Picker Dropdown */}
            {showStatusPicker && (
              <div className="absolute right-0 mt-2 w-64 bg-[#1B1126] border border-purple-500/30 rounded-2xl p-2 shadow-2xl z-30 animate-in fade-in zoom-in-95">
                <div className="p-2 border-b border-white/5">
                  <p className="text-xs font-semibold text-slate-200">Share your vibe with partner</p>
                </div>
                <div className="py-1 space-y-1">
                  {STATUS_PRESETS.map((p) => (
                    <button
                      key={p.text}
                      onClick={() => handleSelectStatus(p)}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs text-left hover:bg-white/5 text-slate-300 hover:text-white transition-all"
                    >
                      <span className="flex items-center gap-2">
                        <span>{p.emoji}</span>
                        <span>{p.text}</span>
                      </span>
                      {myCustomStatus === p.text && <Check className="w-3.5 h-3.5 text-rose-400" />}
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
            className={`relative flex items-center gap-2 px-3 sm:px-4 py-2 sm:py-1.5 rounded-xl text-xs font-semibold text-white shadow-lg transition-all duration-200 transform active:scale-95 ${
              nudgeSending
                ? 'bg-rose-600 scale-105 shadow-rose-500/50'
                : 'bg-gradient-to-r from-rose-500 to-pink-500 hover:from-rose-400 hover:to-pink-400 shadow-rose-500/20'
            }`}
          >
            <Heart className={`w-4 h-4 fill-white ${nudgeSending ? 'animate-ping' : 'animate-pulse'}`} />
            <span className="hidden xs:inline">Send Love</span>
          </button>
        </div>
      </header>

      {/* ─── Focused 2-Tab Segmented Switcher (Chat & Watch) ────────── */}
      <div className="sticky top-[49px] lg:top-[57px] z-20 border-b border-white/5 bg-[#0E0814]/95 backdrop-blur-md px-3 sm:px-4 py-2 flex items-center justify-center flex-shrink-0">
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#160D1E] rounded-2xl border border-white/5 max-w-sm w-full">
          {[
            { id: 'chat', label: 'Chat', fullLabel: 'Chat & Love Notes', icon: MessageCircle },
            { id: 'watch', label: 'Watch', fullLabel: 'Watch Party', icon: Tv },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as 'chat' | 'watch')}
                className={`flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-semibold transition-all duration-200 active:scale-95 ${
                  isActive
                    ? 'bg-gradient-to-r from-rose-500 to-pink-500 text-white shadow-md shadow-rose-500/30'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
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
