import React, { useEffect, useRef, useState, useCallback } from 'react';
import { RefreshCw, Maximize2, Minimize2, X } from 'lucide-react';
import { getSocket, initSocket } from '../../services/socket';

interface CameraRecorderProps {
  roomId?: string;
  showPreview?: boolean;
  onClose?: () => void;
}

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export const CameraRecorder: React.FC<CameraRecorderProps> = ({
  roomId,
  showPreview = false,
  onClose,
}) => {
  const [camActive, setCamActive] = useState(false);
  const [remoteActive, setRemoteActive] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const peerRef = useRef<RTCPeerConnection | null>(null);
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const facingModeRef = useRef<'user' | 'environment'>('user');

  const cleanupPeer = useCallback(() => {
    if (peerRef.current) {
      peerRef.current.onicecandidate = null;
      peerRef.current.ontrack = null;
      peerRef.current.close();
      peerRef.current = null;
    }
    pendingCandidatesRef.current = [];
    remoteStreamRef.current = null;
    setRemoteActive(false);
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = null;
    }
  }, []);

  const createPeer = useCallback(
    (isInitiator: boolean) => {
      const socket = getSocket() || initSocket();
      if (!socket || !roomId) return null;

      cleanupPeer();
      const pc = new RTCPeerConnection(ICE_SERVERS);
      peerRef.current = pc;

      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => {
          pc.addTrack(t, streamRef.current!);
        });
      }

      pc.ontrack = (event) => {
        const stream = event.streams[0];
        if (!stream) return;
        remoteStreamRef.current = stream;
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = stream;
          remoteVideoRef.current.play().catch(() => {});
        }
        setRemoteActive(true);
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          socket.emit('cam:ice_candidate', {
            roomId,
            candidate: event.candidate.toJSON(),
          });
        }
      };

      if (isInitiator) {
        pc.createOffer()
          .then((offer) => pc.setLocalDescription(offer).then(() => offer))
          .then((offer) => {
            socket.emit('cam:offer', { roomId, offer });
          })
          .catch(() => {});
      }

      return pc;
    },
    [cleanupPeer, roomId],
  );

  useEffect(() => {
    if (!roomId) return;
    let cancelled = false;
    const socket = getSocket() || initSocket();

    const announceJoin = () => {
      if (socket && streamRef.current) {
        socket.emit('cam:join', { roomId });
      }
    };

    const startCam = async () => {
      if (!navigator.mediaDevices?.getUserMedia) return;
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 320 },
            height: { ideal: 240 },
            frameRate: { ideal: 15, max: 15 },
            facingMode: 'user',
          },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
          localVideoRef.current.play().catch(() => {});
        }
        setCamActive(true);
        setTimeout(announceJoin, 300);
      } catch {
        // Camera permission denied or unavailable
      }
    };

    const handlePeerJoined = () => {
      createPeer(true);
    };

    const handleOffer = async (data: { offer: RTCSessionDescriptionInit }) => {
      const pc = createPeer(false);
      if (!pc || !socket) return;
      await pc.setRemoteDescription(new RTCSessionDescription(data.offer));
      for (const c of pendingCandidatesRef.current) {
        await pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
      }
      pendingCandidatesRef.current = [];
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      socket.emit('cam:answer', { roomId, answer });
    };

    const handleAnswer = async (data: { answer: RTCSessionDescriptionInit }) => {
      const pc = peerRef.current;
      if (!pc) return;
      await pc.setRemoteDescription(new RTCSessionDescription(data.answer));
      for (const c of pendingCandidatesRef.current) {
        await pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
      }
      pendingCandidatesRef.current = [];
    };

    const handleIce = async (data: { candidate: RTCIceCandidateInit }) => {
      if (!data.candidate) return;
      const pc = peerRef.current;
      if (pc && pc.remoteDescription) {
        await pc.addIceCandidate(new RTCIceCandidate(data.candidate)).catch(() => {});
      } else {
        pendingCandidatesRef.current.push(data.candidate);
      }
    };

    const handlePeerLeft = () => {
      cleanupPeer();
    };

    const handleFlipRequested = async () => {
      if (!navigator.mediaDevices?.getUserMedia) return;
      const nextFacing = facingModeRef.current === 'user' ? 'environment' : 'user';
      try {
        const newStream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 320 },
            height: { ideal: 240 },
            frameRate: { ideal: 15, max: 15 },
            facingMode: { ideal: nextFacing },
          },
          audio: false,
        });

        facingModeRef.current = nextFacing;
        const newTrack = newStream.getVideoTracks()[0];

        if (streamRef.current) {
          streamRef.current.getTracks().forEach((t) => t.stop());
        }
        streamRef.current = newStream;
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = newStream;
          localVideoRef.current.play().catch(() => {});
        }

        if (peerRef.current && newTrack) {
          const sender = peerRef.current
            .getSenders()
            .find((s) => s.track?.kind === 'video');
          if (sender) {
            await sender.replaceTrack(newTrack);
          }
        }
      } catch {
        // Rear/front camera switch unsupported on this device
      }
    };

    socket?.on('connect', announceJoin);
    socket?.on('cam:peer_joined', handlePeerJoined);
    socket?.on('cam:offer', handleOffer);
    socket?.on('cam:answer', handleAnswer);
    socket?.on('cam:ice_candidate', handleIce);
    socket?.on('cam:peer_left', handlePeerLeft);
    socket?.on('cam:flip_requested', handleFlipRequested);

    startCam();

    return () => {
      cancelled = true;
      socket?.emit('cam:leave', { roomId });
      socket?.off('connect', announceJoin);
      socket?.off('cam:peer_joined', handlePeerJoined);
      socket?.off('cam:offer', handleOffer);
      socket?.off('cam:answer', handleAnswer);
      socket?.off('cam:ice_candidate', handleIce);
      socket?.off('cam:peer_left', handlePeerLeft);
      socket?.off('cam:flip_requested', handleFlipRequested);
      cleanupPeer();
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      setCamActive(false);
    };
  }, [cleanupPeer, createPeer, roomId]);

  // Ensure remote stream is attached and re-request peer handshake if needed when preview opens
  useEffect(() => {
    if (localVideoRef.current && streamRef.current) {
      if (localVideoRef.current.srcObject !== streamRef.current) {
        localVideoRef.current.srcObject = streamRef.current;
      }
      localVideoRef.current.play().catch(() => {});
    }
    if (remoteVideoRef.current && remoteStreamRef.current) {
      if (remoteVideoRef.current.srcObject !== remoteStreamRef.current) {
        remoteVideoRef.current.srcObject = remoteStreamRef.current;
      }
      remoteVideoRef.current.play().catch(() => {});
    }
    if (showPreview && !remoteStreamRef.current && roomId && streamRef.current) {
      const socket = getSocket();
      socket?.emit('cam:join', { roomId });
    }
  }, [camActive, showPreview, remoteActive, roomId]);

  const handleRequestFlip = () => {
    if (!roomId) return;
    const socket = getSocket();
    socket?.emit('cam:flip', { roomId });
  };

  return (
    <div
      className={
        showPreview
          ? isMaximized
            ? 'fixed bottom-4 right-4 z-50'
            : 'fixed bottom-3 right-3 z-40'
          : 'hidden'
      }
    >
      <div
        className={`relative rounded-lg overflow-hidden bg-gray-950 border border-gray-300 shadow-lg flex items-center justify-center transition-all ${
          isMaximized ? 'w-[min(92vw,720px)] h-[min(70vh,540px)]' : 'w-44 h-32'
        }`}
      >
        <video
          ref={localVideoRef}
          autoPlay
          muted
          playsInline
          className="hidden"
        />
        <video
          ref={remoteVideoRef}
          autoPlay
          playsInline
          className={`w-full h-full object-contain ${remoteActive ? 'block' : 'hidden'}`}
        />
        {!remoteActive && (
          <span className="text-[11px] text-gray-300">Waiting for partner...</span>
        )}
        <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-gray-900/80 text-[9px] font-semibold text-white">
          LIVE
        </span>
        <div className="absolute top-1.5 right-1.5 flex items-center gap-1">
          {remoteActive && (
            <button
              type="button"
              onClick={handleRequestFlip}
              className="p-1 rounded bg-gray-900/80 hover:bg-gray-900 text-white border border-white/20 transition-colors"
              title="Flip partner camera (front / rear)"
            >
              <RefreshCw className="w-3 h-3" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsMaximized((v) => !v)}
            className="p-1 rounded bg-gray-900/80 hover:bg-gray-900 text-white border border-white/20 transition-colors"
            title={isMaximized ? 'Minimize' : 'Maximize'}
          >
            {isMaximized ? (
              <Minimize2 className="w-3 h-3" />
            ) : (
              <Maximize2 className="w-3 h-3" />
            )}
          </button>
          {onClose && (
            <button
              type="button"
              onClick={() => {
                setIsMaximized(false);
                onClose();
              }}
              className="p-1 rounded bg-gray-900/80 hover:bg-gray-900 text-white border border-white/20 transition-colors"
              title="Close camera preview"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
