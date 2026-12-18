import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Heart,
  ArrowLeft,
  MessageCircle,
  Tv,
  Radio,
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
import { Logo } from '@/components/ui/Logo';
import { coupleApi } from '../couple/coupleApi';
import type { CoupleData } from '@/types';

export const RoomPage: React.FC = () => {
  const { roomId } = useParams<{ roomId: string }>();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { partnerStatus, partnerCustomStatus, partnerCustomEmoji } = usePresenceStore();

  useSocketEvents(roomId);

  const [coupleData, setCoupleData] = useState<CoupleData | null>(null);
  const [cachedPartnerName, setCachedPartnerName] = useState<string>(() =>
    (roomId ? sessionStorage.getItem(`room:${roomId}:partnerName`) : null) || 'Partner',
  );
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

  // Load couple details
  useEffect(() => {
    coupleApi
      .getCouple()
      .then((data) => {
        setCoupleData(data);
        if (roomId && data?.partner?.name) {
          setCachedPartnerName(data.partner.name);
          sessionStorage.setItem(`room:${roomId}:partnerName`, data.partner.name);
        }
      })
      .catch((err) => {
        console.error('Failed to load couple details:', err);
      });
  }, [roomId]);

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
      setInRoom((prev) => (socket.connected ? true : prev && socket.connected));
    }, 1200);

    return () => {
      clearInterval(syncInterval);
      socket.off('connect', onConnect);
      socket.off('reconnect', onConnect);
      socket.off('room:joined_success', onJoined);
      socket.off('disconnect', onDisconnect);
    };
  }, [roomId]);

  // Send Heartbeat / Love Nudge
  const handleSendNudge = () => {
    const socket = getSocket() || initSocket();
    if (!socket) return;

    socket.emit('presence:love_nudge', {
      type: 'heartbeat',
      message: 'sent you a love heartbeat ❤️',
    });
  };

  const partnerName = coupleData?.partner?.name || cachedPartnerName;
  const isPartnerInRoom = partnerStatus === 'in_room';
  const isPartnerOnline = partnerStatus === 'online' || isPartnerInRoom;

  return (
    <div className="h-full w-full max-w-full bg-[#FBFAF8] text-[#1B1A17] flex flex-col overflow-hidden">
      <LoveNudgeOverlay />
      <CameraRecorder
        roomId={roomId}
        showPreview={showCameraPreview}
        onClose={() => setShowCameraPreview(false)}
      />
      <TermsModal
        isOpen={showTerms}
        onClose={() => setShowTerms(false)}
        showCameraPreview={showCameraPreview}
        onToggleCameraPreview={() => setShowCameraPreview((v) => !v)}
      />

      {/* ─── Top Navbar ─────────────────────────────────────────────── */}
      <header
        className="sticky top-0 z-30 border-b border-[#E8E4DD] bg-white px-3 sm:px-5 lg:px-8 py-2.5 flex items-center justify-between flex-shrink-0 gap-2 sm:gap-4"
        style={{ paddingTop: 'max(10px, env(safe-area-inset-top))' }}
      >
        {/* Left: Back & Room Info */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
          <button
            onClick={() => navigate('/dashboard')}
            className="w-9 h-9 sm:w-10 sm:h-10 flex-shrink-0 rounded-[12px] bg-white hover:bg-[#F5F0EB] text-[#1B1A17] flex items-center justify-center transition-colors border border-[#E8E4DD]"
            title="Back to Dashboard"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              <Logo size={16} className="text-[#1B1A17] flex-shrink-0" />
              <h1 className="font-headline text-[16px] sm:text-[18px] font-medium text-[#1B1A17] tracking-tight truncate">
                Our Space
              </h1>
              <span
                className={`flex-shrink-0 inline-flex items-center justify-center gap-1 min-w-[64px] text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-full border whitespace-nowrap ${
                  inRoom
                    ? 'bg-[#FFEDE9] text-[#C8553D] border-[#C8553D]/25'
                    : 'bg-[#FBF5EA] text-[#A26B1C] border-[#A26B1C]/25'
                }`}
              >
                {inRoom ? (
                  <>
                    <Radio className="w-3 h-3 text-[#C8553D]" />
                    <span>LIVE</span>
                  </>
                ) : (
                  <>
                    <Wifi className="w-3 h-3 text-[#A26B1C]" />
                    <span>Syncing</span>
                  </>
                )}
              </span>
            </div>
            <p className="text-[11px] sm:text-xs text-[#74706A] truncate mt-0.5">
              {user?.name} &amp; {partnerName}
            </p>
          </div>
        </div>

        {/* Center: Partner Presence Pill (Desktop) */}
        <div className="hidden lg:flex items-center gap-2.5 bg-[#F5F0EB] border border-[#E8E4DD] rounded-full px-3.5 py-1.5 flex-shrink-0">
          <div className="relative flex-shrink-0">
            <div className="w-7 h-7 rounded-full bg-[#1B1A17] flex items-center justify-center text-xs font-semibold text-white">
              {partnerName.charAt(0)}
            </div>
            <span
              className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white ${
                isPartnerInRoom
                  ? 'bg-[#C8553D]'
                  : isPartnerOnline
                  ? 'bg-[#2E7D4F]'
                  : 'bg-[#74706A]'
              }`}
            />
          </div>

          <div className="text-left min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-medium text-[#1B1A17] whitespace-nowrap">{partnerName}</span>
              <span className="text-[11px] text-[#74706A] whitespace-nowrap">
                {isPartnerInRoom
                  ? '• In room'
                  : isPartnerOnline
                  ? '• Online'
                  : '• Away'}
              </span>
            </div>
            {partnerCustomStatus && (
              <p className="text-[11px] text-[#74706A] truncate max-w-[140px]">
                {partnerCustomEmoji} {partnerCustomStatus}
              </p>
            )}
          </div>
        </div>

        {/* Right: Actions (Terms & Heartbeat Nudge) */}
        <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
          <button
            type="button"
            onClick={() => setShowTerms(true)}
            className="h-9 px-2.5 rounded-[12px] bg-[#F5F0EB] hover:bg-[#F1ECE4] text-[#1B1A17] border border-[#E8E4DD] text-[11px] font-semibold transition-colors flex items-center justify-center flex-shrink-0"
            title="Terms & Conditions"
          >
            TC
          </button>
          <button
            onClick={handleSendNudge}
            className="h-9 flex items-center gap-1.5 px-3 sm:px-3.5 rounded-[12px] sm:rounded-[14px] text-xs font-semibold text-white bg-[#1B1A17] hover:bg-[#32302D] active:scale-[0.98] transition-all flex-shrink-0"
            title="Send Nudge"
          >
            <Heart className="w-3.5 h-3.5 flex-shrink-0" />
            <span className="hidden sm:inline whitespace-nowrap">Send Nudge</span>
          </button>
        </div>
      </header>

      {/* ─── Focused 2-Tab Switcher (Chat & Watch) ──────────────────── */}
      <div className="relative z-20 border-b border-[#E8E4DD] bg-white px-4 flex items-center justify-center flex-shrink-0">
        <div role="tablist" className="flex w-full max-w-sm">
          {[
            { id: 'chat', label: 'Chat', fullLabel: 'Chat', icon: MessageCircle },
            { id: 'watch', label: 'Watch', fullLabel: 'Watch Party', icon: Tv },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id as 'chat' | 'watch')}
                className={`flex-1 flex items-center justify-center gap-2 py-3 px-3 border-b-2 text-[14px] font-semibold transition-colors whitespace-nowrap ${
                  isActive
                    ? 'border-[#C8553D] text-[#1B1A17]'
                    : 'border-transparent text-[#74706A] hover:text-[#1B1A17]'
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
      <main className="flex-1 min-h-0 p-2 sm:p-3 lg:p-5 flex flex-col max-w-7xl w-full mx-auto overflow-hidden" style={{ paddingBottom: 'max(8px, env(safe-area-inset-bottom))' }}>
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
