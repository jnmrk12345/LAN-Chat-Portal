import { useEffect, useRef, useState, useCallback } from 'react';
import { useSocket } from '../contexts/SocketContext';
import { useAuth } from '../contexts/AuthContext';

const iceServers = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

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

  // Process queued remote ICE candidates after remote description is set
  const processQueuedCandidates = useCallback(async () => {
    if (!pcRef.current || !pcRef.current.remoteDescription) return;
    console.log('Processing queued ICE candidates:', queuedCandidatesRef.current.length);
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

  // Clean up media and connections
  const cleanup = useCallback(() => {
    console.log('Cleaning up WebRTC state...');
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

  // Initialize RTCPeerConnection
  const createPeerConnection = useCallback((targetUserId: number) => {
    if (pcRef.current) return pcRef.current;

    console.log('Creating RTCPeerConnection for target user:', targetUserId);
    const pc = new RTCPeerConnection(iceServers);

    pc.onicecandidate = (event) => {
      if (event.candidate && socket && roomId) {
        console.log('Sending ICE candidate to:', targetUserId);
        socket.emit('call-signal', {
          roomId,
          signal: { type: 'candidate', candidate: event.candidate },
          to: targetUserId,
        });
      }
    };

    pc.ontrack = (event) => {
      console.log('Received remote track:', event.streams[0]);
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

    // Add local stream tracks to PC
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current!);
      });
    }

    pcRef.current = pc;
    return pc;
  }, [roomId, socket]);

  // Start media stream
  const startLocalStream = useCallback(async () => {
    try {
      console.log('Starting local stream. Type:', callType);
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
          console.log('Retrying video call with basic video constraints...');
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
          localStreamRef.current = stream;
          setLocalStream(stream);
          setIsCameraOff(false);
          return stream;
        } catch (errVideo) {
          console.error('Basic video constraints failed, falling back to audio-only:', errVideo);
          try {
            const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
            localStreamRef.current = audioStream;
            setLocalStream(audioStream);
            setIsCameraOff(true);
            return audioStream;
          } catch (err2) {
            console.error('Audio-only fallback failed:', err2);
            alert("Could not access camera or microphone. Please ensure permissions are granted and that the context is secure (HTTPS or localhost).");
          }
        }
      } else {
        // Audio call failed
        try {
          const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
          localStreamRef.current = audioStream;
          setLocalStream(audioStream);
          return audioStream;
        } catch (err2) {
          console.error('Audio call failed:', err2);
          alert("Could not access microphone. Please check your browser permissions.");
        }
      }
      return null;
    }
  }, [callType]);

  // Initiate call (for caller)
  const initiateCall = useCallback(async (targetUserId: number) => {
    peerUserIdRef.current = targetUserId;
    const stream = await startLocalStream();
    if (!stream) return;

    const pc = createPeerConnection(targetUserId);
    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      console.log('Sending WebRTC offer to:', targetUserId);
      socket?.emit('call-signal', {
        roomId,
        signal: { type: 'offer', sdp: pc.localDescription },
        to: targetUserId,
      });

      // Start call timer
      timerRef.current = setInterval(() => {
        setCallDuration((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      console.error('Error creating WebRTC offer:', err);
    }
  }, [roomId, socket, startLocalStream, createPeerConnection]);

  // Accept call (for responder)
  const handleOffer = useCallback(async (offerSdp: RTCSessionDescriptionInit, fromUserId: number) => {
    peerUserIdRef.current = fromUserId;
    await startLocalStream();

    const pc = createPeerConnection(fromUserId);
    try {
      await pc.setRemoteDescription(new RTCSessionDescription(offerSdp));
      await processQueuedCandidates();
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      console.log('Sending WebRTC answer to:', fromUserId);
      socket?.emit('call-signal', {
        roomId,
        signal: { type: 'answer', sdp: pc.localDescription },
        to: fromUserId,
      });

      // Start call timer
      timerRef.current = setInterval(() => {
        setCallDuration((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      console.error('Error handling offer:', err);
    }
  }, [roomId, socket, startLocalStream, createPeerConnection, processQueuedCandidates]);

  // Toggle Mute
  const toggleMute = () => {
    if (localStreamRef.current) {
      const audioTrack = localStreamRef.current.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setIsMuted(!audioTrack.enabled);
      }
    }
  };

  // Toggle Camera
  const toggleCamera = () => {
    if (localStreamRef.current && callType === 'video') {
      const videoTrack = localStreamRef.current.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setIsCameraOff(!videoTrack.enabled);
      }
    }
  };

  // Toggle Screen Share
  const toggleScreenShare = async () => {
    if (!pcRef.current || !roomId || !peerUserIdRef.current) return;

    if (isScreenSharing) {
      // Stop screen share, switch back to camera
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach((track) => track.stop());
        screenStreamRef.current = null;
      }

      // Re-enable camera track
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
      // Start screen share
      try {
        const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
        screenStreamRef.current = stream;

        const screenTrack = stream.getVideoTracks()[0];
        const senders = pcRef.current.getSenders();
        const sender = senders.find((s) => s.track?.kind === 'video');

        if (sender && screenTrack) {
          await sender.replaceTrack(screenTrack);
        } else if (pcRef.current) {
          // If no video sender existed (audio call fallback)
          pcRef.current.addTrack(screenTrack, stream);
        }

        screenTrack.onended = () => {
          // Handle screen share stop via browser bar
          toggleScreenShare();
        };

        setIsScreenSharing(true);
      } catch (err) {
        console.error('Error starting screen share:', err);
      }
    }
  };

  // Listen to incoming signaling events
  useEffect(() => {
    if (!socket || !roomId) return;

    const handleSignal = async (data: { roomId: number; signal: any; from: number }) => {
      if (data.roomId !== roomId) return;

      const { signal, from } = data;

      if (signal.type === 'offer') {
        console.log('Received offer from user:', from);
        await handleOffer(signal.sdp, from);
      } else if (signal.type === 'answer') {
        console.log('Received answer from user:', from);
        if (pcRef.current) {
          await pcRef.current.setRemoteDescription(new RTCSessionDescription(signal.sdp));
          await processQueuedCandidates();
        }
      } else if (signal.type === 'candidate') {
        console.log('Received remote ICE candidate from:', from);
        if (pcRef.current && pcRef.current.remoteDescription) {
          try {
            await pcRef.current.addIceCandidate(new RTCIceCandidate(signal.candidate));
          } catch (e) {
            console.error('Error adding ICE candidate:', e);
          }
        } else {
          console.log('Queueing remote ICE candidate from:', from);
          queuedCandidatesRef.current.push(signal.candidate);
        }
      }
    };

    socket.on('call-signal', handleSignal);

    return () => {
      socket.off('call-signal', handleSignal);
    };
  }, [socket, roomId, handleOffer, processQueuedCandidates]);

  // Clean up on unmount or room changes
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
