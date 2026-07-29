import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useSocket } from '../contexts/SocketContext';
import { useAuth } from '../contexts/AuthContext';
import { Terminal, Shield, RefreshCw, Cpu, Activity, Clock } from 'lucide-react';

type LogEntry = { ts: string; text: string; type: 'info' | 'success' | 'warn' | 'cmd' };

function ts() {
  return new Date().toLocaleTimeString('en-US', { hour12: false });
}

const COLOR: Record<LogEntry['type'], string> = {
  info:    '#7dd3fc',  // sky-300
  success: '#4ade80',  // green-400
  warn:    '#fbbf24',  // amber-400
  cmd:     '#e879f9',  // fuchsia-400
};

export const TerminalPage: React.FC = () => {
  const { socket, clientIP } = useSocket();
  const { user } = useAuth();
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [uptime, setUptime] = useState('00:00:00');
  const [sessionStart] = useState(() => new Date());
  
  const logContainerRef = useRef<HTMLDivElement>(null);
  const bootedRef = useRef(false);

  const push = useCallback((text: string, type: LogEntry['type'] = 'info') => {
    setLogs((prev) => [...prev.slice(-150), { ts: ts(), text, type }]);
  }, []);

  // Uptime Counter
  useEffect(() => {
    const interval = setInterval(() => {
      const diff = Math.floor((Date.now() - sessionStart.getTime()) / 1000);
      const h = String(Math.floor(diff / 3600)).padStart(2, '0');
      const m = String(Math.floor((diff % 3600) / 60)).padStart(2, '0');
      const s = String(diff % 60).padStart(2, '0');
      setUptime(`${h}:${m}:${s}`);
    }, 1000);
    return () => clearInterval(interval);
  }, [sessionStart]);

  // Boot sequence
  useEffect(() => {
    if (bootedRef.current) return;
    bootedRef.current = true;
    
    push('LanChat Core v1.0 — loading kernel…', 'cmd');
    push('Loading submodules: auth, messaging, video-call, socket-transports…', 'info');
    
    if (clientIP && clientIP !== 'detecting…') {
      push(`LAN IPv4 address interface initialised: ${clientIP}`, 'success');
    }
  }, [clientIP, push]);

  // Socket status logger
  useEffect(() => {
    if (!socket) return;

    const onConnect = () => {
      push('Handshake completed: secure WebSocket tunnel established ✓', 'success');
      if (user) {
        push(`Identity verified: ${user.displayName} (@${user.username})`, 'success');
        push(`Privileges granted: ${user.isAdmin ? 'ADMINISTRATOR' : 'STANDARD_USER'}`, 'success');
      }
    };

    const onDisconnect = (reason: string) => {
      push(`Alert: Socket connection dropped (reason: ${reason})`, 'warn');
    };

    const onReconnect = (attempt: number) => {
      push(`Socket connection restored after ${attempt} retry attempt(s)`, 'success');
    };

    if (socket.connected) onConnect();

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.io.on('reconnect', onReconnect);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.io.off('reconnect', onReconnect);
    };
  }, [socket, user, push]);

  // Auto-scroll
  useEffect(() => {
    if (logContainerRef.current) {
      logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
    }
  }, [logs]);

  const isConnected = !!socket?.connected;

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[#05050f] p-6 lg:p-10 select-none overflow-hidden relative">
      <div className="absolute top-[-10%] right-[-10%] w-[40%] h-[40%] bg-gradient-radial from-accentTeal/5 to-transparent rounded-full blur-3xl pointer-events-none" />
      
      {/* Page Header */}
      <div className="flex-shrink-0 flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 z-10">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accentTeal/10 border border-accentTeal/20 text-accentTeal text-xs font-mono uppercase tracking-wider mb-2">
            <Activity size={12} className="animate-pulse" />
            System Console
          </div>
          <h2 className="text-2xl lg:text-3xl font-extrabold text-white tracking-tight">
            Network Connection <span className="bg-gradient-to-r from-accentTeal to-cyberBlue bg-clip-text text-transparent">Terminal</span>
          </h2>
          <p className="text-gray-400 text-xs mt-1">
            Real-time diagnostics and node socket events for your local workstation.
          </p>
        </div>

        {/* Action / Stats pills */}
        <div className="flex items-center gap-2 font-mono">
          <div className="flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-xl text-xs">
            <Clock size={14} className="text-amber-400" />
            <span className="text-gray-400">UPTIME:</span>
            <span className="text-white font-bold">{uptime}</span>
          </div>
          <div className="flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-xl text-xs">
            <Cpu size={14} className="text-cyberBlue" />
            <span className="text-gray-400">IP:</span>
            <span className="text-accentTeal font-bold">{clientIP}</span>
          </div>
        </div>
      </div>

      {/* Main Terminal Frame */}
      <div className="flex-1 flex flex-col bg-[#04040c]/90 border border-white/10 rounded-2xl overflow-hidden shadow-2xl relative">
        {/* Title bar */}
        <div className="flex-shrink-0 h-10 bg-white/[0.03] border-b border-white/5 flex items-center px-4 justify-between">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-rose-500/80" />
            <span className="w-3 h-3 rounded-full bg-amber-500/80" />
            <span className="w-3 h-3 rounded-full bg-emerald-500/80" />
            <span className="text-xs font-mono font-bold text-gray-400 ml-2">console@lanchat:~$</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-[10px] font-mono text-gray-500">WebSocket / Raw TLS</span>
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
              isConnected ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
            }`}>
              <span className={`w-1.5 h-1.5 rounded-full ${isConnected ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'}`} />
              {isConnected ? 'online' : 'offline'}
            </span>
          </div>
        </div>

        {/* Log Viewer Content */}
        <div ref={logContainerRef} className="flex-1 overflow-y-auto p-5 font-mono text-xs custom-scrollbar space-y-2 bg-[#030309]/95">
          {logs.map((log, i) => (
            <div key={i} className="flex items-start gap-4 leading-relaxed hover:bg-white/[0.01] py-0.5 px-1 rounded transition-colors">
              <span className="text-gray-600 select-none flex-shrink-0">{log.ts}</span>
              <span className="text-gray-500 select-none flex-shrink-0">›</span>
              <span style={{ color: COLOR[log.type] }} className="word-break-all whitespace-pre-wrap flex-1">
                {log.text}
              </span>
            </div>
          ))}
        </div>

        {/* Command Line Input Simulation (Visual only/interactive looking) */}
        <div className="flex-shrink-0 h-12 bg-white/[0.02] border-t border-white/5 flex items-center px-5 gap-3">
          <span className="text-accentTeal font-mono font-bold select-none">$</span>
          <input
            type="text"
            readOnly
            value="system --monitor --verbose"
            className="bg-transparent border-none text-gray-400 outline-none w-full font-mono text-xs select-none"
          />
          <span className="text-[10px] text-gray-600 font-mono select-none">READY</span>
        </div>
      </div>
    </div>
  );
};

export default TerminalPage;
