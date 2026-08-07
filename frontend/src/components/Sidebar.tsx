import React, { useEffect, useState, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useSocket } from '../contexts/SocketContext';
import { roomsAPI, usersAPI } from '../services/api';
import { Room, User } from '../types';
import { LogOut, Plus, Search, MessageSquare, Users, Sun, Moon, Terminal, Pencil } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';
import ConnectionTerminal from './ConnectionTerminal';
import ProfileModal from './ProfileModal';
import ConfirmDialog, { useConfirm } from './ConfirmDialog';

interface SidebarProps {
  closeMobileSidebar?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ closeMobileSidebar }) => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { socket, onlineUsers, clientIP, updatedProfiles } = useSocket();
  const navigate = useNavigate();
  const location = useLocation();

  const [isTerminalOpen, setIsTerminalOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const { confirmState, askConfirm } = useConfirm();
  const terminalBtnRef = useRef<HTMLButtonElement>(null);
  const terminalPopupRef = useRef<HTMLDivElement>(null);

  // Close terminal popup on any outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        terminalPopupRef.current &&
        !terminalPopupRef.current.contains(e.target as Node) &&
        terminalBtnRef.current &&
        !terminalBtnRef.current.contains(e.target as Node)
      ) {
        setIsTerminalOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const [rooms, setRooms] = useState<Room[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'chats' | 'users'>('chats');
  const [showCreateModal, setShowCreateModal] = useState(false);

  const activeRoomId = location.pathname.startsWith('/rooms/')
    ? parseInt(location.pathname.split('/')[2], 10)
    : null;

  // Fetch initial rooms and users
  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [roomsRes, usersRes] = await Promise.all([
          roomsAPI.getAll(),
          usersAPI.getAll(),
        ]);
        setRooms(roomsRes.data);
        setUsers(usersRes.data);
      } catch (err) {
        console.error('Error fetching sidebar data:', err);
      } finally {
        setLoading(false);
      }
    };

    if (user) {
      fetchData();
    }
  }, [user]);

  // Handle real-time updates from sockets
  useEffect(() => {
    if (!socket) return;

    // Handle new message to update last message and push room to top
    const handleNewMessage = (msg: any) => {
      setRooms((prevRooms) => {
        const roomIdx = prevRooms.findIndex((r) => r.id === msg.roomId);
        if (roomIdx === -1) {
          // If room doesn't exist, we might want to refetch rooms
          roomsAPI.getAll().then((res) => setRooms(res.data));
          return prevRooms;
        }

        const updatedRooms = [...prevRooms];
        const room = { ...updatedRooms[roomIdx] };
        room.lastMessage = {
          id: msg.id,
          content: msg.content,
          messageType: msg.messageType,
          createdAt: msg.createdAt,
          sender: msg.sender,
        };

        // Move to top
        updatedRooms.splice(roomIdx, 1);
        updatedRooms.unshift(room);
        return updatedRooms;
      });
    };

    socket.on('new-message', handleNewMessage);

    // Refresh rooms list when joining/leaving
    socket.on('refresh-rooms', async () => {
      const res = await roomsAPI.getAll();
      setRooms(res.data);
    });

    return () => {
      socket.off('new-message', handleNewMessage);
      socket.off('refresh-rooms');
    };
  }, [socket]);

  // Apply real-time profile updates to the local users list and room members
  useEffect(() => {
    const ids = Object.keys(updatedProfiles).map(Number);
    if (ids.length === 0) return;

    setUsers((prev) =>
      prev.map((u) => {
        const patch = updatedProfiles[u.id];
        return patch ? { ...u, ...patch } : u;
      })
    );

    setRooms((prev) =>
      prev.map((room) => ({
        ...room,
        members: room.members?.map((m) => {
          const patch = updatedProfiles[m.id];
          return patch ? { ...m, ...patch } : m;
        }) ?? room.members,
        // Also update the last-message sender if they changed their name
        lastMessage: room.lastMessage?.sender
          ? {
              ...room.lastMessage,
              sender: updatedProfiles[room.lastMessage.sender.id]
                ? { ...room.lastMessage.sender, ...updatedProfiles[room.lastMessage.sender.id] }
                : room.lastMessage.sender,
            }
          : room.lastMessage,
      }))
    );
  }, [updatedProfiles]);

  const handleLogout = () => {
    askConfirm({
      title: 'Log Out',
      message: 'Are you sure you want to log out of LanChat?',
      confirmLabel: 'Log Out',
      cancelLabel: 'Stay',
      variant: 'warning',
      onConfirm: async () => {
        await logout();
        navigate('/login');
      },
    });
  };

  const handleStartDM = async (otherUser: User) => {
    try {
      const res = await roomsAPI.create({
        name: otherUser.displayName,
        isGroup: false,
        memberIds: [otherUser.id],
      });
      const room = res.data;

      // Update rooms if new
      if (!rooms.some((r) => r.id === room.id)) {
        setRooms((prev) => [room, ...prev]);
      }

      if (closeMobileSidebar) closeMobileSidebar();
      navigate(`/rooms/${room.id}`);
    } catch (err) {
      console.error('Failed to create/retrieve DM room:', err);
    }
  };

  const filteredRooms = rooms.filter((room) => {
    if (room.isGroup) {
      return room.name.toLowerCase().includes(searchQuery.toLowerCase());
    } else {
      // Find the other member in DM
      const otherMember = room.members.find((m) => m.id !== user?.id);
      return otherMember?.displayName.toLowerCase().includes(searchQuery.toLowerCase()) || false;
    }
  });

  const filteredUsers = users.filter((u) =>
    u.displayName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    u.username.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <>
      <ConfirmDialog {...confirmState} />
      <div
        className="w-full h-full flex flex-col backdrop-blur-xl border-r border-white/5 select-none relative"
        style={{ background: 'var(--sidebar-bg)' }}
      >
      {/* Profile Header */}
      <div className="p-4 border-b border-white/5 flex items-center justify-between bg-white/[0.02]">
        <button
          onClick={() => setIsProfileOpen(true)}
          title="Edit Profile"
          className="flex items-center gap-3 group rounded-xl p-1 hover:bg-white/[0.05] transition-all cursor-pointer"
        >
          <div className="relative">
            <div className="w-10 h-10 rounded-full overflow-hidden ring-1 ring-white/10 group-hover:ring-accentTeal/40 transition-all shadow-neon-teal">
              {user?.avatarUrl ? (
                <img src={user.avatarUrl} alt="avatar" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full bg-gradient-to-tr from-cyberPurple via-cyberBlue to-accentTeal flex items-center justify-center font-extrabold text-sm text-white uppercase">
                  {user?.displayName.substring(0, 2)}
                </div>
              )}
            </div>
            <span
              className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-accentTeal lc-online-dot online-pulse"
              style={{ borderWidth: '2px', borderStyle: 'solid', borderColor: 'var(--online-dot-border)' }}
            />
          </div>
          <div className="max-w-[110px] overflow-hidden text-left">
            <h4 className="font-bold text-sm truncate leading-tight text-white/95 flex items-center gap-1">
              {user?.displayName}
              <Pencil size={10} className="text-gray-600 group-hover:text-accentTeal transition-colors flex-shrink-0" />
            </h4>
            <span className="text-[10px] font-mono text-accentTeal tracking-wider uppercase">online</span>
          </div>
        </button>

        <div className="flex items-center gap-1">
          <button
            onClick={toggleTheme}
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="p-2 text-gray-400 hover:text-accentTeal hover:bg-white/[0.05] rounded-lg transition-all"
          >
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          <button
            onClick={handleLogout}
            title="Log Out"
            className="p-2 text-gray-400 hover:text-red-400 hover:bg-white/[0.05] rounded-lg transition-all"
          >
            <LogOut size={18} />
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-white/5 bg-[#0b0b1e]/30">
        <button
          onClick={() => setActiveTab('chats')}
          className={`flex-1 py-3 text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-2 border-b-2 transition-all ${
            activeTab === 'chats'
              ? 'border-accentTeal text-accentTeal bg-accentTeal/[0.02]'
              : 'border-transparent text-gray-400 hover:text-white hover:bg-white/[0.02]'
          }`}
        >
          <MessageSquare size={14} />
          Chats
        </button>
        <button
          onClick={() => setActiveTab('users')}
          className={`flex-1 py-3 text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-2 border-b-2 transition-all ${
            activeTab === 'users'
              ? 'border-accentTeal text-accentTeal bg-accentTeal/[0.02]'
              : 'border-transparent text-gray-400 hover:text-white hover:bg-white/[0.02]'
          }`}
        >
          <Users size={14} />
          Users
        </button>
      </div>

      {/* Search Bar */}
      <div className="p-3 border-b border-white/5 bg-[#080816]/40">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 text-gray-500" size={16} />
          <input
            type="text"
            placeholder={activeTab === 'chats' ? 'Search conversations...' : 'Search users...'}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="lc-sidebar-search w-full pl-9 pr-4 py-2 text-xs bg-white/[0.03] border border-white/5 rounded-xl focus:outline-none focus:border-accentTeal/40 focus:ring-1 focus:ring-accentTeal/20 transition-all text-white placeholder-gray-500 font-sans"
          />
        </div>
      </div>

      {/* List Content */}
      <div className="flex-1 overflow-y-auto custom-scrollbar">
        {loading ? (
          // Skeleton Loader
          <div className="p-4 space-y-4">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="flex items-center gap-3 animate-pulse">
                <div className="w-10 h-10 bg-white/[0.05] rounded-full" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 bg-white/[0.05] rounded w-1/3" />
                  <div className="h-2 bg-white/[0.05] rounded w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : activeTab === 'chats' ? (
          filteredRooms.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 text-gray-500 p-4 text-center">
              <MessageSquare className="mb-2 opacity-20" size={32} />
              <p className="text-sm font-semibold">No chats yet.</p>
              <p className="text-xs mt-1 text-gray-400">Start a conversation or join a group chat!</p>
            </div>
          ) : (
            <div className="p-3 space-y-2">
              {filteredRooms.map((room) => {
                const isDM = !room.isGroup;
                const otherMember = isDM ? room.members.find((m) => m.id !== user?.id) : null;
                const displayName = isDM ? otherMember?.displayName : room.name;
                const isOnline = isDM && otherMember ? (onlineUsers[otherMember.id] === 'online' || otherMember.status === 'online') : false;
                const isActive = activeRoomId === room.id;

                return (
                  <div
                    key={room.id}
                    onClick={() => {
                      if (closeMobileSidebar) closeMobileSidebar();
                      navigate(`/rooms/${room.id}`);
                    }}
                    className={`flex items-center gap-3 p-3.5 rounded-2xl cursor-pointer transition-all border ${
                      isActive
                        ? 'bg-accentTeal/[0.06] border-accentTeal/30 shadow-sm shadow-accentTeal/5'
                        : 'bg-transparent border-transparent hover:bg-slate-100 dark:hover:bg-white/[0.03] hover:border-slate-200 dark:hover:border-white/5 hover:translate-x-0.5'
                    }`}
                  >
                    <div className="relative flex-shrink-0">
                      {isDM ? (
                        otherMember?.avatarUrl ? (
                          <img src={otherMember.avatarUrl} alt="avatar" className="w-10 h-10 rounded-xl object-cover border border-cyberBlue/20 shadow-sm" />
                        ) : (
                          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyberPurple/25 to-cyberBlue/15 border border-cyberBlue/20 flex items-center justify-center font-extrabold text-sm text-cyberBlue uppercase shadow-sm">
                            {displayName?.substring(0, 2)}
                          </div>
                        )
                      ) : (
                        <div className="w-10 h-10 rounded-xl bg-accentTeal/[0.08] border border-accentTeal/20 flex items-center justify-center text-accentTeal shadow-sm">
                          <Users size={16} />
                        </div>
                      )}
                      {isOnline && (
                        <span
                          className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-accentTeal lc-online-dot online-pulse"
                          style={{ borderWidth: '2px', borderStyle: 'solid', borderColor: 'var(--online-dot-border)' }}
                        />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <h5 className="font-bold text-xs truncate text-slate-800 dark:text-white/90">{displayName}</h5>
                        {room.lastMessage && (
                          <span className="text-[9px] font-mono text-gray-500">
                            {new Date(room.lastMessage.createdAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-gray-400 truncate mt-0.5">
                        {room.lastMessage ? (
                          <>
                            <span className="text-slate-400 dark:text-gray-500 font-semibold">
                              {room.lastMessage.sender?.id === user?.id
                                ? 'You: '
                                : `${room.lastMessage.sender?.displayName || 'System'}: `}
                            </span>
                            {room.lastMessage.messageType === 'text'
                              ? room.lastMessage.content
                              : `📎 ${room.lastMessage.content}`}
                          </>
                        ) : (
                          <span className="text-gray-600 italic text-[10px]">No messages yet</span>
                        )}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : filteredUsers.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 text-gray-500 p-4 text-center">
            <Users className="mb-2 opacity-20" size={32} />
            <p className="text-sm font-semibold">No users found.</p>
          </div>
        ) : (
          <div className="p-3 space-y-2">
            {filteredUsers.map((u) => {
              const isOnline = onlineUsers[u.id] === 'online' || u.status === 'online';
              return (
                <div
                  key={u.id}
                  onClick={() => handleStartDM(u)}
                  className="flex items-center gap-3 p-3.5 rounded-2xl cursor-pointer bg-transparent border border-transparent hover:bg-slate-100 dark:hover:bg-white/[0.03] hover:border-slate-200 dark:hover:border-white/5 hover:translate-x-0.5 transition-all"
                >
                  <div className="relative">
                    {u.avatarUrl ? (
                      <img src={u.avatarUrl} alt="avatar" className="w-10 h-10 rounded-xl object-cover border border-cyberPurple/25 shadow-sm" />
                    ) : (
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyberPurple/20 to-cyberBlue/10 border border-cyberPurple/25 flex items-center justify-center font-bold text-sm text-cyberBlue uppercase shadow-sm">
                        {u.displayName.substring(0, 2)}
                      </div>
                    )}
                    {isOnline && (
                      <span
                        className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-accentTeal lc-online-dot online-pulse"
                        style={{ borderWidth: '2px', borderStyle: 'solid', borderColor: 'var(--online-dot-border)' }}
                      />
                    )}
                  </div>
                  <div>
                    <h5 className="font-bold text-xs text-slate-800 dark:text-white/90">{u.displayName}</h5>
                    <span className="text-[10px] font-mono text-gray-500 block">@{u.username}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Floating Create Group Button (only visible in Chats tab) */}
      {activeTab === 'chats' && (
        <div className="p-4 border-t border-white/5 bg-[#080816]/30">
          <button
            onClick={() => navigate('/create-room')}
            className="w-full py-2.5 px-4 bg-accentTeal/[0.08] hover:bg-accentTeal/[0.15] border border-accentTeal/20 hover:border-accentTeal/40 text-accentTeal rounded-xl flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-wider transition-all shadow-neon-teal"
          >
            <Plus size={14} />
            Create Room
          </button>
        </div>
      )}

      {/* ── Terminal button at the very bottom of sidebar ── */}
      <div className="relative border-t border-white/5 bg-[#05050f]/60">
        <button
          ref={terminalBtnRef}
          onClick={() => setIsTerminalOpen((v) => !v)}
          className={`w-full flex items-center gap-3 px-4 py-3 text-xs font-mono font-bold uppercase tracking-wider transition-all ${
            isTerminalOpen
              ? 'text-accentTeal bg-accentTeal/[0.06]'
              : 'text-gray-500 hover:text-accentTeal hover:bg-white/[0.02]'
          }`}
        >
          {/* Live status dot */}
          <span
            className={`w-2 h-2 rounded-full flex-shrink-0 ${
              isTerminalOpen ? 'bg-accentTeal shadow-[0_0_6px_#00f5c8] animate-pulse' : 'bg-gray-600'
            }`}
          />
          <Terminal size={13} />
          <span className="flex-1 text-left">Terminal</span>
          {clientIP && clientIP !== 'detecting…' && (
            <span
              style={{
                fontSize: 9,
                color: '#00f5c8',
                background: 'rgba(0,245,200,0.06)',
                border: '1px solid rgba(0,245,200,0.18)',
                borderRadius: 4,
                padding: '1px 6px',
                fontWeight: 600,
                letterSpacing: '0.03em',
              }}
            >
              {clientIP}
            </span>
          )}
          <span className="text-gray-600 text-[10px]">{isTerminalOpen ? '▾' : '▴'}</span>
        </button>

        {/* Popup — opens upward, closes on any outside click */}
        {isTerminalOpen && (
          <div
            ref={terminalPopupRef}
            className="absolute bottom-full left-0 right-0 z-50 rounded-t-2xl overflow-hidden"
            style={{
              background: 'var(--terminal-bg)',
              border: '1px solid var(--terminal-border)',
              borderBottom: 'none',
              boxShadow: '0 -8px 40px rgba(0,0,0,0.3), 0 0 0 1px rgba(0,245,200,0.06)',
            }}
          >
            <ConnectionTerminal />
          </div>
        )}
      </div>

      {/* Profile Modal */}
      <ProfileModal isOpen={isProfileOpen} onClose={() => setIsProfileOpen(false)} />
    </div>
    </>
  );
};

export default Sidebar;
