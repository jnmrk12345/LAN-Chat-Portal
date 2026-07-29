import React from 'react';
import { useSocket } from '../contexts/SocketContext';
import { Phone, PhoneOff, Video } from 'lucide-react';

export const IncomingCall: React.FC = () => {
  const { incomingCall, setIncomingCall, emitCallResponse, setActiveCallRoomId } = useSocket();

  if (!incomingCall) return null;

  const { caller, roomId, callType, roomName } = incomingCall;

  const handleAccept = () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      alert("Calling is only supported in secure contexts (HTTPS or localhost) and requires camera/microphone access. If you are accessing this site via a LAN IP, please use localhost or configure HTTPS.");
      return;
    }
    console.log(`Accepting call in room ${roomId}`);
    emitCallResponse(roomId, true);
    setActiveCallRoomId(roomId);
    setIncomingCall(null);
  };

  const handleDecline = () => {
    console.log(`Declining call in room ${roomId}`);
    emitCallResponse(roomId, false);
    setIncomingCall(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 select-none">
      <div className="bg-[#121235]/95 border border-white/10 rounded-3xl p-8 max-w-sm w-full shadow-2xl flex flex-col items-center relative overflow-hidden">
        {/* Pulsing Ringtone Background Rings */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-48 h-48 rounded-full border border-accentTeal/20 animate-ping absolute duration-1000" />
          <div className="w-64 h-64 rounded-full border border-accentTeal/10 animate-ping absolute duration-1000 delay-300" />
        </div>

        {/* Caller Avatar */}
        <div className="relative z-10 mb-4">
          <div className="w-24 h-24 rounded-full bg-gradient-to-tr from-accentTeal to-emerald-400 flex items-center justify-center font-bold text-slate-900 text-3xl shadow-xl uppercase">
            {caller.displayName.substring(0, 2)}
          </div>
          <div className="absolute -bottom-1 -right-1 p-2 bg-[#0a0a1a] rounded-full border border-white/10 text-accentTeal">
            {callType === 'video' ? <Video size={18} /> : <Phone size={18} />}
          </div>
        </div>

        {/* Call Info */}
        <div className="relative z-10 text-center mb-8">
          <h3 className="text-xl font-bold text-white mb-1">{caller.displayName}</h3>
          <p className="text-xs text-accentTeal font-medium tracking-wider uppercase mb-2">
            Incoming {callType} Call
          </p>
          <p className="text-xs text-gray-500 max-w-[200px] truncate mx-auto">
            via {roomName}
          </p>
        </div>

        {/* Accept/Decline Controls */}
        <div className="relative z-10 flex gap-6 w-full px-4">
          <button
            onClick={handleDecline}
            className="flex-1 py-3 bg-red-500/20 hover:bg-red-500/30 text-red-400 border border-red-500/30 hover:border-red-500/50 rounded-2xl flex items-center justify-center gap-2 font-medium transition-all hover:scale-105 active:scale-95"
          >
            <PhoneOff size={18} />
            Decline
          </button>
          <button
            onClick={handleAccept}
            className="flex-1 py-3 bg-accentTeal hover:bg-emerald-400 text-slate-900 rounded-2xl flex items-center justify-center gap-2 font-semibold transition-all hover:scale-105 active:scale-95 shadow-lg shadow-accentTeal/10"
          >
            <Phone size={18} />
            Accept
          </button>
        </div>
      </div>
    </div>
  );
};

export default IncomingCall;
