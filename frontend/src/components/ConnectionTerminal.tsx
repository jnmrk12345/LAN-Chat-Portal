import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useSocket } from '../contexts/SocketContext';
import { useAuth } from '../contexts/AuthContext';

// ── Types ─────────────────────────────────────────────────────────────────────

type LogEntry = { ts: string; text: string; type: 'info' | 'success' | 'warn' | 'cmd' };

function ts() {
  return new Date().toLocaleTimeString('en-US', { hour12: false });
}

const COLOR: Record<LogEntry['type'], string> = {
  info:    '#7dd3fc',
  success: '#4ade80',
  warn:    '#fbbf24',
  cmd:     '#e879f9',
};

// ── Component ──────────────────────────────────────────────────────────────────
// Rendered as a collapsible panel inside the Sidebar footer — never overlaps anything.

export const ConnectionTerminal: React.FC = () => {
  const { socket, clientIP } = useSocket();
  const { user } = useAuth();

  const [logs, setLogs] = useState<LogEntry[]>([]);
  const logPanelRef = useRef<HTMLDivElement>(null);
  const hasBootedRef = useRef(false);

  const push = useCallback((text: string, type: LogEntry['type'] = 'info') => {
    setLogs((prev) => [...prev.slice(-60), { ts: ts(), text, type }]);
  }, []);

  // Boot log once on mount
  useEffect(() => {
    if (hasBootedRef.current) return;
    hasBootedRef.current = true;
    push('LanChat v1.0 — initialising…', 'cmd');
    push('Connecting to backend socket…', 'info');
  }, [push]);

  // Log IP once it arrives from the socket
  const ipLoggedRef = useRef(false);
  useEffect(() => {
    if (!ipLoggedRef.current && clientIP && clientIP !== 'detecting…') {
      ipLoggedRef.current = true;
      push(`Your LAN IP: ${clientIP}`, 'success');
    }
  }, [clientIP, push]);

  // Track socket events
  useEffect(() => {
    if (!socket) return;

    const onConnect = () => {
      push('WebSocket connected ✓', 'success');
      if (user) push(`Authenticated as: ${user.displayName || user.username}`, 'success');
    };
    const onDisconnect = (reason: string) => push(`Disconnected — ${reason}`, 'warn');
    const onReconnect  = (attempt: number) => push(`Reconnected after ${attempt} attempt(s)`, 'success');

    if (socket.connected) onConnect();

    socket.on('connect',    onConnect);
    socket.on('disconnect', onDisconnect);
    socket.io.on('reconnect', onReconnect);

    return () => {
      socket.off('connect',    onConnect);
      socket.off('disconnect', onDisconnect);
      socket.io.off('reconnect', onReconnect);
    };
  }, [socket, user, push]);

  // Auto-scroll — use scrollTop to avoid scrolling the whole page
  useEffect(() => {
    if (logPanelRef.current) {
      logPanelRef.current.scrollTop = logPanelRef.current.scrollHeight;
    }
  }, [logs]);

  const isConnected = !!socket?.connected;

  return (
    <div
      style={{
        borderTop: '1px solid rgba(0,245,200,0.10)',
        background: 'rgba(5,5,18,0.6)',
        flexShrink: 0,
        fontFamily: '"JetBrains Mono","Fira Code",monospace',
        fontSize: '10px',
      }}
    >
      {/* ── Header row (always visible) ── */}
      <div
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '7px 14px',
          color: '#00f5c8',
          textAlign: 'left',
          userSelect: 'none',
        }}
      >
        {/* Status dot */}
        <span
          style={{
            width: 6, height: 6, borderRadius: '50%', flexShrink: 0,
            background: isConnected ? '#4ade80' : '#6b7280',
            boxShadow: isConnected ? '0 0 6px #4ade80' : 'none',
            animation: isConnected ? 'ct-blink 2s ease-in-out infinite' : 'none',
          }}
        />

        <span style={{ fontWeight: 700, fontSize: 9, letterSpacing: '0.08em', color: '#00f5c8', flex: 1 }}>
          TERMINAL LOGS
        </span>

        {/* IP pill — always shown */}
        <span
          style={{
            fontSize: 9,
            color: clientIP === 'detecting…' ? '#6b7280' : '#00f5c8',
            background: 'rgba(0,245,200,0.06)',
            border: '1px solid rgba(0,245,200,0.15)',
            borderRadius: 4,
            padding: '1px 6px',
            fontWeight: 600,
            letterSpacing: '0.03em',
          }}
        >
          {clientIP}
        </span>
      </div>

      {/* ── Log panel ── */}
      <div
        ref={logPanelRef}
        style={{
          maxHeight: 120,
          overflowY: 'auto',
          padding: '4px 14px 8px',
          scrollbarWidth: 'thin',
          scrollbarColor: 'rgba(0,245,200,0.15) transparent',
          borderTop: '1px solid rgba(0,245,200,0.07)',
        }}
      >
        {logs.map((entry, i) => (
          <div key={i} style={{ display: 'flex', gap: 6, lineHeight: 1.65 }}>
            <span style={{ color: '#1f2937', flexShrink: 0 }}>{entry.ts}</span>
            <span style={{ color: entry.type === 'cmd' ? '#e879f9' : '#374151', flexShrink: 0 }}>
              {entry.type === 'cmd' ? '$' : '›'}
            </span>
            <span style={{ color: COLOR[entry.type], wordBreak: 'break-all' }}>{entry.text}</span>
          </div>
        ))}
      </div>

      <style>{`
        @keyframes ct-blink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.35; }
        }
      `}</style>
    </div>
  );
};

export default ConnectionTerminal;
