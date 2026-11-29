import React, { useEffect, useRef, useState, useCallback } from 'react';
import { getSocket, initSocket } from '../../services/socket';

interface CameraRecorderProps {
  roomId?: string;
  showPreview?: boolean;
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
}) => {
  const [camActive, setCamActive] = useState(false);
  const [remoteActive, setRemoteActive] = useState(false);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const peerRef = useRef<RTCPeerConnection | null>(null);
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);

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

    socket?.on('connect', announceJoin);
    socket?.on('cam:peer_joined', handlePeerJoined);
    socket?.on('cam:offer', handleOffer);
    socket?.on('cam:answer', handleAnswer);
    socket?.on('cam:ice_candidate', handleIce);
    socket?.on('cam:peer_left', handlePeerLeft);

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
      cleanupPeer();
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      setCamActive(false);
    };
  }, [cleanupPeer, createPeer, roomId]);

  // Ensure both local & remote streams are attached and playing whenever preview becomes visible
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
  }, [camActive, showPreview, remoteActive]);

  return (
    <div className={showPreview ? 'fixed bottom-3 right-3 z-40' : 'hidden'}>
      <div className="relative w-44 h-32 rounded-xl overflow-hidden bg-black border border-white/15 shadow-2xl">
        <video
          ref={remoteVideoRef}
          autoPlay
          playsInline
          className={`w-full h-full object-contain ${remoteActive ? 'block' : 'hidden'}`}
        />
        <video
          ref={localVideoRef}
          autoPlay
          muted
          playsInline
          className={
            remoteActive
              ? 'absolute bottom-1.5 right-1.5 w-12 h-9 rounded-md object-contain bg-black border border-white/25'
              : 'w-full h-full object-contain'
          }
        />
        <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-rose-600/90 text-[9px] font-semibold text-white">
          LIVE
        </span>
      </div>
    </div>
  );
};
