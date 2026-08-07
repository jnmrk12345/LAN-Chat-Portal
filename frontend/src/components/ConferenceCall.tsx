import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useSocket } from '../contexts/SocketContext';
import { useConferenceWebRTC, ConferencePeer } from '../hooks/useWebRTC';
import { useAuth } from '../contexts/AuthContext';
import {
  Mic, MicOff, Video, VideoOff, ScreenShare, PhoneOff,
  Maximize2, Minimize2, Users, MonitorUp, MonitorOff, Pin, PinOff
} from 'lucide-react';

// ------------------------------------------------------------------
// Individual Peer Video Tile
// ------------------------------------------------------------------
interface PeerTileProps {
  peer: ConferencePeer;
  isPinned: boolean;
  onPin: () => void;
  isLarge?: boolean;
}

const PeerTile: React.FC<PeerTileProps> = ({ peer, isPinned, onPin, isLarge }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (videoRef.current && peer.stream) {
      videoRef.current.srcObject = peer.stream;
    }
  }, [peer.stream]);

  const initials = peer.displayName.substring(0, 2).toUpperCase();
  const hasVideo = peer.stream && peer.stream.getVideoTracks().length > 0;

  return (
    <div
      className={`relative rounded-2xl overflow-hidden bg-slate-900 border transition-all select-none group
        ${isPinned ? 'border-accentTeal shadow-[0_0_20px_rgba(0,245,200,0.2)]' : 'border-white/10'}
        ${isLarge ? 'row-span-2 col-span-2' : ''}
      `}
      style={{ minHeight: isLarge ? '320px' : '160px' }}
    >
      {/* Video or Avatar */}
      {hasVideo ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-b from-slate-900 to-slate-950">
          {peer.avatarUrl ? (
            <img src={peer.avatarUrl} alt={peer.displayName} className="w-20 h-20 rounded-full object-cover border-2 border-white/10" />
          ) : (
            <div className="w-20 h-20 rounded-full bg-gradient-to-tr from-accentTeal/30 to-cyberBlue/30 border border-accentTeal/30 flex items-center justify-center font-bold text-accentTeal text-2xl">
              {initials}
            </div>
          )}
        </div>
      )}

      {/* Overlay gradient */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent pointer-events-none" />

      {/* Name tag */}
      <div className="absolute bottom-3 left-3 flex items-center gap-2">
        <span className="px-2 py-0.5 rounded-lg bg-black/50 backdrop-blur-sm text-white text-xs font-semibold truncate max-w-[120px]">
          {peer.displayName}
        </span>
        {peer.isScreenSharing && (
          <span className="px-2 py-0.5 rounded-lg bg-accentTeal/80 text-slate-900 text-[10px] font-bold uppercase tracking-wide">
            Screen
          </span>
        )}
      </div>

      {/* Mute indicator */}
      {peer.isMuted && (
        <div className="absolute top-3 right-3 p-1.5 rounded-lg bg-red-500/80 backdrop-blur-sm">
          <MicOff size={12} className="text-white" />
        </div>
      )}

      {/* Pin button (hover) */}
      <button
        onClick={onPin}
        className="absolute top-3 left-3 p-1.5 rounded-lg bg-black/40 backdrop-blur-sm text-white opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/60"
        title={isPinned ? 'Unpin' : 'Pin participant'}
      >
        {isPinned ? <PinOff size={12} /> : <Pin size={12} />}
      </button>
    </div>
  );
};

// ------------------------------------------------------------------
// Local Video Tile (self)
// ------------------------------------------------------------------
interface LocalTileProps {
  stream: MediaStream | null;
  displayName: string;
  avatarUrl?: string | null;
  isMuted: boolean;
  isCameraOff: boolean;
  isScreenSharing: boolean;
  isPinned: boolean;
  onPin: () => void;
  isLarge?: boolean;
}

const LocalTile: React.FC<LocalTileProps> = ({
  stream, displayName, avatarUrl, isMuted, isCameraOff, isScreenSharing, isPinned, onPin, isLarge
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  const initials = displayName.substring(0, 2).toUpperCase();
  const hasVideo = stream && !isCameraOff && stream.getVideoTracks().length > 0;

  return (
    <div
      className={`relative rounded-2xl overflow-hidden bg-slate-900 border transition-all select-none group
        ${isPinned ? 'border-accentTeal shadow-[0_0_20px_rgba(0,245,200,0.2)]' : 'border-white/10'}
        ${isLarge ? 'row-span-2 col-span-2' : ''}
      `}
      style={{ minHeight: isLarge ? '320px' : '160px' }}
    >
      {hasVideo ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="w-full h-full object-cover scale-x-[-1]"
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-b from-slate-900 to-slate-950">
          {avatarUrl ? (
            <img src={avatarUrl} alt={displayName} className="w-20 h-20 rounded-full object-cover border-2 border-white/10" />
          ) : (
            <div className="w-20 h-20 rounded-full bg-gradient-to-tr from-accentTeal/30 to-cyberBlue/30 border border-accentTeal/30 flex items-center justify-center font-bold text-accentTeal text-2xl">
              {initials}
            </div>
          )}
        </div>
      )}

      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent pointer-events-none" />

      <div className="absolute bottom-3 left-3 flex items-center gap-2">
        <span className="px-2 py-0.5 rounded-lg bg-accentTeal/70 text-slate-900 text-xs font-semibold truncate max-w-[80px]">
          You
        </span>
        {isScreenSharing && (
          <span className="px-2 py-0.5 rounded-lg bg-emerald-400/80 text-slate-900 text-[10px] font-bold uppercase tracking-wide">
            Screen
          </span>
        )}
      </div>

      {isMuted && (
        <div className="absolute top-3 right-3 p-1.5 rounded-lg bg-red-500/80 backdrop-blur-sm">
          <MicOff size={12} className="text-white" />
        </div>
      )}

      <button
        onClick={onPin}
        className="absolute top-3 left-3 p-1.5 rounded-lg bg-black/40 backdrop-blur-sm text-white opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/60"
        title={isPinned ? 'Unpin' : 'Pin'}
      >
        {isPinned ? <PinOff size={12} /> : <Pin size={12} />}
      </button>
    </div>
  );
};

// ------------------------------------------------------------------
// Main Conference Call Component
// ------------------------------------------------------------------
export const ConferenceCall: React.FC = () => {
  const {
    activeConferenceRoomId,
    setActiveConferenceRoomId,
    conferenceCallType,
    setConferenceCallType,
    emitConferenceJoin,
    emitConferenceLeave,
    socket,
    activeConferences,
  } = useSocket();

  const { user } = useAuth();
  const [isMinimized, setIsMinimized] = useState(false);
  const [pinnedUserId, setPinnedUserId] = useState<number | 'local' | null>(null);
  const [hasStarted, setHasStarted] = useState(false);

  const {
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
  } = useConferenceWebRTC(activeConferenceRoomId, conferenceCallType);

  // Start local stream and emit join once we have a conference room
  useEffect(() => {
    if (!activeConferenceRoomId || !conferenceCallType || hasStarted) return;

    const init = async () => {
      const stream = await startLocalStream();
      if (!stream) return;
      setHasStarted(true);
      emitConferenceJoin(activeConferenceRoomId, conferenceCallType);
    };

    init();
  }, [activeConferenceRoomId, conferenceCallType, hasStarted]);

  const handleLeave = useCallback(() => {
    if (activeConferenceRoomId) {
      emitConferenceLeave(activeConferenceRoomId);
    }
    cleanup();
    setActiveConferenceRoomId(null);
    setConferenceCallType(null);
    setHasStarted(false);
  }, [activeConferenceRoomId, emitConferenceLeave, cleanup, setActiveConferenceRoomId, setConferenceCallType]);

  const formatTime = (secs: number) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60).toString().padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return h > 0 ? `${h}:${m}:${s}` : `${m}:${s}`;
  };

  if (!activeConferenceRoomId) return null;

  const conferenceInfo = activeConferences[activeConferenceRoomId];
  const participantCount = (peers.size + 1); // +1 for self

  // Build grid participants: self first, then peers
  const allParticipantIds: Array<number | 'local'> = ['local', ...Array.from(peers.keys())];
  const pinnedParticipant = pinnedUserId !== null ? pinnedUserId : null;

  // Compute grid columns based on participant count
  const getGridStyle = (count: number) => {
    if (count === 1) return 'grid-cols-1';
    if (count === 2) return 'grid-cols-2';
    if (count <= 4) return 'grid-cols-2';
    if (count <= 6) return 'grid-cols-3';
    return 'grid-cols-4';
  };

  // Minimized bubble
  if (isMinimized) {
    return (
      <div className="fixed bottom-6 right-6 w-72 bg-[#0a0a1a]/95 border border-accentTeal/40 rounded-2xl shadow-2xl shadow-black/60 z-50 overflow-hidden select-none">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-2.5 bg-black/30 border-b border-white/5">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-accentTeal animate-pulse" />
            <span className="text-xs font-semibold text-white">Conference · {participantCount} people</span>
          </div>
          <div className="flex gap-1">
            <button
              onClick={() => setIsMinimized(false)}
              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white transition-all"
            >
              <Maximize2 size={12} />
            </button>
          </div>
        </div>

        {/* Peer avatars row */}
        <div className="flex items-center gap-2 px-4 py-3 flex-wrap">
          <div className="w-8 h-8 rounded-full bg-accentTeal/30 border border-accentTeal/50 flex items-center justify-center text-accentTeal text-[10px] font-bold flex-shrink-0">
            You
          </div>
          {Array.from(peers.values()).slice(0, 4).map((peer) => (
            <div key={peer.userId} className="w-8 h-8 rounded-full bg-white/10 border border-white/10 flex items-center justify-center text-white text-[10px] font-bold flex-shrink-0 overflow-hidden">
              {peer.avatarUrl ? (
                <img src={peer.avatarUrl} alt="" className="w-full h-full object-cover" />
              ) : (
                peer.displayName.substring(0, 2).toUpperCase()
              )}
            </div>
          ))}
          {peers.size > 4 && (
            <div className="w-8 h-8 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-gray-400 text-[10px]">
              +{peers.size - 4}
            </div>
          )}
        </div>

        {/* Controls */}
        <div className="flex items-center justify-center gap-3 px-4 pb-3">
          <button
            onClick={toggleMute}
            className={`p-2 rounded-xl transition-all ${isMuted ? 'bg-red-500 text-white' : 'bg-white/5 hover:bg-white/10 text-white'}`}
          >
            {isMuted ? <MicOff size={14} /> : <Mic size={14} />}
          </button>
          <button
            onClick={handleLeave}
            className="p-2 bg-red-600 hover:bg-red-700 text-white rounded-xl transition-all"
          >
            <PhoneOff size={14} />
          </button>
        </div>
      </div>
    );
  }

  // Full screen conference UI
  return (
    <div className="fixed inset-0 z-40 bg-[#05050f] flex flex-col overflow-hidden select-none">
      {/* Ambient glow */}
      <div className="absolute inset-0 bg-gradient-to-br from-accentTeal/3 via-transparent to-cyberPurple/3 pointer-events-none" />

      {/* ============ HEADER ============ */}
      <div className="relative z-10 flex items-center justify-between px-6 py-4 bg-black/30 backdrop-blur-xl border-b border-white/5 flex-shrink-0">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full bg-accentTeal animate-pulse" />
            <span className="text-white font-bold text-base">Conference Call</span>
          </div>
          <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10">
            <Users size={13} className="text-accentTeal" />
            <span className="text-xs text-gray-300 font-medium">{participantCount} participant{participantCount !== 1 ? 's' : ''}</span>
          </div>
          <span className="text-xs font-mono text-gray-500 tabular-nums">{formatTime(callDuration)}</span>
        </div>

        <div className="flex items-center gap-2">
          {conferenceCallType === 'video' && (
            <button
              onClick={toggleScreenShare}
              title={isScreenSharing ? 'Stop Screen Share' : 'Share Screen'}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium transition-all ${
                isScreenSharing
                  ? 'bg-accentTeal text-slate-900 shadow-lg shadow-accentTeal/20'
                  : 'bg-white/5 border border-white/10 text-gray-300 hover:text-white hover:bg-white/10'
              }`}
            >
              {isScreenSharing ? <MonitorOff size={15} /> : <MonitorUp size={15} />}
              <span className="hidden sm:inline">{isScreenSharing ? 'Stop Share' : 'Share Screen'}</span>
            </button>
          )}
          <button
            onClick={() => setIsMinimized(true)}
            className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-gray-400 hover:text-white hover:bg-white/10 transition-all"
          >
            <Minimize2 size={16} />
          </button>
        </div>
      </div>

      {/* ============ VIDEO GRID ============ */}
      <div className="relative flex-1 p-4 overflow-hidden">
        {pinnedParticipant !== null ? (
          // Pinned layout: large main + small strip
          <div className="h-full flex gap-3">
            {/* Large pinned view */}
            <div className="flex-1 min-w-0">
              {pinnedParticipant === 'local' ? (
                <LocalTile
                  stream={localStream}
                  displayName={user?.displayName || user?.username || 'You'}
                  avatarUrl={user?.avatarUrl}
                  isMuted={isMuted}
                  isCameraOff={isCameraOff}
                  isScreenSharing={isScreenSharing}
                  isPinned
                  onPin={() => setPinnedUserId(null)}
                  isLarge
                />
              ) : (
                <PeerTile
                  peer={peers.get(pinnedParticipant as number)!}
                  isPinned
                  onPin={() => setPinnedUserId(null)}
                  isLarge
                />
              )}
            </div>

            {/* Right strip for others */}
            <div className="w-48 flex flex-col gap-3 overflow-y-auto custom-scrollbar">
              {allParticipantIds
                .filter((id) => id !== pinnedParticipant)
                .map((id) => (
                  id === 'local' ? (
                    <LocalTile
                      key="local"
                      stream={localStream}
                      displayName={user?.displayName || user?.username || 'You'}
                      avatarUrl={user?.avatarUrl}
                      isMuted={isMuted}
                      isCameraOff={isCameraOff}
                      isScreenSharing={isScreenSharing}
                      isPinned={false}
                      onPin={() => setPinnedUserId('local')}
                    />
                  ) : (
                    <PeerTile
                      key={id as number}
                      peer={peers.get(id as number)!}
                      isPinned={false}
                      onPin={() => setPinnedUserId(id as number)}
                    />
                  )
                ))}
            </div>
          </div>
        ) : (
          // Grid layout
          <div
            className={`h-full grid gap-3 auto-rows-fr ${getGridStyle(allParticipantIds.length)}`}
          >
            {/* Local tile */}
            <LocalTile
              stream={localStream}
              displayName={user?.displayName || user?.username || 'You'}
              avatarUrl={user?.avatarUrl}
              isMuted={isMuted}
              isCameraOff={isCameraOff}
              isScreenSharing={isScreenSharing}
              isPinned={false}
              onPin={() => setPinnedUserId('local')}
            />

            {/* Remote peer tiles */}
            {Array.from(peers.values()).map((peer) => (
              <PeerTile
                key={peer.userId}
                peer={peer}
                isPinned={false}
                onPin={() => setPinnedUserId(peer.userId)}
              />
            ))}

            {/* Empty waiting tile when alone */}
            {peers.size === 0 && (
              <div className="rounded-2xl border border-dashed border-white/10 flex flex-col items-center justify-center text-gray-600 bg-white/[0.01] min-h-[160px]">
                <Users size={32} className="mb-2 opacity-30" />
                <p className="text-sm">Waiting for others to join…</p>
                <p className="text-xs mt-1 opacity-60">Share the room link to invite</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ============ CONTROL BAR ============ */}
      <div className="relative z-10 flex items-center justify-center py-5 px-6 bg-black/30 backdrop-blur-xl border-t border-white/5 flex-shrink-0">
        <div className="flex items-center gap-4 px-6 py-3 bg-white/[0.04] border border-white/10 rounded-2xl backdrop-blur-xl shadow-2xl">
          {/* Mute */}
          <button
            onClick={toggleMute}
            title={isMuted ? 'Unmute' : 'Mute'}
            className={`p-3.5 rounded-2xl transition-all ${
              isMuted
                ? 'bg-red-500 text-white shadow-lg shadow-red-500/20 hover:bg-red-600'
                : 'bg-white/5 border border-white/10 text-white hover:bg-white/10'
            }`}
          >
            {isMuted ? <MicOff size={20} /> : <Mic size={20} />}
          </button>

          {/* Camera */}
          {conferenceCallType === 'video' && (
            <button
              onClick={toggleCamera}
              title={isCameraOff ? 'Turn Camera On' : 'Turn Camera Off'}
              className={`p-3.5 rounded-2xl transition-all ${
                isCameraOff
                  ? 'bg-red-500 text-white shadow-lg shadow-red-500/20 hover:bg-red-600'
                  : 'bg-white/5 border border-white/10 text-white hover:bg-white/10'
              }`}
            >
              {isCameraOff ? <VideoOff size={20} /> : <Video size={20} />}
            </button>
          )}

          {/* Screen share (inline in control bar for audio calls) */}
          {conferenceCallType === 'video' && (
            <button
              onClick={toggleScreenShare}
              title={isScreenSharing ? 'Stop Screen Share' : 'Share Screen'}
              className={`p-3.5 rounded-2xl transition-all ${
                isScreenSharing
                  ? 'bg-accentTeal text-slate-900 shadow-lg shadow-accentTeal/20 hover:bg-emerald-400'
                  : 'bg-white/5 border border-white/10 text-white hover:bg-white/10'
              }`}
            >
              <ScreenShare size={20} />
            </button>
          )}

          {/* Divider */}
          <div className="w-px h-8 bg-white/10" />

          {/* Leave */}
          <button
            onClick={handleLeave}
            title="Leave Conference"
            className="p-3.5 bg-red-600 hover:bg-red-700 text-white rounded-2xl transition-all hover:scale-105 active:scale-95 shadow-lg shadow-red-600/20 flex items-center gap-2"
          >
            <PhoneOff size={20} />
            <span className="text-sm font-semibold hidden sm:inline">Leave</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConferenceCall;
