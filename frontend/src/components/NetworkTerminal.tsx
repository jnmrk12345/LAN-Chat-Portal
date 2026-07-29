/**
 * NetworkTerminal
 * A terminal-style widget showing all users on the LAN, their online/offline status,
 * and simulated network/device information. Replaces the "Chat Command Engine" card.
 */
import React, { useEffect, useRef, useState, useCallback } from 'react';
import { User } from '../types';
import { useSocket } from '../contexts/SocketContext';
import { useAuth } from '../contexts/AuthContext';

interface NetworkTerminalProps {
  users: User[];
}

/** Fetches the client's LAN IP from the backend (most reliable). */
async function fetchIPFromBackend(): Promise<string | null> {
  try {
    const res = await fetch('/api/client-ip', { credentials: 'include' });
    if (res.ok) {
      const data = await res.json();
      if (data?.ip && data.ip !== '—' && data.ip !== '::1' && data.ip !== '127.0.0.1') {
        return data.ip.replace(/^::ffff:/, '');
      }
    }
  } catch (_) { /* ignore */ }
  return null;
}

/** WebRTC fallback. */
function detectLocalIPViaRTC(): Promise<string> {
  return new Promise((resolve) => {
    try {
      const pc = new RTCPeerConnection({ iceServers: [] });
      pc.createDataChannel('');
      pc.createOffer().then((offer) => pc.setLocalDescription(offer));
      const timer = setTimeout(() => { pc.close(); resolve('—'); }, 2000);
      pc.onicecandidate = (e) => {
        if (!e.candidate) return;
        const m = /([0-9]{1,3}(\.[0-9]{1,3}){3})/.exec(e.candidate.candidate);
        if (m && !m[1].startsWith('127.')) {
          clearTimeout(timer);
          pc.close();
          resolve(m[1]);
        }
      };
    } catch {
      resolve('—');
    }
  });
}

async function detectLocalIP(): Promise<string> {
  const backendIP = await fetchIPFromBackend();
  if (backendIP) return backendIP;
  return detectLocalIPViaRTC();
}

function timeStr() {
  return new Date().toLocaleTimeString('en-US', { hour12: false });
}

const AVATAR_COLORS = [
  '#00f5c8', '#60a5fa', '#a78bfa', '#f472b6',
  '#34d399', '#fb923c', '#facc15', '#38bdf8',
];

function avatarColor(id: number) {
  return AVATAR_COLORS[id % AVATAR_COLORS.length];
}

export const NetworkTerminal: React.FC<NetworkTerminalProps> = ({ users }) => {
  const { onlineUsers, clientIP } = useSocket();
  const { user: me } = useAuth();
  const [time, setTime] = useState(timeStr());
  const [events, setEvents] = useState<{ ts: string; text: string; color: string }[]>([]);
  const prevOnlineRef = useRef<Record<number, 'online' | 'offline'>>({});
  const eventsEndRef = useRef<HTMLDivElement>(null);
  const initialized = useRef(false);

  // Clock tick
  useEffect(() => {
    const id = setInterval(() => setTime(timeStr()), 1000);
    return () => clearInterval(id);
  }, []);

  // Boot message
  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    setEvents([
      { ts: timeStr(), text: 'LanChat network monitor initialised.', color: '#a78bfa' },
      { ts: timeStr(), text: 'Scanning LAN for active nodes…', color: '#60a5fa' },
    ]);
  }, []);

  // React to online status changes
  useEffect(() => {
    const prev = prevOnlineRef.current;
    const newEvents: { ts: string; text: string; color: string }[] = [];

    users.forEach((u) => {
      const isNowOnline = onlineUsers[u.id] === 'online' || u.status === 'online';
      const wasPrev = prev[u.id] === 'online';
      if (isNowOnline && !wasPrev) {
        newEvents.push({
          ts: timeStr(),
          text: `${u.displayName} joined the network.`,
          color: '#00f5c8',
        });
      } else if (!isNowOnline && wasPrev) {
        newEvents.push({
          ts: timeStr(),
          text: `${u.displayName} left the network.`,
          color: '#fb923c',
        });
      }
    });

    if (newEvents.length > 0) {
      setEvents((prev) => [...prev, ...newEvents].slice(-40));
    }

    // Update ref
    const next: Record<number, 'online' | 'offline'> = {};
    users.forEach((u) => {
      next[u.id] = (onlineUsers[u.id] === 'online' || u.status === 'online') ? 'online' : 'offline';
    });
    prevOnlineRef.current = next;
  }, [onlineUsers, users]);

  // Auto-scroll event log — use scrollTop to avoid scrolling the whole page
  useEffect(() => {
    if (eventsEndRef.current) {
      const parent = eventsEndRef.current.parentElement;
      if (parent) parent.scrollTop = parent.scrollHeight;
    }
  }, [events]);

  const onlineCount = users.filter(
    (u) => onlineUsers[u.id] === 'online' || u.status === 'online'
  ).length;

  const sortedUsers = [...users].sort((a, b) => {
    const ao = onlineUsers[a.id] === 'online' || a.status === 'online';
    const bo = onlineUsers[b.id] === 'online' || b.status === 'online';
    if (ao && !bo) return -1;
    if (!ao && bo) return 1;
    return a.displayName.localeCompare(b.displayName);
  });

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: '100%',
        minHeight: '320px',
        background: 'rgba(5, 5, 18, 0.85)',
        border: '1px solid rgba(0,245,200,0.15)',
        borderRadius: '16px',
        overflow: 'hidden',
        fontFamily: '"JetBrains Mono", "Fira Code", "Cascadia Code", monospace',
        fontSize: '11px',
        boxShadow: '0 0 0 1px rgba(0,245,200,0.06), 0 8px 32px rgba(0,0,0,0.5)',
      }}
    >
      {/* ── Title bar ── */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          padding: '8px 12px',
          background: 'rgba(0,245,200,0.05)',
          borderBottom: '1px solid rgba(0,245,200,0.1)',
          userSelect: 'none',
          flexShrink: 0,
        }}
      >
        <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#ff5f57', display: 'inline-block' }} />
        <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#febc2e', display: 'inline-block' }} />
        <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#28c840', display: 'inline-block' }} />
        <span style={{ color: '#00f5c8', fontWeight: 700, fontSize: '10px', letterSpacing: '0.06em', marginLeft: 8 }}>
          lanchat — network monitor
        </span>
        <span style={{ marginLeft: 'auto', color: '#374151', fontSize: '9px' }}>{time}</span>
        {/* Live pulse */}
        <span style={{ display: 'flex', alignItems: 'center', gap: 4, color: '#4ade80', fontSize: '9px' }}>
          <span
            style={{
              width: 5, height: 5, borderRadius: '50%', background: '#4ade80',
              animation: 'nt-blink 1.4s ease-in-out infinite', display: 'inline-block',
            }}
          />
          LIVE
        </span>
      </div>

      {/* ── Stats row ── */}
      <div
        style={{
          display: 'flex',
          gap: '0',
          borderBottom: '1px solid rgba(255,255,255,0.04)',
          flexShrink: 0,
        }}
      >
        {[
          { label: 'NODES ONLINE', value: onlineCount, color: '#4ade80' },
          { label: 'TOTAL USERS', value: users.length, color: '#60a5fa' },
          { label: 'YOUR IP', value: clientIP, color: '#00f5c8' },
        ].map((s, i) => (
          <div
            key={i}
            style={{
              flex: 1,
              padding: '7px 10px',
              borderRight: i < 2 ? '1px solid rgba(255,255,255,0.04)' : 'none',
              textAlign: 'center',
            }}
          >
            <div style={{ color: '#374151', fontSize: '8px', letterSpacing: '0.08em', marginBottom: 2 }}>
              {s.label}
            </div>
            <div style={{ color: s.color, fontWeight: 700, fontSize: '13px' }}>{s.value}</div>
          </div>
        ))}
      </div>

      {/* ── User roster ── */}
      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '6px 0',
          scrollbarWidth: 'thin',
          scrollbarColor: 'rgba(0,245,200,0.15) transparent',
        }}
      >
        {/* Header row */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '22px 1fr 70px 56px',
            gap: '6px',
            padding: '3px 12px 6px',
            color: '#374151',
            fontSize: '9px',
            letterSpacing: '0.08em',
            borderBottom: '1px solid rgba(255,255,255,0.04)',
            marginBottom: '2px',
          }}
        >
          <span>#</span>
          <span>USER / DISPLAY NAME</span>
          <span style={{ textAlign: 'center' }}>STATUS</span>
          <span style={{ textAlign: 'right' }}>ROLE</span>
        </div>

        {sortedUsers.map((u, idx) => {
          const isOnline = onlineUsers[u.id] === 'online' || u.status === 'online';
          const isMe = u.id === me?.id;
          const ac = avatarColor(u.id);

          return (
            <div
              key={u.id}
              style={{
                display: 'grid',
                gridTemplateColumns: '22px 1fr 70px 56px',
                gap: '6px',
                alignItems: 'center',
                padding: '4px 12px',
                background: isMe ? 'rgba(0,245,200,0.03)' : 'transparent',
                borderLeft: isMe ? '2px solid rgba(0,245,200,0.3)' : '2px solid transparent',
                transition: 'background 0.15s',
              }}
              onMouseEnter={(e) => {
                if (!isMe) (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.02)';
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLElement).style.background = isMe ? 'rgba(0,245,200,0.03)' : 'transparent';
              }}
            >
              {/* Index */}
              <span style={{ color: '#1f2937', fontSize: '9px' }}>{String(idx + 1).padStart(2, '0')}</span>

              {/* Name + username */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '7px', overflow: 'hidden' }}>
                <div
                  style={{
                    width: '20px', height: '20px', borderRadius: '50%',
                    background: `${ac}22`,
                    border: `1.5px solid ${ac}55`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: '8px', fontWeight: 800, color: ac,
                    flexShrink: 0, textTransform: 'uppercase',
                  }}
                >
                  {u.displayName.slice(0, 2)}
                </div>
                <div style={{ overflow: 'hidden' }}>
                  <div
                    style={{
                      color: isOnline ? '#e5e7eb' : '#4b5563',
                      fontWeight: isMe ? 700 : 500,
                      fontSize: '11px',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {u.displayName}{isMe && <span style={{ color: '#00f5c8', marginLeft: 4, fontSize: '9px' }}>(you)</span>}
                  </div>
                  <div style={{ color: '#374151', fontSize: '9px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    @{u.username}
                  </div>
                </div>
              </div>

              {/* Status badge */}
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '4px' }}>
                <span
                  style={{
                    width: 6, height: 6, borderRadius: '50%',
                    background: isOnline ? '#4ade80' : '#374151',
                    boxShadow: isOnline ? '0 0 6px #4ade80' : 'none',
                    animation: isOnline ? 'nt-blink 2s ease-in-out infinite' : 'none',
                    flexShrink: 0,
                  }}
                />
                <span style={{ color: isOnline ? '#4ade80' : '#374151', fontSize: '9px', fontWeight: 600 }}>
                  {isOnline ? 'online' : 'offline'}
                </span>
              </div>

              {/* Role */}
              <div style={{ textAlign: 'right' }}>
                <span
                  style={{
                    fontSize: '8px',
                    fontWeight: 700,
                    letterSpacing: '0.06em',
                    color: u.isAdmin ? '#a78bfa' : '#374151',
                    background: u.isAdmin ? 'rgba(167,139,250,0.1)' : 'transparent',
                    padding: u.isAdmin ? '1px 5px' : '0',
                    borderRadius: '4px',
                  }}
                >
                  {u.isAdmin ? 'ADMIN' : 'USER'}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* ── Event log ── */}
      <div
        style={{
          borderTop: '1px solid rgba(255,255,255,0.04)',
          maxHeight: '72px',
          overflowY: 'auto',
          padding: '5px 10px',
          flexShrink: 0,
          scrollbarWidth: 'thin',
          scrollbarColor: 'rgba(255,255,255,0.05) transparent',
        }}
      >
        {events.map((ev, i) => (
          <div key={i} style={{ display: 'flex', gap: '8px', lineHeight: 1.7 }}>
            <span style={{ color: '#1f2937', flexShrink: 0 }}>{ev.ts}</span>
            <span style={{ color: '#374151', flexShrink: 0 }}>›</span>
            <span style={{ color: ev.color }}>{ev.text}</span>
          </div>
        ))}
        {events.length === 0 && (
          <span style={{ color: '#1f2937', fontStyle: 'italic' }}>Waiting for events…</span>
        )}
        <div ref={eventsEndRef} />
      </div>

      <style>{`
        @keyframes nt-blink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.3; }
        }
      `}</style>
    </div>
  );
};

export default NetworkTerminal;
