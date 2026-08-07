import React, { useEffect, useState, useRef, useCallback } from 'react';
import { adminAPI } from '../services/api';
import { AdminStats, User, Room } from '../types';
import {
  Users, MessageSquare, Shield, Trash2, Activity, ArrowLeft,
  X, ChevronDown, File, Network, Server, Wifi, Globe, Database,
  Cpu, HardDrive, Clock, RefreshCw, Terminal, Radio, Info,
  Edit3, Loader2, XCircle,
} from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useSocket } from '../contexts/SocketContext';
import { useAuth } from '../contexts/AuthContext';
import ConfirmDialog, { useConfirm } from './ConfirmDialog';

// ── Network Monitor sub-component ──────────────────────────────────────────
const AVATAR_COLORS = [
  '#00f5c8','#60a5fa','#a78bfa','#f472b6',
  '#34d399','#fb923c','#facc15','#38bdf8',
];
function avatarColor(id: number) { return AVATAR_COLORS[id % AVATAR_COLORS.length]; }
function fmtUptime(s: number) {
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  return d > 0 ? `${d}d ${h}h ${m}m` : h > 0 ? `${h}h ${m}m` : `${m}m`;
}

interface NetworkInfo {
  server: {
    hostname: string; platform: string; arch: string; uptimeSeconds: number;
    totalMemoryMB: number; freeMemoryMB: number; cpus: number;
    dnsServers: string[];
    nics: { name: string; address: string; family: string; internal: boolean; mac: string }[];
  };
  users: any[];
  summary: { onlineCount: number; totalCount: number; offlineCount: number };
}

type NMLog = { ts: string; text: string; color: string };
function nmTs() { return new Date().toLocaleTimeString('en-US', { hour12: false }); }

const NetworkMonitorTab: React.FC = () => {
  const { onlineUsers, socket } = useSocket();
  const { user: me } = useAuth();
  const [netInfo, setNetInfo] = useState<NetworkInfo | null>(null);
  const [loadingNet, setLoadingNet] = useState(true);
  const [logs, setLogs] = useState<NMLog[]>([]);
  const [clock, setClock] = useState(nmTs());
  const [refreshing, setRefreshing] = useState(false);
  const [activeNMTab, setActiveNMTab] = useState<'users' | 'server' | 'nics' | 'dns'>('users');
  const logRef = useRef<HTMLDivElement>(null);
  const prevOnlineRef = useRef<Record<number, 'online' | 'offline'>>({});
  const bootedRef = useRef(false);

  const push = useCallback((text: string, color = '#7dd3fc') => {
    setLogs(prev => [...prev.slice(-60), { ts: nmTs(), text, color }]);
  }, []);

  useEffect(() => { const id = setInterval(() => setClock(nmTs()), 1000); return () => clearInterval(id); }, []);

  const fetchNet = useCallback(async (silent = false) => {
    if (!silent) setLoadingNet(true);
    else setRefreshing(true);
    try {
      const res = await adminAPI.getNetworkInfo();
      setNetInfo(res.data);
      if (!bootedRef.current) {
        bootedRef.current = true;
        push('LanChat Admin — network monitor initialised.', '#a78bfa');
        push(`Server: ${res.data.server.hostname} (${res.data.server.platform}/${res.data.server.arch})`, '#60a5fa');
        push(`NICs detected: ${res.data.server.nics.filter((n: any) => !n.internal).length} external interface(s)`, '#00f5c8');
        push(`DNS servers: ${res.data.server.dnsServers.join(', ')}`, '#7dd3fc');
        push(`Users in database: ${res.data.summary.totalCount} total, ${res.data.summary.onlineCount} online`, '#4ade80');
      }
    } catch {
      push('Failed to fetch network info from server.', '#f87171');
    } finally {
      setLoadingNet(false);
      setRefreshing(false);
    }
  }, [push]);

  useEffect(() => { fetchNet(); }, [fetchNet]);

  // Live socket events → event log
  useEffect(() => {
    if (!socket) return;
    const onConnect    = () => push('Admin socket reconnected to server.', '#4ade80');
    const onDisconnect = (r: string) => push(`Socket disconnected — ${r}`, '#f87171');
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    return () => { socket.off('connect', onConnect); socket.off('disconnect', onDisconnect); };
  }, [socket, push]);

  // Track online/offline changes from socket
  useEffect(() => {
    if (!netInfo) return;
    const prev = prevOnlineRef.current;
    netInfo.users.forEach((u: any) => {
      const isNow = onlineUsers[u.id] === 'online' || u.status === 'online';
      const was   = prev[u.id] === 'online';
      const name  = u.displayName || u.username;
      if (isNow && !was) push(`${name} (@${u.username}) connected to network.`, '#00f5c8');
      else if (!isNow && was) push(`${name} (@${u.username}) disconnected.`, '#fb923c');
    });
    const next: Record<number, 'online' | 'offline'> = {};
    netInfo.users.forEach((u: any) => { next[u.id] = (onlineUsers[u.id] === 'online' || u.status === 'online') ? 'online' : 'offline'; });
    prevOnlineRef.current = next;
  }, [onlineUsers, netInfo, push]);

  useEffect(() => { if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight; }, [logs]);

  const termFont = '"JetBrains Mono", "Fira Code", monospace';
  const borderColor = 'rgba(0,245,200,0.12)';
  const bgDark = 'rgba(3,3,15,0.95)';

  const liveUsers = netInfo?.users.map(u => ({
    ...u,
    isOnline: onlineUsers[u.id] === 'online' || u.status === 'online',
  })).sort((a, b) => {
    const onlineDiff = (b.isOnline ? 1 : 0) - (a.isOnline ? 1 : 0);
    if (onlineDiff !== 0) return onlineDiff;
    const nameA = a.displayName || a.username || '';
    const nameB = b.displayName || b.username || '';
    return nameA.localeCompare(nameB);
  }) || [];

  const onlineCount = liveUsers.filter(u => u.isOnline).length;

  return (
    <div style={{ fontFamily: termFont, display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* ── Master terminal frame ── */}
      <div style={{ background: bgDark, border: `1px solid ${borderColor}`, borderRadius: 16, overflow: 'hidden', boxShadow: '0 0 0 1px rgba(0,245,200,0.05), 0 16px 48px rgba(0,0,0,0.6)' }}>
        {/* Title bar */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '10px 16px', background: 'rgba(0,245,200,0.04)', borderBottom: `1px solid ${borderColor}`, userSelect: 'none' }}>
          <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#ff5f57', display: 'inline-block' }} />
          <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#febc2e', display: 'inline-block' }} />
          <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#28c840', display: 'inline-block' }} />
          <span style={{ color: '#00f5c8', fontWeight: 700, fontSize: 11, letterSpacing: '0.06em', marginLeft: 10 }}>lanchat — admin network monitor</span>
          <span style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              onClick={() => fetchNet(true)}
              disabled={refreshing}
              style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: refreshing ? '#374151' : '#00f5c8', padding: 0, display: 'flex', alignItems: 'center', gap: 4, fontSize: 10 }}
            >
              <RefreshCw size={11} style={{ animation: refreshing ? 'spin 1s linear infinite' : 'none' }} />
              {refreshing ? 'refreshing…' : 'refresh'}
            </button>
            <span style={{ color: '#374151', fontSize: 10 }}>{clock}</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 4, color: '#4ade80', fontSize: 10 }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#4ade80', display: 'inline-block', animation: 'nt-blink 1.4s ease-in-out infinite' }} />
              LIVE
            </span>
          </span>
        </div>

        {/* Stats bar */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', borderBottom: `1px solid rgba(255,255,255,0.04)` }}>
          {[
            { label: 'NODES ONLINE',  value: onlineCount,                                   color: '#4ade80' },
            { label: 'TOTAL USERS',   value: netInfo?.summary.totalCount ?? '—',            color: '#60a5fa' },
            { label: 'SERVER HOST',   value: netInfo?.server.hostname ?? '—',               color: '#00f5c8' },
            { label: 'DNS SERVERS',   value: netInfo?.server.dnsServers.length ?? '—',     color: '#a78bfa' },
            { label: 'SERVER UPTIME', value: netInfo ? fmtUptime(netInfo.server.uptimeSeconds) : '—', color: '#fbbf24' },
            { label: 'RAM FREE',      value: netInfo ? `${netInfo.server.freeMemoryMB} MB` : '—',    color: '#fb923c' },
          ].map((s, i) => (
            <div key={i} style={{ padding: '9px 10px', borderRight: i < 5 ? '1px solid rgba(255,255,255,0.04)' : 'none', textAlign: 'center' }}>
              <div style={{ color: '#374151', fontSize: 8, letterSpacing: '0.08em', marginBottom: 3 }}>{s.label}</div>
              <div style={{ color: s.color, fontWeight: 700, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.value}</div>
            </div>
          ))}
        </div>

        {/* Sub-tabs */}
        <div style={{ display: 'flex', borderBottom: `1px solid ${borderColor}`, background: 'rgba(0,0,0,0.3)' }}>
          {([
            { key: 'users',  label: 'User Roster',       icon: <Users size={11} /> },
            { key: 'server', label: 'Server Info',       icon: <Server size={11} /> },
            { key: 'nics',   label: 'Network Interfaces', icon: <Network size={11} /> },
            { key: 'dns',    label: 'DNS & Events',       icon: <Globe size={11} /> },
          ] as const).map(t => (
            <button
              key={t.key}
              onClick={() => setActiveNMTab(t.key)}
              style={{
                display: 'flex', alignItems: 'center', gap: 5,
                padding: '8px 14px', fontSize: 10, fontWeight: 700, letterSpacing: '0.06em',
                background: activeNMTab === t.key ? 'rgba(0,245,200,0.06)' : 'transparent',
                color: activeNMTab === t.key ? '#00f5c8' : '#374151',
                border: 'none', borderBottom: activeNMTab === t.key ? '2px solid #00f5c8' : '2px solid transparent',
                cursor: 'pointer', userSelect: 'none', fontFamily: termFont, transition: 'all 0.15s',
              }}
            >
              {t.icon} {t.label.toUpperCase()}
            </button>
          ))}
        </div>

        {/* Tab content */}
        {loadingNet ? (
          <div style={{ padding: 32, textAlign: 'center', color: '#374151', fontSize: 11 }}>
            <div style={{ marginBottom: 8, color: '#00f5c8' }}>Scanning network…</div>
            <div style={{ width: 120, height: 2, background: 'rgba(0,245,200,0.1)', margin: '0 auto', borderRadius: 4, overflow: 'hidden' }}>
              <div style={{ height: '100%', background: '#00f5c8', animation: 'nt-scan 1.5s ease-in-out infinite', borderRadius: 4 }} />
            </div>
          </div>
        ) : activeNMTab === 'users' ? (
          /* ── User Roster ── */
          <div style={{ overflowY: 'auto', maxHeight: 420, scrollbarWidth: 'thin', scrollbarColor: 'rgba(0,245,200,0.15) transparent' }}>
            {/* Header row */}
            <div style={{ display: 'grid', gridTemplateColumns: '28px 1.5fr 110px 80px 80px 70px 70px', gap: 6, padding: '6px 16px 8px', color: '#374151', fontSize: 9, letterSpacing: '0.08em', borderBottom: '1px solid rgba(255,255,255,0.04)', position: 'sticky', top: 0, background: bgDark }}>
              <span>#</span><span>USER</span><span>IP ADDRESS</span><span style={{ textAlign: 'center' }}>STATUS</span><span style={{ textAlign: 'center' }}>ROLE</span><span style={{ textAlign: 'right' }}>MESSAGES</span><span style={{ textAlign: 'right' }}>JOINED</span>
            </div>
            {liveUsers.map((u, idx) => {
              const ac = avatarColor(u.id);
              const isMe = u.id === me?.id;
              return (
                <div key={u.id} style={{ display: 'grid', gridTemplateColumns: '28px 1.5fr 110px 80px 80px 70px 70px', gap: 6, alignItems: 'center', padding: '5px 16px', background: isMe ? 'rgba(0,245,200,0.03)' : 'transparent', borderLeft: isMe ? '2px solid rgba(0,245,200,0.3)' : '2px solid transparent', fontSize: 11 }}>
                  <span style={{ color: '#1f2937', fontSize: 9 }}>{String(idx+1).padStart(2,'0')}</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, overflow: 'hidden' }}>
                    <div style={{ width: 22, height: 22, borderRadius: '50%', background: `${ac}22`, border: `1.5px solid ${ac}55`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 8, fontWeight: 800, color: ac, flexShrink: 0, textTransform: 'uppercase' }}>{u.displayName.slice(0,2)}</div>
                    <div style={{ overflow: 'hidden' }}>
                      <div style={{ color: u.isOnline ? '#e5e7eb' : '#4b5563', fontWeight: isMe ? 700 : 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {u.displayName}{isMe && <span style={{ color: '#00f5c8', marginLeft: 4, fontSize: 9 }}>(you)</span>}
                      </div>
                      <div style={{ color: '#374151', fontSize: 9, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>@{u.username} · {u.email}</div>
                    </div>
                  </div>
                  <span style={{ color: u.isOnline ? '#00f5c8' : '#374151', fontWeight: u.isOnline ? 700 : 400, fontFamily: termFont, fontSize: 10 }}>{u.ipAddress || '—'}</span>
                  <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 4 }}>
                    <span style={{ width: 6, height: 6, borderRadius: '50%', background: u.isOnline ? '#4ade80' : '#374151', boxShadow: u.isOnline ? '0 0 6px #4ade80' : 'none', animation: u.isOnline ? 'nt-blink 2s ease-in-out infinite' : 'none', flexShrink: 0 }} />
                    <span style={{ color: u.isOnline ? '#4ade80' : '#374151', fontSize: 9, fontWeight: 600 }}>{u.isOnline ? 'online' : 'offline'}</span>
                  </div>
                  <div style={{ textAlign: 'center' }}>
                    <span style={{ fontSize: 8, fontWeight: 700, letterSpacing: '0.06em', color: u.isAdmin ? '#a78bfa' : '#374151', background: u.isAdmin ? 'rgba(167,139,250,0.1)' : 'transparent', padding: u.isAdmin ? '1px 5px' : '0', borderRadius: 4 }}>{u.isAdmin ? 'ADMIN' : 'USER'}</span>
                  </div>
                  <div style={{ textAlign: 'right', color: '#60a5fa', fontSize: 10, fontWeight: 700 }}>{Number(u.messageCount).toLocaleString()}</div>
                  <div style={{ textAlign: 'right', color: '#374151', fontSize: 9 }}>{new Date(u.createdAt).toLocaleDateString()}</div>
                </div>
              );
            })}
          </div>
        ) : activeNMTab === 'server' ? (
          /* ── Server Info ── */
          <div style={{ padding: '16px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            {[
              { label: 'HOSTNAME',     value: netInfo?.server.hostname,   color: '#00f5c8', icon: <Server size={12} /> },
              { label: 'PLATFORM',     value: netInfo?.server.platform,   color: '#60a5fa', icon: <Info size={12} /> },
              { label: 'ARCHITECTURE', value: netInfo?.server.arch,       color: '#a78bfa', icon: <Cpu size={12} /> },
              { label: 'CPU CORES',    value: `${netInfo?.server.cpus} logical core(s)`, color: '#fbbf24', icon: <Cpu size={12} /> },
              { label: 'TOTAL RAM',    value: `${netInfo?.server.totalMemoryMB} MB`, color: '#4ade80', icon: <HardDrive size={12} /> },
              { label: 'FREE RAM',     value: `${netInfo?.server.freeMemoryMB} MB (${netInfo ? Math.round(netInfo.server.freeMemoryMB / netInfo.server.totalMemoryMB * 100) : 0}% free)`, color: '#fb923c', icon: <HardDrive size={12} /> },
              { label: 'SERVER UPTIME', value: netInfo ? fmtUptime(netInfo.server.uptimeSeconds) : '—', color: '#fbbf24', icon: <Clock size={12} /> },
              { label: 'NODE RUNTIME', value: 'Node.js + Express', color: '#7dd3fc', icon: <Terminal size={12} /> },
            ].map((item, i) => (
              <div key={i} style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 10, padding: '10px 14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#374151', fontSize: 9, letterSpacing: '0.08em', marginBottom: 5 }}>{item.icon} {item.label}</div>
                <div style={{ color: item.color, fontWeight: 700, fontSize: 13 }}>{item.value}</div>
              </div>
            ))}
            {/* RAM gauge */}
            <div style={{ gridColumn: '1 / -1', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 10, padding: '10px 14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span style={{ color: '#374151', fontSize: 9, letterSpacing: '0.08em' }}>MEMORY USAGE</span>
                <span style={{ color: '#4ade80', fontSize: 10, fontWeight: 700 }}>{netInfo ? Math.round((netInfo.server.totalMemoryMB - netInfo.server.freeMemoryMB) / netInfo.server.totalMemoryMB * 100) : 0}% used</span>
              </div>
              <div style={{ height: 6, background: 'rgba(255,255,255,0.06)', borderRadius: 4, overflow: 'hidden' }}>
                <div style={{ height: '100%', borderRadius: 4, background: 'linear-gradient(90deg,#00f5c8,#60a5fa)', width: `${netInfo ? Math.round((netInfo.server.totalMemoryMB - netInfo.server.freeMemoryMB) / netInfo.server.totalMemoryMB * 100) : 0}%`, transition: 'width 0.5s' }} />
              </div>
            </div>
          </div>
        ) : activeNMTab === 'nics' ? (
          /* ── Network Interfaces ── */
          <div style={{ overflowY: 'auto', maxHeight: 420, scrollbarWidth: 'thin', scrollbarColor: 'rgba(0,245,200,0.15) transparent' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '120px 160px 60px 80px 140px', gap: 6, padding: '6px 16px 8px', color: '#374151', fontSize: 9, letterSpacing: '0.08em', borderBottom: '1px solid rgba(255,255,255,0.04)', position: 'sticky', top: 0, background: bgDark }}>
              <span>INTERFACE</span><span>IP ADDRESS</span><span>FAMILY</span><span>TYPE</span><span>MAC ADDRESS</span>
            </div>
            {(netInfo?.server.nics || []).map((nic, i) => (
              <div key={i} style={{ display: 'grid', gridTemplateColumns: '120px 160px 60px 80px 140px', gap: 6, alignItems: 'center', padding: '5px 16px', borderBottom: '1px solid rgba(255,255,255,0.02)', fontSize: 11 }}>
                <span style={{ color: '#60a5fa', fontWeight: 700 }}>{nic.name}</span>
                <span style={{ color: nic.internal ? '#374151' : '#00f5c8', fontWeight: nic.internal ? 400 : 700 }}>{nic.address}</span>
                <span style={{ color: '#7dd3fc' }}>{nic.family}</span>
                <span style={{ color: nic.internal ? '#374151' : '#4ade80', fontSize: 9, fontWeight: 700 }}>{nic.internal ? 'LOOPBACK' : 'EXTERNAL'}</span>
                <span style={{ color: '#374151', fontSize: 9, fontFamily: termFont }}>{nic.mac}</span>
              </div>
            ))}
          </div>
        ) : (
          /* ── DNS & Events ── */
          <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
            {/* DNS servers */}
            <div style={{ padding: '12px 16px', borderBottom: `1px solid ${borderColor}` }}>
              <div style={{ color: '#374151', fontSize: 9, letterSpacing: '0.08em', marginBottom: 8 }}>DNS NAMESERVERS (SYSTEM-CONFIGURED)</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {(netInfo?.server.dnsServers || []).map((srv, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'rgba(96,165,250,0.08)', border: '1px solid rgba(96,165,250,0.2)', borderRadius: 8, padding: '4px 10px' }}>
                    <Globe size={10} style={{ color: '#60a5fa', flexShrink: 0 }} />
                    <span style={{ color: '#60a5fa', fontSize: 11, fontWeight: 700 }}>{srv}</span>
                    <span style={{ color: '#374151', fontSize: 9 }}>DNS#{i+1}</span>
                  </div>
                ))}
                {(!netInfo?.server.dnsServers || netInfo.server.dnsServers.length === 0) && (
                  <span style={{ color: '#374151', fontSize: 11 }}>No DNS servers detected.</span>
                )}
              </div>
            </div>
            {/* Event log */}
            <div style={{ padding: '8px 0 4px' }}>
              <div style={{ color: '#374151', fontSize: 9, letterSpacing: '0.08em', padding: '0 16px', marginBottom: 6 }}>LIVE NETWORK EVENT LOG</div>
              <div ref={logRef} style={{ maxHeight: 240, overflowY: 'auto', padding: '0 16px', scrollbarWidth: 'thin', scrollbarColor: 'rgba(0,245,200,0.15) transparent' }}>
                {logs.map((l, i) => (
                  <div key={i} style={{ display: 'flex', gap: 8, lineHeight: 1.8 }}>
                    <span style={{ color: '#1f2937', flexShrink: 0, fontSize: 9 }}>{l.ts}</span>
                    <span style={{ color: '#374151', flexShrink: 0 }}>›</span>
                    <span style={{ color: l.color, fontSize: 11, wordBreak: 'break-all' }}>{l.text}</span>
                  </div>
                ))}
                {logs.length === 0 && <span style={{ color: '#1f2937', fontStyle: 'italic', fontSize: 11 }}>Waiting for events…</span>}
              </div>
            </div>
          </div>
        )}
      </div>

      <style>{`
        @keyframes nt-blink { 0%,100% { opacity:1; } 50% { opacity:0.3; } }
        @keyframes nt-scan  { 0% { width:0%; } 50% { width:100%; } 100% { width:0%; } }
        @keyframes spin { from { transform:rotate(0deg); } to { transform:rotate(360deg); } }
      `}</style>
    </div>
  );
};

// ── Main SystemAdminDashboard ────────────────────────────────────────────────
export const SystemAdminDashboard: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [usersList, setUsersList] = useState<User[]>([]);
  const [roomsList, setRoomsList] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [activeSubTab, setActiveSubTab] = useState<'users' | 'rooms' | 'network'>(
    location.state?.tab === 'network' ? 'network' : 'users'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const { confirmState, askConfirm } = useConfirm();

  // Edit user state details
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [editError, setEditError] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [statsRes, usersRes, roomsRes] = await Promise.all([
        adminAPI.getStats(),
        adminAPI.getUsers(),
        adminAPI.getRooms(),
      ]);
      setStats(statsRes.data);
      setUsersList(usersRes.data);
      setRoomsList(roomsRes.data);
    } catch (err) {
      console.error('Failed to load system admin data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Sync activeSubTab whenever location.state changes (e.g. navigating here with { state: { tab: 'network' } })
  useEffect(() => {
    if (location.state?.tab === 'network') {
      setActiveSubTab('network');
    } else if (location.state?.tab === 'rooms') {
      setActiveSubTab('rooms');
    } else if (location.state?.tab === 'users') {
      setActiveSubTab('users');
    }
  }, [location.state]);

  const openUserEditor = (usr: User) => {
    setEditingUser(usr);
    setEditDisplayName(usr.displayName || '');
    setEditUsername(usr.username || '');
    setEditEmail(usr.email || '');
    setEditPassword('');
    setEditError('');
  };

  const handleSaveUserDetails = async () => {
    if (!editingUser) return;
    setEditError('');

    if (!editDisplayName.trim()) {
      setEditError('Display name cannot be empty.');
      return;
    }
    if (editUsername.trim().length < 3) {
      setEditError('Username must be at least 3 characters.');
      return;
    }
    if (!/^[a-zA-Z0-9_]+$/.test(editUsername.trim())) {
      setEditError('Username can only contain letters, numbers, and underscores.');
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(editEmail.trim())) {
      setEditError('Please enter a valid email address.');
      return;
    }
    if (editPassword && editPassword.length < 6) {
      setEditError('Password must be at least 6 characters.');
      return;
    }

    setSavingEdit(true);
    try {
      const payload: any = {
        displayName: editDisplayName.trim(),
        username: editUsername.trim(),
        email: editEmail.trim(),
      };
      if (editPassword) {
        payload.password = editPassword;
      }

      const res = await adminAPI.updateUserDetails(editingUser.id, payload);
      
      setUsersList((prev) =>
        prev.map((u) => (u.id === editingUser.id ? { ...u, ...res.data } : u))
      );
      setEditingUser(null);
    } catch (err: any) {
      console.error('Failed to update user details:', err);
      setEditError(err.response?.data?.error || 'Failed to save changes.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteUser = (id: number) => {
    const usr = usersList.find((u) => u.id === id);
    askConfirm({
      title: 'Delete User Account',
      message: `Permanently delete "${usr?.displayName || usr?.username || 'this user'}"? All their messages will be removed or reassigned to System. This cannot be undone.`,
      confirmLabel: 'Delete User',
      variant: 'danger',
      onConfirm: async () => {
        setActionLoading(`user-${id}`);
        try {
          await adminAPI.deleteUser(id);
          setUsersList((prev) => prev.filter((u) => u.id !== id));
          const statsRes = await adminAPI.getStats();
          setStats(statsRes.data);
        } catch (err) {
          console.error('Error deleting user:', err);
        } finally {
          setActionLoading(null);
        }
      },
    });
  };

  const handleUpdateUserRole = (userId: number, newRole: string) => {
    const usr = usersList.find((u) => u.id === userId);
    const currentRole = usr?.role || (usr?.isAdmin ? 'admin' : 'user');
    const isPromotingToAdmin = newRole === 'admin';
    const message = isPromotingToAdmin
      ? `Change role of "${usr?.displayName || usr?.username}" from "${currentRole}" to "admin"? The privileges will be given.`
      : `Change role of "${usr?.displayName || usr?.username}" from "${currentRole}" to "${newRole}"?`;

    askConfirm({
      title: isPromotingToAdmin ? 'Grant Admin Privileges' : 'Change User Role',
      message: message,
      confirmLabel: isPromotingToAdmin ? 'Confirm & Grant' : 'Change Role',
      variant: 'warning',
      onConfirm: async () => {
        setActionLoading(`role-${userId}`);
        try {
          const res = await adminAPI.updateUserRole(userId, newRole);
          setUsersList((prev) =>
            prev.map((u) =>
              u.id === userId
                ? { ...u, role: newRole, isAdmin: res.data.isAdmin ?? (newRole === 'admin') }
                : u
            )
          );
        } catch (err: any) {
          console.error('Error updating user role:', err);
        } finally {
          setActionLoading(null);
        }
      },
    });
  };

  const handleToggleAdminRole = (usr: User) => {
    if (usr.username === 'admin') return;
    const newRole = usr.isAdmin || usr.role === 'admin' ? 'user' : 'admin';
    const action = newRole === 'admin' ? 'Grant admin privileges to' : 'Revoke admin privileges from';
    askConfirm({
      title: newRole === 'admin' ? 'Grant Admin Access' : 'Revoke Admin Access',
      message: `${action} "${usr.displayName || usr.username}"? This will ${newRole === 'admin' ? 'give them full administrative access to the system.' : 'remove their administrative access.'}`,
      confirmLabel: newRole === 'admin' ? 'Grant Admin' : 'Revoke Admin',
      variant: newRole === 'admin' ? 'warning' : 'danger',
      onConfirm: async () => {
        setActionLoading(`role-${usr.id}`);
        try {
          const res = await adminAPI.updateUserRole(usr.id, newRole);
          const updatedIsAdmin = res.data.isAdmin ?? (newRole === 'admin');
          const updatedRole = res.data.role || newRole;
          setUsersList((prev) =>
            prev.map((u) =>
              u.id === usr.id ? { ...u, role: updatedRole, isAdmin: updatedIsAdmin } : u
            )
          );
        } catch (err: any) {
          console.error('Error toggling admin role:', err);
        } finally {
          setActionLoading(null);
        }
      },
    });
  };

  const handleDeleteRoom = (id: number) => {
    const rm = roomsList.find((r) => r.id === id);
    askConfirm({
      title: 'Delete Chat Room',
      message: `Permanently delete the room "${rm?.name || 'this room'}"? All message history and shared files inside will be wiped. This cannot be undone.`,
      confirmLabel: 'Delete Room',
      variant: 'danger',
      onConfirm: async () => {
        setActionLoading(`room-${id}`);
        try {
          await adminAPI.deleteRoom(id);
          setRoomsList((prev) => prev.filter((r) => r.id !== id));
          const statsRes = await adminAPI.getStats();
          setStats(statsRes.data);
        } catch (err) {
          console.error('Error deleting room:', err);
        } finally {
          setActionLoading(null);
        }
      },
    });
  };

  const getSvgPathData = (data: { val: number }[], width: number, height: number, maxVal: number) => {
    if (data.length === 0) return '';
    const xStep = width / (data.length - 1);
    const scale = maxVal > 0 ? (height - 20) / maxVal : 0;

    return data
      .map((item, idx) => {
        const x = idx * xStep;
        const y = height - 10 - item.val * scale;
        return `${idx === 0 ? 'M' : 'L'} ${x} ${y}`;
      })
      .join(' ');
  };

  const getSvgAreaPathData = (data: { val: number }[], width: number, height: number, maxVal: number) => {
    const linePath = getSvgPathData(data, width, height, maxVal);
    if (!linePath) return '';
    return `${linePath} L ${width} ${height} L 0 ${height} Z`;
  };

  const chartWidth = 500;
  const chartHeight = 150;

  const messagePoints = stats?.chartsData.map((d) => ({ val: d.messages })) || [];
  const userPoints = stats?.chartsData.map((d) => ({ val: d.users })) || [];
  const maxMessageCount = Math.max(...messagePoints.map((p) => p.val), 5);
  const maxUserCount = Math.max(...userPoints.map((p) => p.val), 5);

  const filteredUsers = usersList.filter(u => 
    u.displayName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    u.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
    u.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredRooms = roomsList.filter(r => 
    r.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (r.creatorUsername && r.creatorUsername.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <>
    <ConfirmDialog {...confirmState} />
    <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-6 custom-scrollbar bg-darkBg text-slate-800 dark:text-white select-none">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-black/5 dark:border-white/10 pb-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/')}
            className="p-2.5 bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 border border-slate-200 dark:border-white/5 rounded-xl transition-all text-slate-500 dark:text-gray-400 hover:text-slate-800 dark:hover:text-white shadow-sm"
          >
            <ArrowLeft size={15} />
          </button>
          <div>
            {activeSubTab === 'network' ? (
              <>
                <h1 className="text-xl md:text-2xl font-bold flex items-center gap-2 text-slate-800 dark:text-white">
                  <Network className="text-accentTeal" size={24} />
                  Network Monitor
                </h1>
                <p className="text-xs text-slate-500 dark:text-gray-400 mt-0.5">Real-time LAN traffic, connected clients, and network health telemetry</p>
              </>
            ) : (
              <>
                <h1 className="text-xl md:text-2xl font-bold flex items-center gap-2 text-slate-800 dark:text-white">
                  <Shield className="text-accentTeal" size={24} />
                  System Admin Control Panel
                </h1>
                <p className="text-xs text-slate-500 dark:text-gray-400 mt-0.5">Manage user access privileges, group rooms, and view server telemetries</p>
              </>
            )}
          </div>
        </div>
      </div>

      {activeSubTab === 'network' ? (
        <NetworkMonitorTab />
      ) : loading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-28 bg-slate-50 dark:bg-white/5 border border-slate-250 dark:border-white/10 rounded-2xl animate-pulse" />
            ))}
          </div>
          <div className="h-60 bg-slate-50 dark:bg-white/5 border border-slate-250 dark:border-white/10 rounded-2xl animate-pulse" />
        </div>
      ) : (
        <>
          {/* Stats Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {/* Users card */}
            <div className="bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-2xl p-5 flex items-center justify-between shadow-sm dark:shadow-lg">
              <div>
                <span className="text-xs font-bold text-slate-400 dark:text-gray-400 uppercase tracking-wider">Total Users</span>
                <h3 className="text-2xl font-extrabold mt-1 text-slate-800 dark:text-white">{stats?.totalUsers}</h3>
              </div>
              <div className="p-3 bg-blue-500/10 text-blue-500 dark:text-blue-400 rounded-2xl">
                <Users size={22} />
              </div>
            </div>

            {/* Online users card */}
            <div className="bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-2xl p-5 flex items-center justify-between shadow-sm dark:shadow-lg">
              <div>
                <span className="text-xs font-bold text-slate-400 dark:text-gray-400 uppercase tracking-wider">Online Users</span>
                <h3 className="text-2xl font-extrabold mt-1 text-accentTeal">{stats?.onlineUsersCount}</h3>
              </div>
              <div className="p-3 bg-accentTeal/10 text-accentTeal rounded-2xl animate-pulse">
                <Activity size={22} />
              </div>
            </div>

            {/* Rooms card */}
            <div className="bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-2xl p-5 flex items-center justify-between shadow-sm dark:shadow-lg">
              <div>
                <span className="text-xs font-bold text-slate-400 dark:text-gray-400 uppercase tracking-wider">Rooms / Channels</span>
                <h3 className="text-2xl font-extrabold mt-1 text-slate-800 dark:text-white">{stats?.totalRooms}</h3>
              </div>
              <div className="p-3 bg-emerald-500/10 text-emerald-500 dark:text-emerald-400 rounded-2xl">
                <MessageSquare size={22} />
              </div>
            </div>

            {/* Messages card */}
            <div className="bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-2xl p-5 flex items-center justify-between shadow-sm dark:shadow-lg">
              <div>
                <span className="text-xs font-bold text-slate-400 dark:text-gray-400 uppercase tracking-wider">Messages Sent</span>
                <h3 className="text-2xl font-extrabold mt-1 text-slate-800 dark:text-white">{stats?.totalMessages}</h3>
              </div>
              <div className="p-3 bg-purple-500/10 text-purple-550 dark:text-purple-450 rounded-2xl">
                <MessageSquare size={22} />
              </div>
            </div>

            {/* Files card */}
            <div className="bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-2xl p-5 flex items-center justify-between shadow-sm dark:shadow-lg">
              <div>
                <span className="text-xs font-bold text-slate-400 dark:text-gray-400 uppercase tracking-wider">Shared Files</span>
                <h3 className="text-2xl font-extrabold mt-1 text-slate-800 dark:text-white">{stats?.totalFiles}</h3>
              </div>
              <div className="p-3 bg-amber-500/10 text-amber-555 dark:text-amber-450 rounded-2xl">
                <File size={22} />
              </div>
            </div>
          </div>

          {/* Activity Charts (Custom SVG Area Charts) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Messages Chart */}
            <div className="bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm dark:shadow-lg flex flex-col">
              <h4 className="text-sm font-bold text-slate-800 dark:text-white mb-2">Message Volume (Last 7 Days)</h4>
              <div className="flex-1 min-h-[150px] relative mt-2">
                <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="w-full h-full overflow-visible">
                  <defs>
                    <linearGradient id="msgGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#00d4aa" stopOpacity="0.25" />
                      <stop offset="100%" stopColor="#00d4aa" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  {[0, 0.25, 0.5, 0.75, 1].map((val, idx) => (
                    <line
                      key={idx}
                      x1="0"
                      y1={chartHeight - 10 - val * (chartHeight - 20)}
                      x2={chartWidth}
                      y2={chartHeight - 10 - val * (chartHeight - 20)}
                      stroke="rgba(128,128,128,0.1)"
                      strokeWidth="1"
                    />
                  ))}
                  <path
                    d={getSvgAreaPathData(messagePoints, chartWidth, chartHeight, maxMessageCount)}
                    fill="url(#msgGrad)"
                  />
                  <path
                    d={getSvgPathData(messagePoints, chartWidth, chartHeight, maxMessageCount)}
                    fill="none"
                    stroke="#00d4aa"
                    strokeWidth="3"
                  />
                </svg>
              </div>
              <div className="flex justify-between text-[10px] text-slate-400 dark:text-gray-500 mt-2 font-mono">
                {stats?.chartsData.map((d) => (
                  <span key={d.date}>{d.date.substring(5)}</span>
                ))}
              </div>
            </div>

            {/* Registrations Chart */}
            <div className="bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm dark:shadow-lg flex flex-col">
              <h4 className="text-sm font-bold text-slate-800 dark:text-white mb-2">New Registrations (Last 7 Days)</h4>
              <div className="flex-1 min-h-[150px] relative mt-2">
                <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="w-full h-full overflow-visible">
                  <defs>
                    <linearGradient id="userGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.25" />
                      <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  {[0, 0.25, 0.5, 0.75, 1].map((val, idx) => (
                    <line
                      key={idx}
                      x1="0"
                      y1={chartHeight - 10 - val * (chartHeight - 20)}
                      x2={chartWidth}
                      y2={chartHeight - 10 - val * (chartHeight - 20)}
                      stroke="rgba(128,128,128,0.1)"
                      strokeWidth="1"
                    />
                  ))}
                  <path
                    d={getSvgAreaPathData(userPoints, chartWidth, chartHeight, maxUserCount)}
                    fill="url(#userGrad)"
                  />
                  <path
                    d={getSvgPathData(userPoints, chartWidth, chartHeight, maxUserCount)}
                    fill="none"
                    stroke="#3b82f6"
                    strokeWidth="3"
                  />
                </svg>
              </div>
              <div className="flex justify-between text-[10px] text-slate-400 dark:text-gray-500 mt-2 font-mono">
                {stats?.chartsData.map((d) => (
                  <span key={d.date}>{d.date.substring(5)}</span>
                ))}
              </div>
            </div>
          </div>

          {/* User/Room Management Panel */}
          <div className="bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-2xl shadow-sm dark:shadow-lg overflow-hidden flex flex-col">
            {/* Sub navigation & Search */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-100 dark:border-white/10 bg-slate-50 dark:bg-white/5 px-4">
              <div className="flex">
                <button
                  onClick={() => { setActiveSubTab('users'); setSearchQuery(''); }}
                  className={`px-5 py-4 text-xs font-bold uppercase tracking-wider flex items-center gap-2 border-b-2 transition-all ${
                    activeSubTab === 'users'
                      ? 'border-accentTeal text-accentTeal bg-accentTeal/[0.03]'
                      : 'border-transparent text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5'
                  }`}
                >
                  <Users size={15} />
                  User Administration
                </button>
                <button
                  onClick={() => { setActiveSubTab('rooms'); setSearchQuery(''); }}
                  className={`px-5 py-4 text-xs font-bold uppercase tracking-wider flex items-center gap-2 border-b-2 transition-all ${
                    activeSubTab === 'rooms'
                      ? 'border-accentTeal text-accentTeal bg-accentTeal/[0.03]'
                      : 'border-transparent text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5'
                  }`}
                >
                  <MessageSquare size={15} />
                  Room / Channel Administration
                </button>

              </div>
              
              <div className="py-2.5 sm:py-0 pr-2">
                <input
                  type="text"
                  placeholder={`Search ${activeSubTab === 'users' ? 'users' : 'rooms'}...`}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="px-3.5 py-1.5 text-xs bg-white dark:bg-white/[0.03] border border-slate-250 dark:border-white/5 hover:border-slate-350 dark:hover:border-white/10 focus:border-accentTeal/40 rounded-xl text-slate-800 dark:text-white placeholder-slate-400 dark:placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-accentTeal/20 transition-all font-sans min-w-[200px]"
                />
              </div>
            </div>

            {/* Tables Area */}
            <div className="p-6 overflow-x-auto custom-scrollbar">
              {activeSubTab === 'users' ? (
                /* Users Table */
                <table className="w-full text-xs text-left text-slate-700 dark:text-white border-collapse">
                  <thead>
                    <tr className="text-slate-400 dark:text-gray-400 border-b border-slate-100 dark:border-white/10 font-bold uppercase tracking-wider">
                      <th className="py-3 px-4">User</th>
                      <th className="py-3 px-4">Role</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                    {filteredUsers.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="py-8 text-center text-slate-400 dark:text-gray-500">No users found.</td>
                      </tr>
                    ) : (
                      filteredUsers.map((usr) => (
                        <tr key={usr.id} className="hover:bg-slate-50 dark:hover:bg-white/5 transition-colors">
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-3">
                              {usr.avatarUrl ? (
                                <img src={usr.avatarUrl} alt="avatar" className="w-9 h-9 rounded-xl object-cover border border-cyberBlue/20" />
                              ) : (
                                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyberPurple/25 to-cyberBlue/15 border border-cyberBlue/20 flex items-center justify-center font-extrabold text-cyberBlue text-xs uppercase shadow-sm">
                                  {usr.displayName.substring(0, 2)}
                                </div>
                              )}
                              <div>
                                <h5 className="font-bold text-slate-850 dark:text-white">{usr.displayName}</h5>
                                <span className="text-[10px] text-slate-400 dark:text-gray-400 font-mono">@{usr.username} · {usr.email}</span>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="relative inline-block">
                              <select
                                value={usr.role || (usr.isAdmin ? 'admin' : 'user')}
                                onChange={(e) => handleUpdateUserRole(usr.id, e.target.value)}
                                disabled={usr.username === 'admin' || actionLoading === `role-${usr.id}`}
                                title={usr.username === 'admin' ? 'Primary admin role cannot be modified' : 'Assign user role'}
                                className={`px-3 py-1.5 text-[10px] font-extrabold uppercase rounded-xl border appearance-none pr-7 cursor-pointer focus:outline-none transition-all ${
                                  (usr.role || (usr.isAdmin ? 'admin' : 'user')) === 'admin'
                                    ? 'bg-accentTeal/10 border-accentTeal/30 text-accentTeal hover:bg-accentTeal/20'
                                    : (usr.role === 'manager')
                                    ? 'bg-purple-500/10 border-purple-500/30 text-purple-500 dark:text-purple-400 hover:bg-purple-500/20'
                                    : (usr.role === 'staff')
                                    ? 'bg-blue-500/10 border-blue-500/30 text-blue-500 dark:text-blue-400 hover:bg-blue-500/20'
                                    : 'bg-slate-100 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-600 dark:text-gray-300 hover:bg-slate-200 dark:hover:bg-white/10'
                                } ${usr.username === 'admin' ? 'cursor-not-allowed opacity-80' : ''}`}
                              >
                                <option value="user">User</option>
                                <option value="staff">Staff</option>
                                <option value="manager">Manager</option>
                                <option value="admin">Admin</option>
                              </select>
                              <ChevronDown size={11} className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none opacity-60 text-current" />
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="flex justify-end gap-1.5">
                              <button
                                onClick={() => openUserEditor(usr)}
                                disabled={actionLoading !== null}
                                title="Edit User Details & Reset Password"
                                className="p-2 text-slate-500 hover:text-slate-800 dark:text-gray-400 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-white/10 rounded-xl transition-all"
                              >
                                <Edit3 size={15} />
                              </button>
                              <button
                                onClick={() => handleDeleteUser(usr.id)}
                                disabled={usr.isAdmin || usr.username === 'admin' || actionLoading === `user-${usr.id}`}
                                title={usr.username === 'admin' ? 'Cannot delete primary admin account' : 'Delete User'}
                                className={`p-2 rounded-xl transition-all ${
                                  usr.isAdmin || usr.username === 'admin'
                                    ? 'text-slate-300 dark:text-gray-600 cursor-not-allowed opacity-40'
                                    : 'text-red-500 hover:text-red-600 dark:text-red-400 dark:hover:text-red-300 hover:bg-red-550/10'
                                }`}
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              ) : (
                /* Rooms Table */
                <table className="w-full text-xs text-left text-slate-700 dark:text-white border-collapse">
                  <thead>
                    <tr className="text-slate-400 dark:text-gray-400 border-b border-slate-100 dark:border-white/10 font-bold uppercase tracking-wider">
                      <th className="py-3 px-4">Room Name</th>
                      <th className="py-3 px-4">Type</th>
                      <th className="py-3 px-4">Created By</th>
                      <th className="py-3 px-4">Created At</th>
                      <th className="py-3 px-4">Members</th>
                      <th className="py-3 px-4">Messages</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                    {filteredRooms.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-slate-400 dark:text-gray-500">No rooms found.</td>
                      </tr>
                    ) : (
                      filteredRooms.map((rm) => (
                        <tr key={rm.id} className="hover:bg-slate-50 dark:hover:bg-white/5 transition-colors">
                          <td className="py-3.5 px-4 font-bold text-slate-800 dark:text-white">{rm.name}</td>
                          <td className="py-3.5 px-4">
                            {rm.isGroup ? (
                              <span className="px-2 py-0.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 rounded-lg uppercase font-bold text-[9px] tracking-wide">
                                Group
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 bg-blue-500/10 border border-blue-500/20 text-blue-600 dark:text-blue-400 rounded-lg uppercase font-bold text-[9px] tracking-wide">
                                Direct
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-slate-500 dark:text-gray-400">
                            @{rm.creatorUsername || 'System'}
                          </td>
                          <td className="py-3.5 px-4 text-slate-500 dark:text-gray-400">
                            {new Date(rm.createdAt).toLocaleDateString()}
                          </td>
                          <td className="py-3.5 px-4 font-bold text-slate-600 dark:text-gray-300">
                            {rm.memberCount}
                          </td>
                          <td className="py-3.5 px-4 font-bold text-slate-600 dark:text-gray-300">
                            {rm.messageCount}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <button
                              onClick={() => handleDeleteRoom(rm.id)}
                              disabled={actionLoading === `room-${rm.id}`}
                              title="Delete Room"
                              className="p-2 text-red-500 hover:text-red-650 dark:text-red-400 dark:hover:text-red-300 hover:bg-red-550/10 rounded-xl transition-all"
                            >
                              <Trash2 size={15} />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </>
      )}
      {/* Edit User Modal */}
      {editingUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in"
          style={{ background: 'rgba(4,4,18,0.85)', backdropFilter: 'blur(12px)' }}
          onClick={() => setEditingUser(null)}
        >
          <div
            className="relative w-full max-w-md rounded-2xl overflow-hidden shadow-2xl animate-confirm-slide"
            onClick={(e) => e.stopPropagation()}
            style={{
              background: 'linear-gradient(145deg, rgba(14,14,35,0.98) 0%, rgba(8,8,22,0.99) 100%)',
              border: '1px solid rgba(255,255,255,0.08)',
              boxShadow: '0 30px 80px rgba(0,0,0,0.7), inset 0 1px 0 rgba(255,255,255,0.04)',
            }}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-white/[0.06]">
              <div>
                <h2 className="text-base font-bold text-white tracking-tight font-sans">Edit User Details</h2>
                <p className="text-[11px] text-gray-500 mt-0.5 font-sans">Modify information or reset password for @{editingUser.username}</p>
              </div>
              <button
                onClick={() => setEditingUser(null)}
                className="w-8 h-8 flex items-center justify-center rounded-xl text-gray-500 hover:text-white hover:bg-white/[0.06] transition-all"
              >
                <X size={16} />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto custom-scrollbar">
              {editError && (
                <div className="flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium border bg-red-500/[0.08] border-red-500/25 text-red-400 font-sans">
                  <XCircle size={15} className="flex-shrink-0" />
                  {editError}
                </div>
              )}

              {/* Display Name */}
              <div>
                <label className="block text-[11px] font-semibold text-gray-400 uppercase tracking-wider mb-1.5 font-sans">
                  Display Name
                </label>
                <input
                  type="text"
                  value={editDisplayName}
                  onChange={(e) => setEditDisplayName(e.target.value)}
                  placeholder="Display Name"
                  className="w-full px-4 py-2.5 bg-white/[0.04] border border-white/10 rounded-xl text-white text-sm placeholder-gray-600 focus:outline-none focus:border-accentTeal/50 focus:ring-1 focus:ring-accentTeal/20 transition-all font-sans"
                />
              </div>

              {/* Username */}
              <div>
                <label className="block text-[11px] font-semibold text-gray-400 uppercase tracking-wider mb-1.5 font-sans">
                  Username
                </label>
                <input
                  type="text"
                  value={editUsername}
                  onChange={(e) => setEditUsername(e.target.value)}
                  placeholder="Username"
                  className="w-full px-4 py-2.5 bg-white/[0.04] border border-white/10 rounded-xl text-white text-sm placeholder-gray-600 focus:outline-none focus:border-accentTeal/50 focus:ring-1 focus:ring-accentTeal/20 transition-all font-sans"
                />
              </div>

              {/* Email */}
              <div>
                <label className="block text-[11px] font-semibold text-gray-400 uppercase tracking-wider mb-1.5 font-sans">
                  Email Address
                </label>
                <input
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  placeholder="Email"
                  className="w-full px-4 py-2.5 bg-white/[0.04] border border-white/10 rounded-xl text-white text-sm placeholder-gray-600 focus:outline-none focus:border-accentTeal/50 focus:ring-1 focus:ring-accentTeal/20 transition-all font-sans"
                />
              </div>

              {/* Reset Password */}
              <div>
                <label className="block text-[11px] font-semibold text-amber-400 uppercase tracking-wider mb-1.5 flex items-center gap-1.5 font-sans">
                  Reset Password
                </label>
                <input
                  type="text"
                  value={editPassword}
                  onChange={(e) => setEditPassword(e.target.value)}
                  placeholder="Enter new password to reset (min 6 chars)"
                  className="w-full px-4 py-2.5 bg-white/[0.04] border border-amber-500/20 rounded-xl text-white text-sm placeholder-gray-600 focus:outline-none focus:border-amber-500/50 focus:ring-1 focus:ring-amber-500/20 transition-all font-sans"
                />
                <p className="text-[10px] text-gray-500 mt-1 font-sans">Leave blank if you do not wish to change the password.</p>
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-white/[0.06] flex items-center justify-end gap-3 bg-white/[0.01]">
              <button
                onClick={() => setEditingUser(null)}
                className="px-4 py-2 text-sm font-semibold text-gray-400 hover:text-white hover:bg-white/[0.05] rounded-xl transition-all font-sans"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveUserDetails}
                disabled={savingEdit}
                className="flex items-center gap-2 px-5 py-2 bg-accentTeal/[0.12] hover:bg-accentTeal/[0.2] border border-accentTeal/30 hover:border-accentTeal/50 text-accentTeal rounded-xl text-sm font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-[0_0_20px_rgba(0,245,200,0.08)] font-sans"
              >
                {savingEdit ? <Loader2 className="animate-spin" size={14} /> : null}
                {savingEdit ? 'Saving…' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
    </>
  );
};

export default SystemAdminDashboard;
