import React from 'react';
import { useSocket } from '../contexts/SocketContext';
import { Phone, PhoneOff, Video, Users } from 'lucide-react';

/**
 * ConferenceInviteToast
 * Shows a floating banner when there's an active conference in a room
 * the current user hasn't joined yet. They can click "Join" to enter
 * or "Dismiss" to hide the invite.
 */
export const ConferenceInviteToast: React.FC = () => {
  const {
    conferenceInvite,
    setConferenceInvite,
    setActiveConferenceRoomId,
    setConferenceCallType,
    activeConferenceRoomId,
  } = useSocket();

  if (!conferenceInvite) return null;
  // Don't show if already in a conference
  if (activeConferenceRoomId) return null;

  const { roomId, callType, roomName, initiator, participantCount } = conferenceInvite;

  const handleJoin = () => {
    setConferenceCallType(callType);
    setActiveConferenceRoomId(roomId);
    setConferenceInvite(null);
  };

  const handleDismiss = () => {
    setConferenceInvite(null);
  };

  return (
    <div className="fixed top-5 left-1/2 -translate-x-1/2 z-[60] w-full max-w-sm px-4 animate-in slide-in-from-top-2 duration-300">
      <div className="bg-[#0c0c24]/96 border border-white/10 rounded-2xl shadow-2xl backdrop-blur-xl overflow-hidden">
        {/* Teal accent line */}
        <div className="h-0.5 w-full bg-gradient-to-r from-accentTeal to-cyberBlue" />

        <div className="p-4">
          {/* Header row */}
          <div className="flex items-start gap-3 mb-4">
            {/* Avatar */}
            <div className="relative flex-shrink-0">
              {initiator.avatarUrl ? (
                <img
                  src={initiator.avatarUrl}
                  alt={initiator.displayName}
                  className="w-12 h-12 rounded-full object-cover border border-white/10"
                />
              ) : (
                <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-accentTeal to-cyberBlue flex items-center justify-center font-bold text-slate-900 text-lg uppercase">
                  {initiator.displayName.substring(0, 2)}
                </div>
              )}
              {/* Call type badge */}
              <div className="absolute -bottom-1 -right-1 p-1 bg-[#0a0a1a] rounded-full border border-white/10 text-accentTeal">
                {callType === 'video' ? <Video size={10} /> : <Phone size={10} />}
              </div>
            </div>

            <div className="flex-1 min-w-0">
              <p className="text-white font-semibold text-sm leading-tight truncate">
                {initiator.displayName}
              </p>
              <p className="text-xs text-accentTeal font-medium mt-0.5 uppercase tracking-wide">
                {callType === 'video' ? 'Video' : 'Voice'} Conference
              </p>
              <p className="text-xs text-gray-500 mt-0.5 truncate">in {roomName}</p>
            </div>
          </div>

          {/* Participants count */}
          <div className="flex items-center gap-2 mb-4 px-3 py-2 rounded-xl bg-white/[0.03] border border-white/5">
            <Users size={13} className="text-accentTeal flex-shrink-0" />
            <span className="text-xs text-gray-300">
              <span className="text-white font-semibold">{participantCount}</span>{' '}
              participant{participantCount !== 1 ? 's' : ''} in the call
            </span>
            <span className="ml-auto flex gap-1">
              {Array.from({ length: Math.min(participantCount, 4) }).map((_, i) => (
                <span
                  key={i}
                  className="w-2 h-2 rounded-full bg-accentTeal/60 animate-pulse"
                  style={{ animationDelay: `${i * 150}ms` }}
                />
              ))}
            </span>
          </div>

          {/* Action buttons */}
          <div className="flex gap-3">
            <button
              onClick={handleDismiss}
              className="flex-1 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-gray-400 hover:text-white hover:bg-white/[0.08] text-sm font-medium transition-all flex items-center justify-center gap-1.5"
            >
              <PhoneOff size={15} />
              Dismiss
            </button>
            <button
              onClick={handleJoin}
              className="flex-1 py-2.5 rounded-xl bg-accentTeal hover:bg-emerald-400 text-slate-900 text-sm font-bold transition-all hover:scale-105 active:scale-95 shadow-lg shadow-accentTeal/20 flex items-center justify-center gap-1.5"
            >
              {callType === 'video' ? <Video size={15} /> : <Phone size={15} />}
              Join Call
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ConferenceInviteToast;
