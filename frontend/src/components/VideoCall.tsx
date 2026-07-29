import React, { useEffect, useRef, useState } from 'react';
import { useSocket } from '../contexts/SocketContext';
import { useWebRTC } from '../hooks/useWebRTC';
import { Mic, MicOff, Video, VideoOff, ScreenShare, PhoneOff, Maximize2, Minimize2, Tv } from 'lucide-react';

export const VideoCall: React.FC = () => {
  const { activeCallRoomId, setActiveCallRoomId, isCaller, callType, emitCallEnded, socket } = useSocket();
  const [isMinimized, setIsMinimized] = useState(false);
  const [peerName, setPeerName] = useState('Remote User');

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);

  const {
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
  } = useWebRTC(activeCallRoomId, isCaller, callType);

  // Hook up streams to video elements
  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream, isMinimized]);

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
  }, [remoteStream, isMinimized]);

  // Initiate calling sequence if we are the caller
  useEffect(() => {
    if (isCaller && activeCallRoomId && socket) {
      // Find the other member in the room to signal
      socket.emit('join', { roomId: activeCallRoomId });

      // Listen for accepted response
      const handleResponse = (data: { accepted: boolean; responderId: number; responderName: string }) => {
        if (data.accepted) {
          console.log('Call accepted by:', data.responderName);
          setPeerName(data.responderName);
          initiateCall(data.responderId);
        } else {
          console.log('Call declined.');
          handleHangUp();
        }
      };

      socket.on('call-response', handleResponse);

      return () => {
        socket.off('call-response', handleResponse);
      };
    }
  }, [isCaller, activeCallRoomId, socket, initiateCall]);

  // Listen to remote call ended signals
  useEffect(() => {
    if (!socket) return;
    const handleRemoteEnd = () => {
      handleHangUp();
    };
    socket.on('call-ended', handleRemoteEnd);
    return () => {
      socket.off('call-ended', handleRemoteEnd);
    };
  }, [socket, activeCallRoomId]);

  const handleHangUp = () => {
    if (activeCallRoomId) {
      emitCallEnded(activeCallRoomId);
    }
    cleanup();
    setActiveCallRoomId(null);
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60).toString().padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  // Browser-native Picture-in-Picture
  const handleNativePIP = async () => {
    try {
      if (remoteVideoRef.current && document.pictureInPictureEnabled) {
        if (document.pictureInPictureElement) {
          await document.exitPictureInPicture();
        } else {
          await remoteVideoRef.current.requestPictureInPicture();
        }
      }
    } catch (err) {
      console.error('Error entering Picture-in-Picture:', err);
    }
  };

  if (!activeCallRoomId) return null;

  // Minimized Float Panel (Picture-in-Picture inside React app viewport)
  if (isMinimized) {
    return (
      <div className="fixed bottom-6 right-6 w-80 h-48 bg-[#121235]/95 border-2 border-accentTeal rounded-2xl shadow-2xl overflow-hidden z-50 flex flex-col justify-between select-none">
        {/* Remote Stream Video */}
        {callType === 'video' && remoteStream ? (
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950/80">
            <div className="w-16 h-16 rounded-full bg-accentTeal/20 flex items-center justify-center font-bold text-accentTeal text-xl uppercase animate-pulse">
              {peerName.substring(0, 2)}
            </div>
          </div>
        )}

        {/* Small floating controls */}
        <div className="relative z-10 flex items-center justify-between p-2 bg-gradient-to-b from-black/60 to-transparent">
          <span className="text-xs font-semibold text-white px-2 py-0.5 rounded bg-black/40 truncate max-w-[140px]">
            {peerName}
          </span>
          <div className="flex gap-1.5">
            <button
              onClick={() => setIsMinimized(false)}
              title="Expand Call"
              className="p-1.5 bg-black/40 hover:bg-black/60 text-white rounded-lg transition-all"
            >
              <Maximize2 size={14} />
            </button>
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-center gap-3 p-3 bg-gradient-to-t from-black/80 to-transparent mt-auto">
          <button
            onClick={toggleMute}
            className={`p-2 rounded-xl transition-all ${isMuted ? 'bg-red-500 text-white' : 'bg-white/10 hover:bg-white/20 text-white'}`}
          >
            {isMuted ? <MicOff size={14} /> : <Mic size={14} />}
          </button>
          <button
            onClick={handleHangUp}
            className="p-2 bg-red-600 hover:bg-red-700 text-white rounded-xl transition-all flex items-center justify-center"
          >
            <PhoneOff size={14} />
          </button>
        </div>
      </div>
    );
  }

  // Full Screen Call UI
  return (
    <div className="fixed inset-0 z-40 bg-slate-950 flex flex-col justify-between overflow-hidden select-none">
      {/* Background/Backdrop overlay */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#0a0a1a]/20 via-[#0a0a1a]/60 to-[#0a0a1a]/95 z-0" />

      {/* Top Header Controls */}
      <div className="relative z-10 p-6 flex justify-between items-center bg-gradient-to-b from-black/50 to-transparent">
        <div>
          <h2 className="text-lg font-bold text-white leading-tight">{peerName}</h2>
          <div className="flex items-center gap-2 mt-1">
            <span className="w-2.5 h-2.5 rounded-full bg-accentTeal animate-pulse" />
            <span className="text-sm text-gray-300 font-medium">
              {formatTime(callDuration)}
            </span>
          </div>
        </div>

        <div className="flex gap-2">
          {callType === 'video' && (
            <button
              onClick={handleNativePIP}
              title="Native Picture-in-Picture"
              className="p-3 bg-white/5 border border-white/10 text-gray-300 hover:text-white rounded-xl hover:bg-white/10 transition-all"
            >
              <Tv size={18} />
            </button>
          )}
          <button
            onClick={() => setIsMinimized(true)}
            title="Minimize Call Window"
            className="p-3 bg-white/5 border border-white/10 text-gray-300 hover:text-white rounded-xl hover:bg-white/10 transition-all"
          >
            <Minimize2 size={18} />
          </button>
        </div>
      </div>

      {/* Media Video Viewport */}
      <div className="relative z-0 flex-1 flex items-center justify-center p-6 min-h-0">
        <div className="relative w-full h-full max-w-5xl aspect-video bg-slate-900 border border-white/10 rounded-2xl overflow-hidden shadow-2xl flex items-center justify-center">
          {/* Main Remote Feed */}
          {callType === 'video' && remoteStream ? (
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className="w-full h-full object-cover"
            />
          ) : (
            // Audio Call or Loading remote
            <div className="flex flex-col items-center gap-4">
              <div className="w-32 h-32 rounded-full bg-accentTeal/20 border-2 border-accentTeal flex items-center justify-center font-bold text-accentTeal text-4xl shadow-2xl animate-pulse uppercase">
                {peerName.substring(0, 2)}
              </div>
              <p className="text-gray-400 font-medium">
                {callType === 'video' ? 'Connecting video...' : 'Voice call in progress'}
              </p>
            </div>
          )}

          {/* Picture-in-Picture Local Feed (Small tile in corner) */}
          {callType === 'video' && localStream && !isCameraOff && (
            <div className="absolute bottom-6 right-6 w-48 aspect-video bg-slate-900 border-2 border-accentTeal rounded-xl overflow-hidden shadow-2xl">
              <video
                ref={localVideoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
              />
            </div>
          )}
        </div>
      </div>

      {/* Control Panel Footer */}
      <div className="relative z-10 p-8 flex justify-center items-center bg-gradient-to-t from-black/80 to-transparent">
        <div className="flex items-center gap-6 px-8 py-4 bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl shadow-2xl">
          {/* Mute Mic */}
          <button
            onClick={toggleMute}
            title={isMuted ? 'Unmute Microphone' : 'Mute Microphone'}
            className={`p-4 rounded-2xl transition-all ${
              isMuted ? 'bg-red-500 text-white hover:bg-red-600' : 'bg-white/5 border border-white/10 text-white hover:bg-white/10'
            }`}
          >
            {isMuted ? <MicOff size={20} /> : <Mic size={20} />}
          </button>

          {/* Toggle Camera */}
          {callType === 'video' && (
            <button
              onClick={toggleCamera}
              title={isCameraOff ? 'Turn Camera On' : 'Turn Camera Off'}
              className={`p-4 rounded-2xl transition-all ${
                isCameraOff ? 'bg-red-500 text-white hover:bg-red-600' : 'bg-white/5 border border-white/10 text-white hover:bg-white/10'
              }`}
            >
              {isCameraOff ? <VideoOff size={20} /> : <Video size={20} />}
            </button>
          )}

          {/* Toggle Screen Share */}
          {callType === 'video' && (
            <button
              onClick={toggleScreenShare}
              title={isScreenSharing ? 'Stop Screen Share' : 'Share Screen'}
              className={`p-4 rounded-2xl transition-all ${
                isScreenSharing ? 'bg-accentTeal text-slate-900 hover:bg-emerald-400' : 'bg-white/5 border border-white/10 text-white hover:bg-white/10'
              }`}
            >
              <ScreenShare size={20} />
            </button>
          )}

          {/* End Call / Hang Up */}
          <button
            onClick={handleHangUp}
            title="Hang Up"
            className="p-4 bg-red-600 hover:bg-red-700 text-white rounded-2xl transition-all hover:scale-105 active:scale-95 shadow-lg shadow-red-600/20"
          >
            <PhoneOff size={20} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default VideoCall;
