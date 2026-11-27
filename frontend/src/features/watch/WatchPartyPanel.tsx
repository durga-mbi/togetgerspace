import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Play,
  Pause,
  Tv,
  RotateCcw,
  Search,
  ExternalLink,
  Users,
  AlertCircle,
  X,
  Volume2,
  Film,
  Music,
  Coffee,
  Flame,
  Globe2,
  Clock,
  Radio,
} from 'lucide-react';
import { getSocket, initSocket } from '../../services/socket';
import { api } from '../../services/api';
import { LocalVideoLive } from './LocalVideoLive';

declare global {
  interface Window {
    YT: any;
    onYouTubeIframeAPIReady: () => void;
  }
}

interface WatchPartyPanelProps {
  roomId: string;
  partnerName: string;
}

interface PresetVideo {
  id: string;
  title: string;
  category: 'lofi' | 'cozy' | 'nature' | 'space' | 'jazz';
  tag: string;
  icon: React.ElementType;
}

const PRESET_VIDEOS: PresetVideo[] = [
  {
    id: 'jfKfPfyJRdk',
    title: 'Lofi Hip Hop Radio ☕ Beats to Relax & Study',
    category: 'lofi',
    tag: 'Chill Vibe',
    icon: Coffee,
  },
  {
    id: '5qap5aO4i9A',
    title: 'Chill Coffee Shop & Gentle Rain 🌧️',
    category: 'cozy',
    tag: 'Rain & Cafe',
    icon: Volume2,
  },
  {
    id: 'L_LUpnjgPso',
    title: 'Cozy Fireplace with Warm Crackling Sounds 🔥',
    category: 'cozy',
    tag: 'Cozy Night',
    icon: Flame,
  },
  {
    id: '7NOSDKb0HlU',
    title: 'Scenic Nature 4K Relaxation & Gentle Music 🌲',
    category: 'nature',
    tag: 'Scenic 4K',
    icon: Film,
  },
  {
    id: '21X5lGlDOfg',
    title: 'NASA Live: Earth From Space ISS Stream 🌍',
    category: 'space',
    tag: 'Live Space',
    icon: Globe2,
  },
  {
    id: 'Dx5qFachd3A',
    title: 'Romantic Midnight Jazz & Soft Rain 🎷',
    category: 'jazz',
    tag: 'Romantic',
    icon: Music,
  },
];

const formatTime = (totalSeconds: number): string => {
  if (isNaN(totalSeconds) || totalSeconds < 0) return '0:00';
  const mins = Math.floor(totalSeconds / 60);
  const secs = Math.floor(totalSeconds % 60);
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
};

/**
 * Robust YouTube video ID parser
 */
export const extractYoutubeId = (input: string): string | null => {
  if (!input) return null;
  let str = input.trim().replace(/['"<>]/g, '');

  const iframeSrcMatch = str.match(/src=([^ ]+)/i);
  if (iframeSrcMatch) {
    str = iframeSrcMatch[1].replace(/['"]/g, '');
  }

  // 1. Raw 11-char ID
  if (/^[a-zA-Z0-9_-]{11}$/.test(str)) {
    return str;
  }

  // 2. youtu.be/ID
  const youtuMatch = str.match(/youtu\.be\/([a-zA-Z0-9_-]{11})/i);
  if (youtuMatch) return youtuMatch[1];

  // 3. youtube.com/shorts/ID
  const shortsMatch = str.match(/youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/i);
  if (shortsMatch) return shortsMatch[1];

  // 4. youtube.com/live/ID
  const liveMatch = str.match(/youtube\.com\/live\/([a-zA-Z0-9_-]{11})/i);
  if (liveMatch) return liveMatch[1];

  // 5. youtube.com/embed/ID
  const embedMatch = str.match(/youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/i);
  if (embedMatch) return embedMatch[1];

  // 6. Query param ?v=ID or &v=ID
  const vParamMatch = str.match(/[?&]v=([a-zA-Z0-9_-]{11})/i);
  if (vParamMatch) return vParamMatch[1];

  // 7. URL pathname parsing
  try {
    const urlObj = new URL(str.startsWith('http') ? str : `https://${str}`);
    const v = urlObj.searchParams.get('v');
    if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;

    const parts = urlObj.pathname.split('/').filter(Boolean);
    for (const part of parts) {
      if (/^[a-zA-Z0-9_-]{11}$/.test(part)) return part;
    }
  } catch {}

  // 8. General regex fallback
  const genericMatch = str.match(/(?:v=|\/embed\/|\/shorts\/|\/live\/|youtu\.be\/)([a-zA-Z0-9_-]{11})/i);
  return genericMatch ? genericMatch[1] : null;
};

export const WatchPartyPanel: React.FC<WatchPartyPanelProps> = ({ roomId, partnerName }) => {
  const [watchMode, setWatchMode] = useState<'youtube' | 'local'>('youtube');
  const storageKey = `ts_watch_${roomId}`;
  const getInitialState = () => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          id: parsed.id || 'jfKfPfyJRdk',
          title: parsed.title || 'Lofi Hip Hop Radio ☕ Beats to Relax & Study',
          isPlaying: parsed.isPlaying ?? true,
          position: parsed.position || 0,
        };
      }
    } catch {}
    return {
      id: 'jfKfPfyJRdk',
      title: 'Lofi Hip Hop Radio ☕ Beats to Relax & Study',
      isPlaying: true,
      position: 0,
    };
  };

  const initial = getInitialState();
  const [videoUrl, setVideoUrl] = useState('');
  const [currentVideoId, setCurrentVideoId] = useState<string>(initial.id);
  const [currentTitle, setCurrentTitle] = useState<string>(initial.title);
  const [isPlaying, setIsPlaying] = useState<boolean>(initial.isPlaying);
  const [syncStatus, setSyncStatus] = useState<string | null>(null);
  const [inputError, setInputError] = useState<string | null>(null);
  const [currentPlaybackTime, setCurrentPlaybackTime] = useState<number>(0);

  const playerRef = useRef<any>(null);
  const isInternalUpdateRef = useRef<boolean>(false);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  // Helper to persist state to localStorage
  const saveStateLocally = useCallback(
    (id: string, title: string, playing: boolean, position?: number) => {
      try {
        localStorage.setItem(
          storageKey,
          JSON.stringify({ id, title, isPlaying: playing, position: position || 0, updatedAt: Date.now() }),
        );
      } catch {}
    },
    [storageKey],
  );

  // Helper to send postMessage or YT API commands to YouTube iframe
  const sendIframeCommand = useCallback((func: string, args: any[] = []) => {
    if (playerRef.current && typeof playerRef.current[func] === 'function') {
      try {
        playerRef.current[func](...args);
        return;
      } catch {}
    }
    if (iframeRef.current?.contentWindow) {
      try {
        iframeRef.current.contentWindow.postMessage(
          JSON.stringify({ event: 'command', func, args }),
          '*',
        );
      } catch {}
    }
  }, []);

  // ─── Initialize YouTube Iframe Player API safely ────────────────────
  const initYoutubePlayer = useCallback((_videoId?: string, startPosition: number = 0, autoPlay: boolean = true) => {
    if (!window.YT || !window.YT.Player || !iframeRef.current) return;

    try {
      if (playerRef.current && typeof playerRef.current.destroy === 'function') {
        try { playerRef.current.destroy(); } catch {}
        playerRef.current = null;
      }

      playerRef.current = new window.YT.Player(iframeRef.current, {
        events: {
          onReady: (event: any) => {
            if (startPosition > 0) {
              try { event.target.seekTo(startPosition, true); } catch {}
            }
            if (autoPlay) {
              try { event.target.playVideo(); } catch {}
            } else {
              try { event.target.pauseVideo(); } catch {}
            }
          },
          onStateChange: (event: any) => {
            if (isInternalUpdateRef.current) return;
            if (event.data === window.YT.PlayerState.PLAYING) {
              setIsPlaying(true);
              const time = playerRef.current?.getCurrentTime?.() || 0;
              setCurrentPlaybackTime(time);
            } else if (event.data === window.YT.PlayerState.PAUSED) {
              setIsPlaying(false);
              const time = playerRef.current?.getCurrentTime?.() || 0;
              setCurrentPlaybackTime(time);
            }
          },
        },
      });
    } catch {}
  }, []);

  // Load YouTube script on mount
  useEffect(() => {
    if (!window.YT) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      const firstScriptTag = document.getElementsByTagName('script')[0];
      firstScriptTag.parentNode?.insertBefore(tag, firstScriptTag);

      window.onYouTubeIframeAPIReady = () => {
        initYoutubePlayer(currentVideoId, initial.position, isPlaying);
      };
    } else if (window.YT && window.YT.Player) {
      initYoutubePlayer(currentVideoId, initial.position, isPlaying);
    }

    return () => {
      if (playerRef.current && typeof playerRef.current.destroy === 'function') {
        try {
          playerRef.current.destroy();
        } catch {}
      }
    };
  }, []); // Run once on mount

  // Periodic timeline position tracker
  useEffect(() => {
    const timer = setInterval(() => {
      if (playerRef.current && typeof playerRef.current.getCurrentTime === 'function') {
        try {
          const time = playerRef.current.getCurrentTime();
          if (typeof time === 'number' && !isNaN(time)) {
            setCurrentPlaybackTime(time);
          }
        } catch {}
      }
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  // Fetch persisted active media from Backend on mount / refresh
  useEffect(() => {
    if (!roomId) return;

    api
      .get<{ data: { mediaId: string; title?: string; status: 'playing' | 'paused'; position?: number } }>(
        `/rooms/${roomId}/media`,
      )
      .then((res) => {
        const data = res.data?.data;
        if (data && data.mediaId) {
          const isSameVideo = data.mediaId === currentVideoId;
          const playing = data.status === 'playing';
          const pos = data.position || 0;

          setCurrentVideoId(data.mediaId);
          if (data.title) setCurrentTitle(data.title);
          setIsPlaying(playing);
          saveStateLocally(data.mediaId, data.title || 'YouTube Video', playing, pos);

          if (!isSameVideo) {
            initYoutubePlayer(data.mediaId, pos, playing);
          } else if (playerRef.current && typeof playerRef.current.seekTo === 'function') {
            if (pos > 0) playerRef.current.seekTo(pos, true);
            if (playing) playerRef.current.playVideo();
            else playerRef.current.pauseVideo();
          }
        }
      })
      .catch(() => {});

    const socket = getSocket() || initSocket();
    if (socket.connected) {
      socket.emit('watch:get_state', { roomId });
    }
  }, [roomId]);

  // ─── Socket Event Listeners ──────────────────────────────────────────
  useEffect(() => {
    const socket = getSocket() || initSocket();

    const onInitState = (data: {
      videoId: string;
      title?: string;
      status?: 'playing' | 'paused';
      position?: number;
    }) => {
      if (data.videoId) {
        const playing = data.status !== 'paused';
        const pos = data.position || 0;
        const isSame = data.videoId === currentVideoId;

        setCurrentVideoId(data.videoId);
        if (data.title) setCurrentTitle(data.title);
        setIsPlaying(playing);
        saveStateLocally(data.videoId, data.title || 'YouTube Video', playing, pos);

        if (!isSame) {
          initYoutubePlayer(data.videoId, pos, playing);
        } else if (playerRef.current && typeof playerRef.current.seekTo === 'function') {
          if (pos > 0) playerRef.current.seekTo(pos, true);
          if (playing) playerRef.current.playVideo();
          else playerRef.current.pauseVideo();
        }
      }
    };

    const onMediaChanged = (data: {
      videoId: string;
      title?: string;
      changedBy: string;
      position?: number;
      status?: 'playing' | 'paused';
    }) => {
      if (data.videoId) {
        const title = data.title || 'YouTube Video';
        const pos = data.position || 0;
        setCurrentVideoId(data.videoId);
        setCurrentTitle(title);
        setIsPlaying(true);
        saveStateLocally(data.videoId, title, true, pos);
        setSyncStatus(`${data.changedBy || partnerName} switched the video ✨`);
        setTimeout(() => setSyncStatus(null), 4000);

        initYoutubePlayer(data.videoId, pos, true);
      }
    };

    // Real-Time Timeline & Play/Pause Sync from Partner
    const onStateSynced = (data: { status: 'playing' | 'paused'; position: number; byUsername: string }) => {
      isInternalUpdateRef.current = true;
      const playing = data.status === 'playing';
      setIsPlaying(playing);

      sendIframeCommand('seekTo', [data.position, true]);
      sendIframeCommand(playing ? 'playVideo' : 'pauseVideo');

      setCurrentPlaybackTime(data.position);
      saveStateLocally(currentVideoId, currentTitle, playing, data.position);
      setSyncStatus(
        `${data.byUsername || partnerName} synced timeline to ${formatTime(data.position)} ⏱️`,
      );
      setTimeout(() => {
        isInternalUpdateRef.current = false;
        setSyncStatus(null);
      }, 3500);
    };

    socket.on('watch:init_state', onInitState);
    socket.on('watch:media_changed', onMediaChanged);
    socket.on('watch:state_synced', onStateSynced);

    return () => {
      socket.off('watch:init_state', onInitState);
      socket.off('watch:media_changed', onMediaChanged);
      socket.off('watch:state_synced', onStateSynced);
    };
  }, [currentVideoId, currentTitle, partnerName, initYoutubePlayer, saveStateLocally]);

  // ─── Actions: Load / Switch Video ────────────────────────────────────
  const handleLoadVideo = (e?: React.FormEvent, customId?: string, customTitle?: string) => {
    if (e) e.preventDefault();
    setInputError(null);

    const target = customId || videoUrl;
    if (!target.trim()) {
      setInputError('Please paste a YouTube URL or Video ID');
      return;
    }

    const id = customId || extractYoutubeId(target);
    if (!id) {
      setInputError(
        'Invalid YouTube URL. Please paste a valid link (e.g. https://youtu.be/... or https://youtube.com/watch?v=...)',
      );
      return;
    }

    const title = customTitle || 'YouTube Video';
    setCurrentVideoId(id);
    setCurrentTitle(title);
    setIsPlaying(true);
    setVideoUrl('');
    saveStateLocally(id, title, true, 0);
    setSyncStatus('Playing video for both of you ❤');
    setTimeout(() => setSyncStatus(null), 3000);

    sendIframeCommand('loadVideoById', [id, 0]);

    const socket = getSocket() || initSocket();
    if (socket) {
      socket.emit('watch:change_media', {
        roomId,
        videoId: id,
        title,
      });
    }

    api.post(`/rooms/${roomId}/media`, {
      mediaId: id,
      title,
      status: 'playing',
      position: 0,
    }).catch(() => {});
  };

  // ─── Actions: Play / Pause Sync ──────────────────────────────────────
  const handleTogglePlay = () => {
    const nextState = !isPlaying;
    setIsPlaying(nextState);

    let currentTime = currentPlaybackTime;
    if (playerRef.current && typeof playerRef.current.getCurrentTime === 'function') {
      try {
        currentTime = playerRef.current.getCurrentTime() || 0;
      } catch {}
    }

    sendIframeCommand(nextState ? 'playVideo' : 'pauseVideo');

    saveStateLocally(currentVideoId, currentTitle, nextState, currentTime);
    setSyncStatus(nextState ? `Resumed for both at ${formatTime(currentTime)} ❤` : `Paused for both at ${formatTime(currentTime)} ⏸️`);
    setTimeout(() => setSyncStatus(null), 3000);

    const socket = getSocket() || initSocket();
    if (socket) {
      socket.emit('watch:sync_state', {
        roomId,
        status: nextState ? 'playing' : 'paused',
        position: currentTime,
      });
    }

    api.post(`/rooms/${roomId}/media`, {
      mediaId: currentVideoId,
      title: currentTitle,
      status: nextState ? 'playing' : 'paused',
      position: currentTime,
    }).catch(() => {});
  };

  // ─── Actions: Real-Time Timeline Resync ──────────────────────────────
  const handleResyncTimeline = () => {
    let exactTime = currentPlaybackTime;
    if (playerRef.current && typeof playerRef.current.getCurrentTime === 'function') {
      try {
        exactTime = playerRef.current.getCurrentTime() || 0;
      } catch {}
    }

    sendIframeCommand('seekTo', [exactTime, true]);

    setSyncStatus(`Syncing partner's timeline to your position (${formatTime(exactTime)}) ⏱️`);
    setTimeout(() => setSyncStatus(null), 3500);

    const socket = getSocket() || initSocket();
    if (socket) {
      socket.emit('watch:sync_state', {
        roomId,
        status: isPlaying ? 'playing' : 'paused',
        position: exactTime,
      });
    }

    api.post(`/rooms/${roomId}/media`, {
      mediaId: currentVideoId,
      title: currentTitle,
      status: isPlaying ? 'playing' : 'paused',
      position: exactTime,
    }).catch(() => {});
  };

  return (
    <div
      className="flex flex-col h-full w-full max-w-5xl mx-auto rounded-3xl bg-[#120B18]/95 border border-white/5 shadow-2xl backdrop-blur-xl overflow-y-auto relative p-3 sm:p-4 lg:p-6 space-y-4"
      style={{ paddingBottom: 'max(16px, env(safe-area-inset-bottom))' }}
    >
      {/* ─── Watch Header ────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-white/5">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-rose-500/20 to-purple-500/20 border border-rose-500/30 flex items-center justify-center text-rose-400">
            <Tv className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-semibold text-white tracking-wide">
                Synchronized Watch Party
              </h3>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-300 border border-rose-500/20 flex items-center gap-1">
                <Clock className="w-2.5 h-2.5 text-rose-400" />
                <span>{formatTime(currentPlaybackTime)}</span>
              </span>
              <div className="flex items-center bg-[#191024] p-0.5 rounded-xl border border-white/10 ml-1">
                <button
                  type="button"
                  onClick={() => setWatchMode('youtube')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all flex items-center gap-1 ${
                    watchMode === 'youtube'
                      ? 'bg-rose-500 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Tv className="w-3 h-3" />
                  <span>YouTube</span>
                </button>
                <button
                  type="button"
                  onClick={() => setWatchMode('local')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all flex items-center gap-1 ${
                    watchMode === 'local'
                      ? 'bg-rose-500 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Radio className="w-3 h-3" />
                  <span>Local Video (Live)</span>
                </button>
              </div>
            </div>
            <p className="text-[11px] text-slate-400 truncate max-w-[280px] sm:max-w-md">
              {syncStatus ? (
                <span className="text-rose-300 font-medium animate-pulse">{syncStatus}</span>
              ) : (
                `Watching together with ${partnerName} • ${currentTitle}`
              )}
            </p>
          </div>
        </div>

        {/* Video URL Input Form */}
        <div className="flex flex-col w-full sm:w-auto">
          <form onSubmit={(e) => handleLoadVideo(e)} className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-80">
              <input
                type="text"
                value={videoUrl}
                onChange={(e) => {
                  setVideoUrl(e.target.value);
                  setInputError(null);
                }}
                placeholder="Paste any YouTube link or Video ID..."
                className="w-full bg-[#1C1224] border border-white/10 focus:border-rose-500/50 rounded-xl px-3.5 py-2 pl-9 pr-8 text-xs text-white placeholder-slate-500 focus:outline-none transition-all shadow-inner"
              />
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
              {videoUrl && (
                <button
                  type="button"
                  onClick={() => setVideoUrl('')}
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-white p-0.5"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={!videoUrl.trim()}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-rose-500 to-pink-500 hover:from-rose-400 text-white text-xs font-semibold disabled:opacity-40 transition-all shadow-md shadow-rose-500/20 active:scale-95 flex items-center gap-1.5 flex-shrink-0"
            >
              <Play className="w-3.5 h-3.5 fill-white" />
              <span>Play</span>
            </button>
          </form>
          {inputError && (
            <p className="text-[11px] text-rose-400 mt-1.5 flex items-center gap-1 animate-in fade-in slide-in-from-top-1">
              <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
              <span>{inputError}</span>
            </p>
          )}
        </div>
      </div>

      {watchMode === 'local' ? (
        <LocalVideoLive roomId={roomId} partnerName={partnerName} />
      ) : (
        <>
      {/* ─── Synchronized Video Viewport ─────────────────────────────── */}
      <div className="relative w-full aspect-video min-h-[200px] xs:min-h-[250px] sm:min-h-[380px] md:min-h-[440px] rounded-2xl overflow-hidden bg-black/95 border border-white/10 shadow-2xl flex items-center justify-center">
        <iframe
          ref={iframeRef}
          key={currentVideoId}
          src={`https://www.youtube.com/embed/${currentVideoId}?enablejsapi=1&autoplay=1&playsinline=1&rel=0&modestbranding=1`}
          title="TogetherSpace YouTube Player"
          className="w-full h-full absolute inset-0 border-0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
          allowFullScreen
        />
      </div>

      {/* ─── Playback & Sync Control Bar ────────────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 bg-[#191024] p-2.5 sm:p-3 rounded-2xl border border-white/5">
        <div className="flex items-center flex-wrap gap-2">
          {/* Play / Pause Toggle Button */}
          <button
            onClick={handleTogglePlay}
            className={`px-3 sm:px-3.5 py-2 rounded-xl text-white shadow-md transition-all transform active:scale-95 flex items-center gap-1.5 sm:gap-2 text-xs font-semibold ${
              isPlaying
                ? 'bg-gradient-to-tr from-amber-600 to-rose-600 shadow-amber-500/20'
                : 'bg-gradient-to-tr from-rose-500 to-pink-500 hover:from-rose-400 shadow-rose-500/30'
            }`}
            title={isPlaying ? 'Pause for both' : 'Play for both'}
          >
            {isPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5 fill-white" />
                <span>Pause<span className="hidden xs:inline"> for Both</span></span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-white" />
                <span>Resume<span className="hidden xs:inline"> for Both</span></span>
              </>
            )}
          </button>

          {/* Real-Time Timeline Resync Button */}
          <button
            onClick={handleResyncTimeline}
            className="px-3 sm:px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-rose-300 border border-rose-500/20 hover:border-rose-500/40 transition-all flex items-center gap-1.5 text-xs font-medium active:scale-95 shadow-sm"
            title="Sync partner's timeline to match your exact current second"
          >
            <RotateCcw className="w-3.5 h-3.5 text-rose-400 animate-spin-hover" />
            <span><span className="hidden xs:inline">Sync </span>Timeline</span>
          </button>

          {/* External Link */}
          <a
            href={`https://www.youtube.com/watch?v=${currentVideoId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white border border-white/5 transition-all flex items-center gap-1 text-xs"
            title="Open on YouTube in a new tab"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Open in YouTube</span>
          </a>
        </div>

        {/* Sync Info Pill */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs text-rose-300/90 bg-rose-500/10 px-2.5 sm:px-3 py-1.5 rounded-xl border border-rose-500/20 font-medium">
            <Users className="w-3.5 h-3.5 text-rose-400" />
            <span>Synced <span className="hidden sm:inline">with {partnerName}</span> ({formatTime(currentPlaybackTime)})</span>
          </div>
        </div>
      </div>

      {/* ─── Curated Romantic & Relaxing Video Presets ──────────────── */}
      <div>
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300 mb-2.5">
          <Film className="w-3.5 h-3.5 text-rose-400" />
          <span>Quick Vibes for You & {partnerName}</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {PRESET_VIDEOS.map((preset) => {
            const Icon = preset.icon;
            const isCurrent = currentVideoId === preset.id;
            return (
              <button
                key={preset.id}
                onClick={() => handleLoadVideo(undefined, preset.id, preset.title)}
                className={`p-3 rounded-2xl border text-left text-xs transition-all transform hover:scale-[1.01] flex items-center justify-between group ${
                  isCurrent
                    ? 'bg-rose-500/15 border-rose-500/40 text-white shadow-sm'
                    : 'bg-[#191024] border-white/5 hover:border-rose-500/30 text-slate-300 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2.5 truncate pr-2">
                  <div
                    className={`w-7 h-7 rounded-xl flex items-center justify-center flex-shrink-0 ${
                      isCurrent
                        ? 'bg-rose-500 text-white'
                        : 'bg-white/5 text-slate-400 group-hover:text-rose-400 group-hover:bg-rose-500/10'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  <div className="truncate">
                    <p className="truncate font-medium leading-tight">{preset.title}</p>
                    <span className="text-[10px] text-slate-500 group-hover:text-rose-300/80 font-mono">
                      {preset.tag}
                    </span>
                  </div>
                </div>
                <Play
                  className={`w-3.5 h-3.5 flex-shrink-0 transition-opacity ${
                    isCurrent
                      ? 'fill-rose-400 text-rose-400 opacity-100'
                      : 'opacity-0 group-hover:opacity-100 text-slate-400 group-hover:text-rose-400'
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>
        </>
      )}
    </div>
  );
};
