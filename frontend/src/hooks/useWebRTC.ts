import { useEffect, useRef, useState, useCallback } from 'react';
import { useSocket } from '../contexts/SocketContext';
import { useAuth } from '../contexts/AuthContext';

const iceServers = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export interface ConferencePeer {
  userId: number;
  displayName: string;
  avatarUrl: string | null;
  stream: MediaStream | null;
  isMuted?: boolean;
  isScreenSharing?: boolean;
}

export const useConferenceWebRTC = (
  roomId: number | null,
  callType: 'audio' | 'video' | null
) => {
  const { socket } = useSocket();
  const { user } = useAuth();

  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [peers, setPeers] = useState<Map<number, ConferencePeer>>(new Map());
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(callType === 'audio');
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [callDuration, setCallDuration] = useState(0);
  const [isInConference, setIsInConference] = useState(false);

  // Refs
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Map of userId -> RTCPeerConnection
  const peerConnectionsRef = useRef<Map<number, RTCPeerConnection>>(new Map());
  // Queued ICE candidates per peer
  const queuedCandidatesRef = useRef<Map<number, RTCIceCandidateInit[]>>(new Map());

  // -------------------------------------------------------------------------
  // Cleanup
  // -------------------------------------------------------------------------
  const cleanup = useCallback(() => {
    console.log('[Conference] Cleaning up all WebRTC state...');

    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setCallDuration(0);

    // Close all peer connections
    peerConnectionsRef.current.forEach((pc) => {
      pc.onicecandidate = null;
      pc.ontrack = null;
      pc.close();
    });
    peerConnectionsRef.current.clear();
    queuedCandidatesRef.current.clear();

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }

    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }

    setLocalStream(null);
    setPeers(new Map());
    setIsMuted(false);
    setIsCameraOff(false);
    setIsScreenSharing(false);
    setIsInConference(false);
  }, []);

  // -------------------------------------------------------------------------
  // Process queued ICE candidates for a specific peer
  // -------------------------------------------------------------------------
  const processQueuedCandidates = useCallback(async (targetUserId: number) => {
    const pc = peerConnectionsRef.current.get(targetUserId);
    if (!pc || !pc.remoteDescription) return;

    const candidates = queuedCandidatesRef.current.get(targetUserId) || [];
    queuedCandidatesRef.current.set(targetUserId, []);

    for (const candidate of candidates) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (e) {
        console.error('[Conference] Error adding queued ICE candidate:', e);
      }
    }
  }, []);

  // -------------------------------------------------------------------------
  // Create / get RTCPeerConnection for a peer
  // -------------------------------------------------------------------------
  const getOrCreatePeerConnection = useCallback(
    (targetUserId: number): RTCPeerConnection => {
      if (peerConnectionsRef.current.has(targetUserId)) {
        return peerConnectionsRef.current.get(targetUserId)!;
      }

      console.log(`[Conference] Creating RTCPeerConnection for user: ${targetUserId}`);
      const pc = new RTCPeerConnection(iceServers);

      pc.onicecandidate = (event) => {
        if (event.candidate && socket && roomId) {
          socket.emit('conference-signal', {
            roomId,
            signal: { type: 'candidate', candidate: event.candidate },
            to: targetUserId,
          });
        }
      };

      pc.ontrack = (event) => {
        console.log(`[Conference] Received track from user ${targetUserId}:`, event.track.kind);
        const stream = event.streams[0] || new MediaStream([event.track]);

        setPeers((prev) => {
          const updated = new Map(prev);
          const existing = updated.get(targetUserId);
          if (existing) {
            updated.set(targetUserId, { ...existing, stream });
          }
          return updated;
        });
      };

      pc.onconnectionstatechange = () => {
        console.log(`[Conference] Connection state with ${targetUserId}: ${pc.connectionState}`);
        if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
          // Attempt to remove the peer on failure
          setPeers((prev) => {
            const updated = new Map(prev);
            updated.delete(targetUserId);
            return updated;
          });
          pc.close();
          peerConnectionsRef.current.delete(targetUserId);
        }
      };

      // Add local tracks to the connection
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => {
          pc.addTrack(track, localStreamRef.current!);
        });
      }

      peerConnectionsRef.current.set(targetUserId, pc);
      return pc;
    },
    [roomId, socket]
  );

  // -------------------------------------------------------------------------
  // Start local media
  // -------------------------------------------------------------------------
  const startLocalStream = useCallback(async (): Promise<MediaStream | null> => {
    try {
      console.log('[Conference] Starting local stream. Type:', callType);
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        console.warn('[Conference] Media devices not available (insecure context or no devices).');
        return null;
      }
      const constraints = {
        audio: true,
        video:
          callType === 'video'
            ? { width: { ideal: 1280 }, height: { ideal: 720 } }
            : false,
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      localStreamRef.current = stream;
      setLocalStream(stream);
      setIsCameraOff(callType === 'audio');
      return stream;
    } catch (err) {
      console.error('[Conference] Error accessing media devices:', err);
      // Fallback to audio-only
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return null;
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        localStreamRef.current = stream;
        setLocalStream(stream);
        setIsCameraOff(true);
        return stream;
      } catch (err2) {
        console.error('[Conference] Audio fallback also failed:', err2);
        return null;
      }
    }
  }, [callType]);

  // -------------------------------------------------------------------------
  // Join conference (replaces "initiateCall")
  // -------------------------------------------------------------------------
  const joinConference = useCallback(
    async (existingParticipants: Array<{ userId: number; displayName: string; avatarUrl: string | null }>) => {
      if (!socket || !roomId) return;

      // Add peers placeholders so UI shows them immediately
      setPeers((prev) => {
        const updated = new Map(prev);
        existingParticipants.forEach((p) => {
          if (!updated.has(p.userId)) {
            updated.set(p.userId, { ...p, stream: null });
          }
        });
        return updated;
      });

      // For each existing participant, create a PC and send an offer (we are the new joiner)
      for (const participant of existingParticipants) {
        const pc = getOrCreatePeerConnection(participant.userId);
        try {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          socket.emit('conference-signal', {
            roomId,
            signal: { type: 'offer', sdp: pc.localDescription },
            to: participant.userId,
          });
          console.log(`[Conference] Sent offer to ${participant.userId}`);
        } catch (err) {
          console.error(`[Conference] Error creating offer for ${participant.userId}:`, err);
        }
      }

      // Start call timer
      if (!timerRef.current) {
        timerRef.current = setInterval(() => {
          setCallDuration((prev) => prev + 1);
        }, 1000);
      }

      setIsInConference(true);
    },
    [roomId, socket, getOrCreatePeerConnection]
  );

  // -------------------------------------------------------------------------
  // Handle incoming conference-signal (offer/answer/candidate)
  // -------------------------------------------------------------------------
  const handleConferenceSignal = useCallback(
    async (data: { roomId: number; signal: any; from: number }) => {
      if (data.roomId !== roomId) return;

      const { signal, from } = data;

      if (signal.type === 'offer') {
        console.log(`[Conference] Received offer from ${from}`);
        const pc = getOrCreatePeerConnection(from);

        try {
          await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
          await processQueuedCandidates(from);

          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);

          socket?.emit('conference-signal', {
            roomId,
            signal: { type: 'answer', sdp: pc.localDescription },
            to: from,
          });

          // Start timer if not already running
          if (!timerRef.current) {
            timerRef.current = setInterval(() => {
              setCallDuration((prev) => prev + 1);
            }, 1000);
          }
        } catch (err) {
          console.error(`[Conference] Error handling offer from ${from}:`, err);
        }
      } else if (signal.type === 'answer') {
        console.log(`[Conference] Received answer from ${from}`);
        const pc = peerConnectionsRef.current.get(from);
        if (pc) {
          try {
            await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
            await processQueuedCandidates(from);
          } catch (err) {
            console.error(`[Conference] Error handling answer from ${from}:`, err);
          }
        }
      } else if (signal.type === 'candidate') {
        const pc = peerConnectionsRef.current.get(from);
        if (pc && pc.remoteDescription) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
          } catch (e) {
            console.error('[Conference] Error adding ICE candidate:', e);
          }
        } else {
          // Queue it
          if (!queuedCandidatesRef.current.has(from)) {
            queuedCandidatesRef.current.set(from, []);
          }
          queuedCandidatesRef.current.get(from)!.push(signal.candidate);
        }
      }
    },
    [roomId, socket, getOrCreatePeerConnection, processQueuedCandidates]
  );

  // -------------------------------------------------------------------------
  // Toggle Mute
  // -------------------------------------------------------------------------
  const toggleMute = useCallback(() => {
    if (localStreamRef.current) {
      const audioTrack = localStreamRef.current.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setIsMuted(!audioTrack.enabled);
        // Notify peers
        if (socket && roomId) {
          socket.emit('conference-screen-share', {
            roomId,
            isSharing: isScreenSharing,
          });
        }
      }
    }
  }, [socket, roomId, isScreenSharing]);

  // -------------------------------------------------------------------------
  // Toggle Camera
  // -------------------------------------------------------------------------
  const toggleCamera = useCallback(() => {
    if (localStreamRef.current && callType === 'video') {
      const videoTrack = localStreamRef.current.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setIsCameraOff(!videoTrack.enabled);
      }
    }
  }, [callType]);

  // -------------------------------------------------------------------------
  // Toggle Screen Share
  // -------------------------------------------------------------------------
  const toggleScreenShare = useCallback(async () => {
    if (!roomId) return;

    if (isScreenSharing) {
      // Stop screen share, revert to camera
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach((t) => t.stop());
        screenStreamRef.current = null;
      }

      const videoTrack = localStreamRef.current?.getVideoTracks()[0];

      peerConnectionsRef.current.forEach(async (pc) => {
        const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (sender && videoTrack) {
          await sender.replaceTrack(videoTrack);
        }
      });

      setIsScreenSharing(false);
      socket?.emit('conference-screen-share', { roomId, isSharing: false });
    } else {
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
          alert('Screen sharing is not supported in this browser, or requires a secure context (HTTPS or localhost).');
          return;
        }
        const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
        screenStreamRef.current = stream;
        const screenTrack = stream.getVideoTracks()[0];

        peerConnectionsRef.current.forEach(async (pc) => {
          const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
          if (sender && screenTrack) {
            await sender.replaceTrack(screenTrack);
          } else if (screenTrack) {
            pc.addTrack(screenTrack, stream);
          }
        });

        screenTrack.onended = () => {
          toggleScreenShare();
        };

        setIsScreenSharing(true);
        socket?.emit('conference-screen-share', { roomId, isSharing: true });
      } catch (err) {
        console.error('[Conference] Error starting screen share:', err);
      }
    }
  }, [isScreenSharing, roomId, socket]);

  // -------------------------------------------------------------------------
  // Socket event listeners
  // -------------------------------------------------------------------------
  useEffect(() => {
    if (!socket || !roomId) return;

    // When the server sends us the current participant list after we join
    const handleConferenceJoined = (data: {
      roomId: number;
      callType: 'audio' | 'video';
      participants: Array<{ userId: number; displayName: string; avatarUrl: string | null }>;
    }) => {
      if (data.roomId !== roomId) return;
      console.log('[Conference] Joined conference with participants:', data.participants);
      joinConference(data.participants);
    };

    // When a new peer joins after we're already in
    const handlePeerJoined = (data: {
      roomId: number;
      userId: number;
      displayName: string;
      avatarUrl: string | null;
    }) => {
      if (data.roomId !== roomId) return;
      console.log(`[Conference] New peer joined: ${data.userId} (${data.displayName})`);

      // Add peer to state so UI shows them
      setPeers((prev) => {
        const updated = new Map(prev);
        if (!updated.has(data.userId)) {
          updated.set(data.userId, {
            userId: data.userId,
            displayName: data.displayName,
            avatarUrl: data.avatarUrl,
            stream: null,
          });
        }
        return updated;
      });

      // We do NOT send an offer here – the new joiner sends offers to us.
      // We just set up the PC so we can receive their offer.
      getOrCreatePeerConnection(data.userId);
    };

    // When a peer leaves
    const handlePeerLeft = (data: { roomId: number; userId: number }) => {
      if (data.roomId !== roomId) return;
      console.log(`[Conference] Peer left: ${data.userId}`);

      const pc = peerConnectionsRef.current.get(data.userId);
      if (pc) {
        pc.close();
        peerConnectionsRef.current.delete(data.userId);
      }

      setPeers((prev) => {
        const updated = new Map(prev);
        updated.delete(data.userId);
        return updated;
      });
    };

    // Conference ended (everyone left)
    const handleConferenceEnded = (data: { roomId: number }) => {
      if (data.roomId !== roomId) return;
      cleanup();
    };

    // Screen share notification
    const handleScreenShare = (data: { roomId: number; userId: number; isSharing: boolean }) => {
      if (data.roomId !== roomId) return;
      setPeers((prev) => {
        const updated = new Map(prev);
        const peer = updated.get(data.userId);
        if (peer) {
          updated.set(data.userId, { ...peer, isScreenSharing: data.isSharing });
        }
        return updated;
      });
    };

    // Relay WebRTC signals
    socket.on('conference-joined', handleConferenceJoined);
    socket.on('conference-peer-joined', handlePeerJoined);
    socket.on('conference-peer-left', handlePeerLeft);
    socket.on('conference-ended', handleConferenceEnded);
    socket.on('conference-screen-share', handleScreenShare);
    socket.on('conference-signal', handleConferenceSignal);

    return () => {
      socket.off('conference-joined', handleConferenceJoined);
      socket.off('conference-peer-joined', handlePeerJoined);
      socket.off('conference-peer-left', handlePeerLeft);
      socket.off('conference-ended', handleConferenceEnded);
      socket.off('conference-screen-share', handleScreenShare);
      socket.off('conference-signal', handleConferenceSignal);
    };
  }, [socket, roomId, joinConference, getOrCreatePeerConnection, handleConferenceSignal, cleanup]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cleanup();
    };
  }, [cleanup]);

  return {
    localStream,
    peers,
    isMuted,
    isCameraOff,
    isScreenSharing,
    isInConference,
    callDuration,
    startLocalStream,
    toggleMute,
    toggleCamera,
    toggleScreenShare,
    cleanup,
  };
};

// ============================================================================
// Legacy 1:1 hook — kept for backward compatibility
// ============================================================================

export const useWebRTC = (roomId: number | null, isCaller: boolean, callType: 'audio' | 'video' | null) => {
  const { socket } = useSocket();
  const { user } = useAuth();

  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(callType === 'audio');
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [callDuration, setCallDuration] = useState(0);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const peerUserIdRef = useRef<number | null>(null);
  const queuedCandidatesRef = useRef<RTCIceCandidateInit[]>([]);

  const processQueuedCandidates = useCallback(async () => {
    if (!pcRef.current || !pcRef.current.remoteDescription) return;
    const candidates = [...queuedCandidatesRef.current];
    queuedCandidatesRef.current = [];
    for (const candidate of candidates) {
      try {
        await pcRef.current.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (e) {
        console.error('Error adding queued ICE candidate:', e);
      }
    }
  }, []);

  const cleanup = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setCallDuration(0);

    if (pcRef.current) {
      pcRef.current.onicecandidate = null;
      pcRef.current.ontrack = null;
      pcRef.current.close();
      pcRef.current = null;
    }

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }

    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((track) => track.stop());
      screenStreamRef.current = null;
    }

    setLocalStream(null);
    setRemoteStream(null);
    setIsMuted(false);
    setIsCameraOff(false);
    setIsScreenSharing(false);
    peerUserIdRef.current = null;
    queuedCandidatesRef.current = [];
  }, []);

  const createPeerConnection = useCallback((targetUserId: number) => {
    if (pcRef.current) return pcRef.current;

    const pc = new RTCPeerConnection(iceServers);

    pc.onicecandidate = (event) => {
      if (event.candidate && socket && roomId) {
        socket.emit('call-signal', {
          roomId,
          signal: { type: 'candidate', candidate: event.candidate },
          to: targetUserId,
        });
      }
    };

    pc.ontrack = (event) => {
      if (event.streams && event.streams[0]) {
        setRemoteStream(event.streams[0]);
      } else {
        setRemoteStream((prevStream) => {
          const stream = prevStream || new MediaStream();
          stream.addTrack(event.track);
          return stream;
        });
      }
    };

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current!);
      });
    }

    pcRef.current = pc;
    return pc;
  }, [roomId, socket]);

  const startLocalStream = useCallback(async () => {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        console.warn('Media devices not available (insecure context or no devices).');
        return null;
      }
      const constraints = {
        audio: true,
        video: callType === 'video' ? { width: { ideal: 1280 }, height: { ideal: 720 } } : false,
      };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      localStreamRef.current = stream;
      setLocalStream(stream);
      setIsCameraOff(callType === 'audio');
      return stream;
    } catch (err) {
      console.error('Error accessing media devices with constraints:', err);
      if (callType === 'video') {
        try {
          if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return null;
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
          localStreamRef.current = stream;
          setLocalStream(stream);
          setIsCameraOff(false);
          return stream;
        } catch (errVideo) {
          try {
            if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return null;
            const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
            localStreamRef.current = audioStream;
            setLocalStream(audioStream);
            setIsCameraOff(true);
            return audioStream;
          } catch (err2) {
            console.error('Audio fallback also failed:', err2);
          }
        }
      } else {
        try {
          if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return null;
          const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
          localStreamRef.current = audioStream;
          setLocalStream(audioStream);
          return audioStream;
        } catch (err2) {
          console.error('Audio fallback failed:', err2);
        }
      }
      return null;
    }
  }, [callType]);

  const initiateCall = useCallback(async (targetUserId: number) => {
    peerUserIdRef.current = targetUserId;
    const stream = await startLocalStream();
    if (!stream) return;

    const pc = createPeerConnection(targetUserId);
    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      socket?.emit('call-signal', {
        roomId,
        signal: { type: 'offer', sdp: pc.localDescription },
        to: targetUserId,
      });

      timerRef.current = setInterval(() => {
        setCallDuration((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      console.error('Error creating WebRTC offer:', err);
    }
  }, [roomId, socket, startLocalStream, createPeerConnection]);

  const handleOffer = useCallback(async (offerSdp: RTCSessionDescriptionInit, fromUserId: number) => {
    peerUserIdRef.current = fromUserId;
    await startLocalStream();

    const pc = createPeerConnection(fromUserId);
    try {
      await pc.setRemoteDescription(new RTCSessionDescription(offerSdp));
      await processQueuedCandidates();
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      socket?.emit('call-signal', {
        roomId,
        signal: { type: 'answer', sdp: pc.localDescription },
        to: fromUserId,
      });

      timerRef.current = setInterval(() => {
        setCallDuration((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      console.error('Error handling offer:', err);
    }
  }, [roomId, socket, startLocalStream, createPeerConnection, processQueuedCandidates]);

  const toggleMute = () => {
    if (localStreamRef.current) {
      const audioTrack = localStreamRef.current.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setIsMuted(!audioTrack.enabled);
      }
    }
  };

  const toggleCamera = () => {
    if (localStreamRef.current && callType === 'video') {
      const videoTrack = localStreamRef.current.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setIsCameraOff(!videoTrack.enabled);
      }
    }
  };

  const toggleScreenShare = async () => {
    if (!pcRef.current || !roomId || !peerUserIdRef.current) return;

    if (isScreenSharing) {
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach((track) => track.stop());
        screenStreamRef.current = null;
      }

      if (localStreamRef.current) {
        const videoTrack = localStreamRef.current.getVideoTracks()[0];
        const senders = pcRef.current.getSenders();
        const sender = senders.find((s) => s.track?.kind === 'video');
        if (sender && videoTrack) {
          await sender.replaceTrack(videoTrack);
        }
      }
      setIsScreenSharing(false);
    } else {
      try {
        const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
        screenStreamRef.current = stream;

        const screenTrack = stream.getVideoTracks()[0];
        const senders = pcRef.current.getSenders();
        const sender = senders.find((s) => s.track?.kind === 'video');

        if (sender && screenTrack) {
          await sender.replaceTrack(screenTrack);
        } else if (pcRef.current) {
          pcRef.current.addTrack(screenTrack, stream);
        }

        screenTrack.onended = () => {
          toggleScreenShare();
        };

        setIsScreenSharing(true);
      } catch (err) {
        console.error('Error starting screen share:', err);
      }
    }
  };

  useEffect(() => {
    if (!socket || !roomId) return;

    const handleSignal = async (data: { roomId: number; signal: any; from: number }) => {
      if (data.roomId !== roomId) return;

      const { signal, from } = data;

      if (signal.type === 'offer') {
        await handleOffer(signal.sdp, from);
      } else if (signal.type === 'answer') {
        if (pcRef.current) {
          await pcRef.current.setRemoteDescription(new RTCSessionDescription(signal.sdp));
          await processQueuedCandidates();
        }
      } else if (signal.type === 'candidate') {
        if (pcRef.current && pcRef.current.remoteDescription) {
          try {
            await pcRef.current.addIceCandidate(new RTCIceCandidate(signal.candidate));
          } catch (e) {
            console.error('Error adding ICE candidate:', e);
          }
        } else {
          queuedCandidatesRef.current.push(signal.candidate);
        }
      }
    };

    socket.on('call-signal', handleSignal);

    return () => {
      socket.off('call-signal', handleSignal);
    };
  }, [socket, roomId, handleOffer, processQueuedCandidates]);

  useEffect(() => {
    return () => {
      cleanup();
    };
  }, [cleanup]);

  return {
    localStream,
    remoteStream,
    isMuted,
    isCameraOff,
    isScreenSharing,
    callDuration,
    initiateCall,
    toggleMute,
    toggleCamera,
    toggleScreenShare,
    cleanup,
  };
};
