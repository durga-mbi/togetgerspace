import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Upload,
  Radio,
  Square,
  Film,
  Volume2,
  VolumeX,
  Maximize2,
  AlertCircle,
  Users,
  RotateCcw,
  RotateCw,
  PictureInPicture2,
  FolderOpen,
} from 'lucide-react';
import { getSocket, initSocket } from '../../services/socket';

interface LocalVideoLiveProps {
  roomId: string;
  partnerName: string;
}

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

type VideoQuality = 'auto' | '1080p' | '720p' | '480p';

const QUALITY_PRESETS: Record<
  VideoQuality,
  { label: string; maxBitrate: number; maxHeight: number; maxFramerate: number }
> = {
  auto: { label: 'Auto (Smooth)', maxBitrate: 1_800_000, maxHeight: 720, maxFramerate: 30 },
  '1080p': { label: '1080p HD', maxBitrate: 4_000_000, maxHeight: 1080, maxFramerate: 30 },
  '720p': { label: '720p', maxBitrate: 1_800_000, maxHeight: 720, maxFramerate: 30 },
  '480p': { label: '480p', maxBitrate: 850_000, maxHeight: 480, maxFramerate: 24 },
};

const formatFileSize = (bytes: number): string => {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
};

const enhanceOpusSdp = (sdp?: string): string | undefined => {
  if (!sdp) return sdp;
  const opusMatch = sdp.match(/a=rtpmap:(\d+) opus\/48000\/2/i);
  if (!opusMatch) return sdp;
  const pt = opusMatch[1];
  const desiredParams: Record<string, string> = {
    minptime: '10',
    useinbandfec: '1',
    stereo: '1',
    'sprop-stereo': '1',
    maxaveragebitrate: '256000',
    usedtx: '0',
  };

  const fmtpRegex = new RegExp(`a=fmtp:${pt} ([^\\r\\n]+)`, 'i');
  const existingMatch = sdp.match(fmtpRegex);
  if (existingMatch) {
    const merged = new Map<string, string>();
    existingMatch[1].split(';').forEach((part) => {
      const trimmed = part.trim();
      if (!trimmed) return;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx > 0) {
        merged.set(trimmed.slice(0, eqIdx), trimmed.slice(eqIdx + 1));
      } else {
        merged.set(trimmed, '');
      }
    });
    Object.entries(desiredParams).forEach(([k, v]) => merged.set(k, v));
    const paramStr = Array.from(merged.entries())
      .map(([k, v]) => (v ? `${k}=${v}` : k))
      .join(';');
    return sdp.replace(fmtpRegex, `a=fmtp:${pt} ${paramStr}`);
  }

  const paramStr = Object.entries(desiredParams)
    .map(([k, v]) => `${k}=${v}`)
    .join(';');
  return sdp.replace(
    `a=rtpmap:${pt} opus/48000/2`,
    `a=rtpmap:${pt} opus/48000/2\r\na=fmtp:${pt} ${paramStr}`,
  );
};

export const LocalVideoLive: React.FC<LocalVideoLiveProps> = ({ roomId, partnerName }) => {
  const [role, setRole] = useState<'idle' | 'host' | 'viewer'>('idle');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [remoteInfo, setRemoteInfo] = useState<{
    fileName: string;
    fileSize: number;
    hostUsername: string;
  } | null>(null);
  const [connectionState, setConnectionState] = useState<string>('disconnected');
  const [error, setError] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [viewerVolume, setViewerVolume] = useState(1.0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [videoQuality, setVideoQuality] = useState<VideoQuality>('auto');
  const [isDragging, setIsDragging] = useState(false);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const peerRef = useRef<RTCPeerConnection | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const hostAudioCtxRef = useRef<AudioContext | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const hostCapturedRef = useRef<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const roleRef = useRef<'idle' | 'host' | 'viewer'>('idle');
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);

  const setupWebAudioBoost = useCallback(
    async (stream: MediaStream, videoEl: HTMLVideoElement) => {
      if (stream.getAudioTracks().length === 0) return;
      const AudioCtx =
        window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) {
        setError('Web Audio API is not supported in this browser.');
        return;
      }

      try {
        if (!audioCtxRef.current) {
          audioCtxRef.current = new AudioCtx();
        }
        const ctx = audioCtxRef.current;

        if (ctx.state === 'suspended') {
          await ctx.resume();
        }

        if (!gainNodeRef.current) {
          // Gentle speech presence boost + compressor prevents clipping and keeps dialogue clear over music
          const speechPresence = ctx.createBiquadFilter();
          speechPresence.type = 'peaking';
          speechPresence.frequency.value = 2800;
          speechPresence.Q.value = 0.8;
          speechPresence.gain.value = 3.5;

          const compressor = ctx.createDynamicsCompressor();
          compressor.threshold.value = -14;
          compressor.knee.value = 12;
          compressor.ratio.value = 4;
          compressor.attack.value = 0.005;
          compressor.release.value = 0.15;

          const gain = ctx.createGain();
          gain.gain.value = viewerVolume;

          speechPresence.connect(compressor);
          compressor.connect(gain);
          gain.connect(ctx.destination);

          gainNodeRef.current = gain;
          // Store the entry node on gainNodeRef wrapper via closure below
          (gain as any).__entryNode = speechPresence;
        }

        if (sourceNodeRef.current) {
          sourceNodeRef.current.disconnect();
        }

        const source = ctx.createMediaStreamSource(stream);
        const entryNode = (gainNodeRef.current as any).__entryNode || gainNodeRef.current;
        source.connect(entryNode);
        sourceNodeRef.current = source;

        videoEl.muted = true;
        setIsMuted(false);
      } catch (err: any) {
        setError(err?.message || 'Failed to initialize audio output.');
      }
    },
    [viewerVolume],
  );

  const attachAndPlayRemote = useCallback(async () => {
    const videoEl = remoteVideoRef.current;
    const stream = remoteStreamRef.current;
    if (!videoEl || !stream) return;

    if (videoEl.srcObject !== stream) {
      videoEl.srcObject = stream;
    }
    videoEl.volume = 1.0;

    try {
      await videoEl.play();
      await setupWebAudioBoost(stream, videoEl);
    } catch (err: any) {
      setError(err?.message || 'Playback blocked by browser. Click Unmute to start audio.');
    }
  }, [setupWebAudioBoost]);

  useEffect(() => {
    roleRef.current = role;
  }, [role]);

  const cleanupPeer = useCallback(() => {
    if (peerRef.current) {
      peerRef.current.onicecandidate = null;
      peerRef.current.ontrack = null;
      peerRef.current.onconnectionstatechange = null;
      peerRef.current.close();
      peerRef.current = null;
    }
    pendingCandidatesRef.current = [];
    remoteStreamRef.current = null;
    setConnectionState('disconnected');
  }, []);

  const stopHosting = useCallback(() => {
    const socket = getSocket() || initSocket();
    if (socket && roleRef.current === 'host') {
      socket.emit('local_video:stop', { roomId });
    }
    cleanupPeer();
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (hostAudioCtxRef.current) {
      hostAudioCtxRef.current.close().catch(() => {});
      hostAudioCtxRef.current = null;
    }
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
      setObjectUrl(null);
    }
    setSelectedFile(null);
    setRole('idle');
    setError(null);
  }, [cleanupPeer, objectUrl, roomId]);

  const applyVideoQuality = useCallback(
    async (pc: RTCPeerConnection, quality: VideoQuality) => {
      const videoSender = pc
        .getSenders()
        .find((s) => s.track?.kind === 'video');
      if (!videoSender) return;

      const preset = QUALITY_PRESETS[quality];
      const srcHeight = localVideoRef.current?.videoHeight || 0;
      const scaleDownBy =
        srcHeight > preset.maxHeight
          ? Math.max(1, Number((srcHeight / preset.maxHeight).toFixed(2)))
          : 1;

      const params = videoSender.getParameters();
      if (!params.encodings || params.encodings.length === 0) {
        params.encodings = [{}];
      }
      params.encodings[0].maxBitrate = preset.maxBitrate;
      params.encodings[0].scaleResolutionDownBy = scaleDownBy;
      params.encodings[0].maxFramerate = preset.maxFramerate;
      (params as any).degradationPreference = 'maintain-framerate';
      await videoSender.setParameters(params).catch(() => {
        // Fallback if browser rejects extended parameters (e.g. maxFramerate)
        const basicParams = videoSender.getParameters();
        if (!basicParams.encodings || basicParams.encodings.length === 0) {
          basicParams.encodings = [{}];
        }
        basicParams.encodings[0].maxBitrate = preset.maxBitrate;
        basicParams.encodings[0].scaleResolutionDownBy = scaleDownBy;
        return videoSender.setParameters(basicParams);
      });
    },
    [],
  );

  const createPeerAndSendOffer = useCallback(
    async (stream: MediaStream) => {
      const socket = getSocket() || initSocket();
      if (!socket) return;

      cleanupPeer();
      const pc = new RTCPeerConnection(ICE_SERVERS);
      peerRef.current = pc;

      stream.getTracks().forEach((track) => {
        pc.addTrack(track, stream);
      });
      await applyVideoQuality(pc, videoQuality).catch(() => {});

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          socket.emit('local_video:ice_candidate', {
            roomId,
            candidate: event.candidate.toJSON(),
          });
        }
      };

      pc.onconnectionstatechange = () => {
        setConnectionState(pc.connectionState);
      };

      const offer = await pc.createOffer();
      const enhancedOffer: RTCSessionDescriptionInit = {
        type: offer.type,
        sdp: enhanceOpusSdp(offer.sdp),
      };
      await pc.setLocalDescription(enhancedOffer);
      socket.emit('local_video:offer', { roomId, offer: enhancedOffer });
    },
    [cleanupPeer, roomId],
  );

  const startHostingWithFile = useCallback(
    (file: File) => {
      if (!file.type.startsWith('video/')) {
        setError('Please select a valid video file (MP4, WebM, MOV, MKV, etc.).');
        return;
      }
      setError(null);
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
      const url = URL.createObjectURL(file);
      hostCapturedRef.current = false;
      setSelectedFile(file);
      setObjectUrl(url);
      setRole('host');

      const socket = getSocket() || initSocket();
      if (socket) {
        socket.emit('local_video:start', {
          roomId,
          fileName: file.name,
          fileSize: file.size,
        });
      }
    },
    [objectUrl, roomId],
  );

  // When host video can play, capture video track + proper ITU speaker-downmixed stereo audio and send WebRTC offer
  const handleLocalVideoLoaded = useCallback(async () => {
    const videoEl = localVideoRef.current;
    if (!videoEl || roleRef.current !== 'host' || hostCapturedRef.current) return;
    hostCapturedRef.current = true;

    try {
      await videoEl.play().catch(() => {
        // Autoplay might be blocked until user clicks play; captureStream still works
      });

      const captureFn =
        (videoEl as any).captureStream || (videoEl as any).mozCaptureStream;
      if (!captureFn) {
        setError(
          'Your browser does not support video.captureStream(). Please use Chrome, Edge, or Firefox.',
        );
        return;
      }

      const rawStream: MediaStream = captureFn.call(videoEl);
      const outStream = new MediaStream();

      rawStream.getVideoTracks().forEach((vt) => {
        if ('contentHint' in vt) {
          (vt as any).contentHint = 'motion';
        }
        outStream.addTrack(vt);
      });

      // Route audio through Web Audio with explicit 2-channel speakers downmix so 5.1 center-channel dialogue is preserved
      const AudioCtx =
        window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        if (hostAudioCtxRef.current) {
          await hostAudioCtxRef.current.close().catch(() => {});
        }
        const hostCtx = new AudioCtx();
        hostAudioCtxRef.current = hostCtx;
        if (hostCtx.state === 'suspended') {
          await hostCtx.resume();
        }

        const mediaSource = hostCtx.createMediaElementSource(videoEl);
        mediaSource.channelCount = 2;
        mediaSource.channelCountMode = 'explicit';
        mediaSource.channelInterpretation = 'speakers';

        // Host local playback
        mediaSource.connect(hostCtx.destination);

        // Clean full-scale stereo destination for WebRTC
        const streamDest = hostCtx.createMediaStreamDestination();
        streamDest.channelCount = 2;
        streamDest.channelCountMode = 'explicit';
        streamDest.channelInterpretation = 'speakers';
        mediaSource.connect(streamDest);

        streamDest.stream.getAudioTracks().forEach((at) => {
          if ('contentHint' in at) {
            (at as any).contentHint = 'music';
          }
          outStream.addTrack(at);
        });
      } else {
        rawStream.getAudioTracks().forEach((at) => {
          if ('contentHint' in at) {
            (at as any).contentHint = 'music';
          }
          outStream.addTrack(at);
        });
      }

      streamRef.current = outStream;
      await createPeerAndSendOffer(outStream);
    } catch (err: any) {
      hostCapturedRef.current = false;
      setError(err?.message || 'Failed to start local video stream.');
    }
  }, [createPeerAndSendOffer]);

  // Socket.IO signaling listeners
  useEffect(() => {
    const socket = getSocket() || initSocket();
    if (!socket) return;

    const handleStarted = (data: {
      roomId: string;
      fileName: string;
      fileSize: number;
      hostUsername: string;
    }) => {
      if (data.roomId !== roomId) return;
      if (roleRef.current === 'host') return;
      setRemoteInfo({
        fileName: data.fileName,
        fileSize: data.fileSize,
        hostUsername: data.hostUsername,
      });
      setRole('viewer');
      setError(null);
    };

    const handleStopped = (data: { roomId: string }) => {
      if (data.roomId !== roomId) return;
      if (roleRef.current === 'viewer') {
        cleanupPeer();
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = null;
        }
        setRemoteInfo(null);
        setRole('idle');
      }
    };

    const handleOffer = async (data: {
      offer: RTCSessionDescriptionInit;
      fromUsername: string;
    }) => {
      if (roleRef.current === 'host') return;
      try {
        cleanupPeer();
        setRole('viewer');
        const pc = new RTCPeerConnection(ICE_SERVERS);
        peerRef.current = pc;

        pc.ontrack = (event) => {
          if (event.receiver) {
            try {
              (event.receiver as any).playoutDelayHint = 0.05;
              (event.receiver as any).jitterBufferTarget = 50;
            } catch {}
          }
          if (event.streams[0]) {
            remoteStreamRef.current = event.streams[0];
          } else {
            if (!remoteStreamRef.current) {
              remoteStreamRef.current = new MediaStream();
            }
            if (event.track) {
              remoteStreamRef.current.addTrack(event.track);
            }
          }
          attachAndPlayRemote();
        };

        pc.onicecandidate = (event) => {
          if (event.candidate) {
            socket.emit('local_video:ice_candidate', {
              roomId,
              candidate: event.candidate.toJSON(),
            });
          }
        };

        pc.onconnectionstatechange = () => {
          setConnectionState(pc.connectionState);
        };

        await pc.setRemoteDescription(new RTCSessionDescription(data.offer));
        for (const candidate of pendingCandidatesRef.current) {
          await pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
        }
        pendingCandidatesRef.current = [];

        const answer = await pc.createAnswer();
        const enhancedAnswer: RTCSessionDescriptionInit = {
          type: answer.type,
          sdp: enhanceOpusSdp(answer.sdp),
        };
        await pc.setLocalDescription(enhancedAnswer);
        socket.emit('local_video:answer', { roomId, answer: enhancedAnswer });
      } catch (err: any) {
        setError(err?.message || 'Failed to connect to live video stream.');
      }
    };

    const handleAnswer = async (data: { answer: RTCSessionDescriptionInit }) => {
      if (roleRef.current !== 'host' || !peerRef.current) return;
      try {
        await peerRef.current.setRemoteDescription(
          new RTCSessionDescription(data.answer),
        );
        for (const candidate of pendingCandidatesRef.current) {
          await peerRef.current
            .addIceCandidate(new RTCIceCandidate(candidate))
            .catch(() => {});
        }
        pendingCandidatesRef.current = [];
      } catch (err: any) {
        setError(err?.message || 'Failed to complete WebRTC handshake.');
      }
    };

    const handleIceCandidate = async (data: { candidate: RTCIceCandidateInit }) => {
      if (!data.candidate) return;
      const pc = peerRef.current;
      if (pc && pc.remoteDescription) {
        await pc.addIceCandidate(new RTCIceCandidate(data.candidate)).catch(() => {});
      } else {
        pendingCandidatesRef.current.push(data.candidate);
      }
    };

    const handleOfferRequested = async () => {
      if (roleRef.current === 'host' && streamRef.current) {
        await createPeerAndSendOffer(streamRef.current);
      }
    };

    const handleQualityChanged = async (data: { quality: VideoQuality }) => {
      if (!data?.quality || !QUALITY_PRESETS[data.quality]) return;
      setVideoQuality(data.quality);
      if (roleRef.current === 'host' && peerRef.current) {
        try {
          await applyVideoQuality(peerRef.current, data.quality);
        } catch (err: any) {
          setError(err?.message || 'Failed to update video quality.');
        }
      }
    };

    socket.on('local_video:started', handleStarted);
    socket.on('local_video:stopped', handleStopped);
    socket.on('local_video:offer', handleOffer);
    socket.on('local_video:answer', handleAnswer);
    socket.on('local_video:ice_candidate', handleIceCandidate);
    socket.on('local_video:offer_requested', handleOfferRequested);
    socket.on('local_video:quality_changed', handleQualityChanged);

    // Ask if a stream is already active in the room
    socket.emit('local_video:request_offer', { roomId });

    return () => {
      socket.off('local_video:started', handleStarted);
      socket.off('local_video:stopped', handleStopped);
      socket.off('local_video:offer', handleOffer);
      socket.off('local_video:answer', handleAnswer);
      socket.off('local_video:ice_candidate', handleIceCandidate);
      socket.off('local_video:offer_requested', handleOfferRequested);
      socket.off('local_video:quality_changed', handleQualityChanged);
    };
  }, [applyVideoQuality, cleanupPeer, createPeerAndSendOffer, roomId]);

  // Attach remote stream once viewer <video> mounts
  useEffect(() => {
    if (role === 'viewer') {
      attachAndPlayRemote();
    }
  }, [role, attachAndPlayRemote]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (roleRef.current === 'host') {
        const socket = getSocket();
        socket?.emit('local_video:stop', { roomId });
      }
      cleanupPeer();
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (hostAudioCtxRef.current) {
        hostAudioCtxRef.current.close().catch(() => {});
      }
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, [cleanupPeer, roomId]);

  const handleToggleMute = async () => {
    const videoEl = remoteVideoRef.current;
    if (!videoEl) return;

    try {
      setError(null);
      if (audioCtxRef.current?.state === 'suspended') {
        await audioCtxRef.current.resume();
      }

      if (remoteStreamRef.current && !sourceNodeRef.current) {
        await setupWebAudioBoost(remoteStreamRef.current, videoEl);
      }

      const nextMuted = !isMuted;
      setIsMuted(nextMuted);

      if (gainNodeRef.current) {
        gainNodeRef.current.gain.value = nextMuted ? 0 : viewerVolume;
      }
      if (!nextMuted && videoEl.paused) {
        await videoEl.play();
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to toggle audio.');
    }
  };

  const handleVolumeChange = async (val: number) => {
    setViewerVolume(val);
    setIsMuted(val === 0);
    try {
      setError(null);
      if (audioCtxRef.current?.state === 'suspended') {
        await audioCtxRef.current.resume();
      }
      if (gainNodeRef.current) {
        gainNodeRef.current.gain.value = val;
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to adjust volume.');
    }
  };

  const handleFullscreen = async () => {
    const el = role === 'host' ? localVideoRef.current : remoteVideoRef.current;
    if (!el?.requestFullscreen) return;
    try {
      await el.requestFullscreen();
    } catch (err: any) {
      setError(err?.message || 'Failed to enter fullscreen mode.');
    }
  };

  const handlePictureInPicture = async () => {
    const el = role === 'host' ? localVideoRef.current : remoteVideoRef.current;
    if (!el || !document.pictureInPictureEnabled) {
      setError('Picture-in-Picture is not supported in this browser.');
      return;
    }
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else {
        await el.requestPictureInPicture();
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to toggle Picture-in-Picture.');
    }
  };

  const handleSkip = (seconds: number) => {
    const el = localVideoRef.current;
    if (!el) return;
    const next = Math.max(0, Math.min(el.duration || 0, el.currentTime + seconds));
    el.currentTime = next;
  };

  const handlePlaybackRate = (rate: number) => {
    setPlaybackRate(rate);
    if (localVideoRef.current) {
      localVideoRef.current.playbackRate = rate;
    }
  };

  const handleQualityChange = async (quality: VideoQuality) => {
    setVideoQuality(quality);
    const socket = getSocket();
    socket?.emit('local_video:quality', { roomId, quality });
    if (roleRef.current !== 'host' || !peerRef.current) return;
    try {
      setError(null);
      await applyVideoQuality(peerRef.current, quality);
    } catch (err: any) {
      setError(err?.message || 'Failed to update video quality.');
    }
  };

  return (
    <div className="flex flex-col space-y-4 w-full min-w-0">
      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 p-3 rounded-md bg-red-50 border border-red-200 text-red-700 text-xs"
        >
          <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-600" />
          <span>{error}</span>
        </div>
      )}

      {role === 'idle' && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            const file = e.dataTransfer.files?.[0];
            if (file) startHostingWithFile(file);
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`w-full cursor-pointer rounded-[16px] border border-dashed p-5 sm:p-10 flex flex-col items-center justify-center text-center transition-colors ${
            isDragging
              ? 'border-blue-500 bg-blue-50'
              : 'border-gray-300 bg-gray-50 hover:border-gray-400 hover:bg-gray-100/70'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="video/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) startHostingWithFile(file);
            }}
          />
          <div className="w-11 h-11 rounded-lg bg-white border border-gray-200 flex items-center justify-center mb-3 shadow-xs">
            <Upload className="w-5 h-5 text-gray-700" />
          </div>
          <h4 className="text-sm font-semibold text-[#1B1A17] mb-1.5">
            Stream a Local Video File
          </h4>
          
          <span className="px-4 py-2 rounded-[14px] bg-[#1B1A17] hover:bg-[#32302D] text-white text-xs font-semibold transition-colors">
            Choose Video File
          </span>
        </div>
      )}

      {role === 'host' && objectUrl && (
        <>
          <div className="relative w-full aspect-video min-h-[200px] sm:min-h-[380px] rounded-2xl overflow-hidden bg-black border border-white/10 shadow-2xl">
            <video
              key={objectUrl}
              ref={localVideoRef}
              src={objectUrl}
              controls
              playsInline
              onCanPlay={handleLocalVideoLoaded}
              className="w-full h-full object-contain"
            />
            <div className="absolute top-3 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-gray-900 backdrop-blur-sm text-white text-[11px] font-semibold shadow">
              <Radio className="w-3 h-3 animate-pulse" />
              <span>LIVE</span>
            </div>
          </div>

          <div className="bg-white p-4 rounded-[16px] border border-[#E8E4DD] space-y-3">
            <div className="flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-[12px] bg-[#F5F0EB] border border-[#E8E4DD] flex items-center justify-center flex-shrink-0">
                  <Film className="w-4 h-4 text-[#1B1A17]" />
                </div>
                <div className="min-w-0">
                  <p className="text-[14px] font-semibold text-[#1B1A17] truncate">
                    {selectedFile?.name}
                  </p>
                  <p className="text-[12px] text-[#74706A]">
                    {selectedFile ? formatFileSize(selectedFile.size) : ''}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F5F0EB] text-[11px] font-medium text-[#1B1A17] flex-shrink-0">
                <span className="w-2 h-2 rounded-full bg-[#C8553D]" />
                {connectionState === 'connected'
                  ? `Streaming to ${partnerName}`
                  : `Waiting (${connectionState})`}
              </span>
            </div>

            <div className="border-t border-[#E8E4DD] pt-3 grid grid-cols-2 gap-2.5">
              <select
                value={videoQuality}
                onChange={(e) => handleQualityChange(e.target.value as VideoQuality)}
                className="w-full h-11 px-3 rounded-[12px] bg-white text-[#1B1A17] border border-[#E8E4DD] text-[13px] font-medium focus:outline-none focus:border-[#1B1A17]"
                title="Stream quality / bitrate"
              >
                {(Object.keys(QUALITY_PRESETS) as VideoQuality[]).map((q) => (
                  <option key={q} value={q}>
                    {QUALITY_PRESETS[q].label}
                  </option>
                ))}
              </select>
              <select
                value={playbackRate}
                onChange={(e) => handlePlaybackRate(parseFloat(e.target.value))}
                className="w-full h-11 px-3 rounded-[12px] bg-white text-[#1B1A17] border border-[#E8E4DD] text-[13px] font-medium focus:outline-none focus:border-[#1B1A17]"
                title="Playback speed"
              >
                {[0.5, 1, 1.25, 1.5, 2].map((r) => (
                  <option key={r} value={r}>
                    {r}x
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full h-11 rounded-[14px] bg-white hover:bg-[#F5F0EB] text-[#1B1A17] border border-[#E8E4DD] text-[13px] font-semibold flex items-center justify-center gap-1.5 transition-colors"
                title="Change video file"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                <span>Change</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="video/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) startHostingWithFile(file);
                }}
              />
              <button
                onClick={stopHosting}
                className="w-full h-11 rounded-[14px] bg-white hover:bg-[#FFEDE9] text-[#C8553D] border border-[#C8553D] text-[13px] font-semibold flex items-center justify-center gap-1.5 transition-colors"
              >
                <Square className="w-3 h-3 fill-[#C8553D]" />
                <span>Stop Live</span>
              </button>
            </div>

            <div className="flex items-center justify-between pt-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSkip(-10)}
                  className="px-2.5 py-1.5 rounded-[10px] bg-[#F5F0EB] hover:bg-[#F1ECE4] text-[#1B1A17] text-xs font-medium flex items-center gap-1 transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>-10s</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSkip(10)}
                  className="px-2.5 py-1.5 rounded-[10px] bg-[#F5F0EB] hover:bg-[#F1ECE4] text-[#1B1A17] text-xs font-medium flex items-center gap-1 transition-colors"
                >
                  <span>+10s</span>
                  <RotateCw className="w-3 h-3" />
                </button>
              </div>
              <button
                type="button"
                onClick={handlePictureInPicture}
                className="p-2 rounded-[10px] bg-[#F5F0EB] hover:bg-[#F1ECE4] text-[#1B1A17] transition-colors"
                title="Picture-in-Picture"
              >
                <PictureInPicture2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </>
      )}

      {role === 'viewer' && (
        <>
          <div className="relative w-full aspect-video min-h-[200px] sm:min-h-[380px] rounded-2xl overflow-hidden bg-black border border-white/10 shadow-2xl flex items-center justify-center">
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className="w-full h-full object-contain"
            />
            <div className="absolute top-3 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-gray-900 backdrop-blur-sm text-white text-[11px] font-semibold shadow">
              <Radio className="w-3 h-3 animate-pulse" />
              <span>LIVE FROM {remoteInfo?.hostUsername || partnerName}</span>
            </div>
            {isMuted && (
              <button
                type="button"
                onClick={handleToggleMute}
                className="absolute bottom-3 right-3 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/75 hover:bg-black/90 text-white text-xs font-semibold border border-white/20 shadow-lg backdrop-blur-sm transition-all"
              >
                <VolumeX className="w-3.5 h-3.5 text-gray-700" />
                <span>Tap to Unmute</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5 bg-[#191024] p-3 rounded-2xl border border-white/5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-gray-900 flex items-center justify-center flex-shrink-0">
                <Users className="w-4 h-4 text-gray-700" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-white truncate">
                  {remoteInfo?.fileName || 'Live Local Video'}
                </p>
                <p className="text-[11px] text-slate-400">
                  {connectionState === 'connected'
                    ? 'Connected (Live P2P)'
                    : `Connecting (${connectionState})...`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={videoQuality}
                onChange={(e) => handleQualityChange(e.target.value as VideoQuality)}
                className="px-2 py-1.5 rounded-md bg-white text-gray-700 border border-gray-300 text-xs font-medium focus:outline-none"
                title="Request stream quality / clarity"
              >
                {(Object.keys(QUALITY_PRESETS) as VideoQuality[]).map((q) => (
                  <option key={q} value={q}>
                    {QUALITY_PRESETS[q].label}
                  </option>
                ))}
              </select>
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/5 border border-white/5">
                <button
                  onClick={handleToggleMute}
                  className="text-slate-300 hover:text-white transition-colors"
                  title={isMuted ? 'Unmute' : 'Mute'}
                >
                  {isMuted ? (
                    <VolumeX className="w-4 h-4 text-gray-700" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={2}
                  step={0.1}
                  value={isMuted ? 0 : viewerVolume}
                  onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
                  className="w-16 sm:w-20 accent-gray-900 cursor-pointer"
                  title={`Volume: ${Math.round((isMuted ? 0 : viewerVolume) * 100)}%`}
                />
                <span className="text-[10px] font-mono text-slate-400 w-8 text-right">
                  {Math.round((isMuted ? 0 : viewerVolume) * 100)}%
                </span>
              </div>
              <button
                onClick={handleFullscreen}
                className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white border border-white/5 transition-all"
                title="Fullscreen"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
