import React, { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useSocket } from '../contexts/SocketContext';
import { messagesAPI, roomsAPI } from '../services/api';
import { Message, Room, MessageReaction } from '../types';
import MessageBubble from './MessageBubble';
import MessageInput from './MessageInput';
import FileUpload from './FileUpload';
import ChatThemePicker from './ChatThemePicker';
import { useTheme } from '../contexts/ThemeContext';
import { Phone, Video, Loader2, ArrowDown, MessageSquare, ShoppingCart, Shield, Sparkles, ArrowRight, Palette, Network, Activity, Users } from 'lucide-react';

export const ChatArea: React.FC = () => {
  const { roomId } = useParams<{ roomId: string }>();
  const rId = roomId ? parseInt(roomId, 10) : null;

  const { user } = useAuth();
  const { socket, onlineUsers, typingUsers, emitCallRequest, setActiveCallRoomId, emitReaction, clientIP, updatedProfiles,
    activeConferences, activeConferenceRoomId, setActiveConferenceRoomId, setConferenceCallType,
  } = useSocket();
  const { bubbleTheme } = useTheme();
  const navigate = useNavigate();

  const [room, setRoom] = useState<Room | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [showScrollBottomBtn, setShowScrollBottomBtn] = useState(false);
  const [showUploadZone, setShowUploadZone] = useState(false);
  const [showThemePicker, setShowThemePicker] = useState(false);
  const [onlineCount, setOnlineCount] = useState(0);
  const [currentTime, setCurrentTime] = useState(new Date().toLocaleTimeString());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date().toLocaleTimeString());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const listContainerRef = useRef<HTMLDivElement | null>(null);
  const previousScrollHeightRef = useRef<number>(0);

  // Count online users from socket context for welcome page stat
  useEffect(() => {
    if (rId) return;
    const count = Object.values(onlineUsers).filter(s => s === 'online').length;
    setOnlineCount(count);
  }, [onlineUsers, rId]);

  // Fetch Room Info
  useEffect(() => {
    if (!rId) return;

    const fetchRoomInfo = async () => {
      try {
        setLoading(true);
        const res = await roomsAPI.getAll();
        const found = res.data.find((r: Room) => r.id === rId);
        if (found) {
          setRoom(found);
        } else {
          // If room not found in the list, redirect to main
          navigate('/');
        }
      } catch (err) {
        console.error('Error fetching room info:', err);
      }
    };

    fetchRoomInfo();
    setPage(1);
    setHasMore(true);
  }, [rId, navigate]);

  // Fetch Room Messages (Initial & Paginated)
  useEffect(() => {
    if (!rId) return;

    const fetchMessages = async () => {
      try {
        const res = await messagesAPI.getRoomMessages(rId, 1, 30);
        // messages are returned newest first (descending)
        setMessages(res.data.reverse());
        setLoading(false);
        setTimeout(scrollToBottom, 50);

        if (res.data.length < 30) {
          setHasMore(false);
        }
      } catch (err) {
        console.error('Error fetching messages:', err);
        setLoading(false);
      }
    };

    fetchMessages();
  }, [rId]);

  // Handle older message loads on scroll up
  const loadMoreMessages = async () => {
    if (!rId || loadingMore || !hasMore) return;

    setLoadingMore(true);
    if (listContainerRef.current) {
      previousScrollHeightRef.current = listContainerRef.current.scrollHeight;
    }

    try {
      const nextPage = page + 1;
      const res = await messagesAPI.getRoomMessages(rId, nextPage, 30);

      if (res.data.length === 0) {
        setHasMore(false);
      } else {
        const reversed = res.data.reverse();
        setMessages((prev) => [...reversed, ...prev]);
        setPage(nextPage);

        // Preserve scroll position
        setTimeout(() => {
          if (listContainerRef.current) {
            listContainerRef.current.scrollTop =
              listContainerRef.current.scrollHeight - previousScrollHeightRef.current;
          }
        }, 10);

        if (res.data.length < 30) {
          setHasMore(false);
        }
      }
    } catch (err) {
      console.error('Error loading older messages:', err);
    } finally {
      setLoadingMore(false);
    }
  };

  // Socket listener for new messages
  useEffect(() => {
    if (!socket || !rId) return;

    const handleNewMessage = (msg: Message) => {
      if (msg.roomId === rId) {
        setMessages((prev) => [...prev, msg]);

        // Auto scroll to bottom if user is close to bottom
        const container = listContainerRef.current;
        if (container) {
          const threshold = 150;
          const isNearBottom =
            container.scrollHeight - container.clientHeight - container.scrollTop < threshold;
          if (isNearBottom || msg.sender?.id === user?.id) {
            setTimeout(scrollToBottom, 50);
          } else {
            setShowScrollBottomBtn(true);
          }
        }
      }
    };

    socket.on('new-message', handleNewMessage);

    // Handle message reaction updates
    const handleMessageReaction = (data: { messageId: number; reactions: MessageReaction[] }) => {
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === data.messageId ? { ...msg, reactions: data.reactions } : msg
        )
      );
    };

    socket.on('message-reaction', handleMessageReaction);

    return () => {
      socket.off('new-message', handleNewMessage);
      socket.off('message-reaction', handleMessageReaction);
    };
  }, [socket, rId, user]);

  // Patch message sender info when profiles are updated in real-time
  useEffect(() => {
    const ids = Object.keys(updatedProfiles).map(Number);
    if (ids.length === 0) return;
    setMessages((prev) =>
      prev.map((msg) => {
        if (!msg.sender) return msg;
        const patch = updatedProfiles[msg.sender.id];
        if (!patch) return msg;
        return { ...msg, sender: { ...msg.sender, ...patch } };
      })
    );
  }, [updatedProfiles]);

  const scrollToBottom = (behavior: 'smooth' | 'auto' = 'smooth') => {
    if (listContainerRef.current) {
      listContainerRef.current.scrollTo({
        top: listContainerRef.current.scrollHeight,
        behavior,
      });
    }
    setShowScrollBottomBtn(false);
  };

  const handleScroll = () => {
    const container = listContainerRef.current;
    if (!container) return;

    // Detect scroll to top
    if (container.scrollTop === 0 && hasMore && !loadingMore) {
      loadMoreMessages();
    }

    // Detect showing scroll to bottom button
    const isNearBottom =
      container.scrollHeight - container.clientHeight - container.scrollTop < 200;
    setShowScrollBottomBtn(!isNearBottom);
  };

  const handleCall = (type: 'audio' | 'video') => {
    if (!rId) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      alert("Calling is only supported in secure contexts (HTTPS or localhost) and requires camera/microphone access. If you are accessing this site via a LAN IP, please use localhost or configure HTTPS.");
      return;
    }
    console.log(`Initiating WebRTC ${type} call to room ${rId}`);
    emitCallRequest(rId, type);
    setActiveCallRoomId(rId);
  };

  const handleConferenceCall = (type: 'audio' | 'video') => {
    if (!rId) return;
    // If already in this conference, just show it
    if (activeConferenceRoomId === rId) return;
    setConferenceCallType(type);
    setActiveConferenceRoomId(rId);
  };

  if (!rId) {
    const hours = new Date().getHours();
    const greeting = hours < 12 ? 'Good morning' : hours < 18 ? 'Good afternoon' : 'Good evening';
    const isConnected = !!socket?.connected;

    return (
      <div
        className="lc-welcome-bg flex-1 overflow-y-auto custom-scrollbar flex flex-col justify-center items-center p-6 lg:p-10 select-none relative"
        style={{ background: 'var(--chat-bg)' }}
      >
        {/* Glow Effects */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[55%] h-[55%] bg-gradient-radial from-accentTeal/5 to-transparent rounded-full blur-3xl pointer-events-none" />

        <div className="w-full max-w-2xl space-y-8 relative z-10 text-center flex flex-col items-center justify-center">
          {/* Header section with welcome statement */}
          <div className="space-y-3 flex flex-col items-center">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accentTeal/10 border border-accentTeal/20 text-accentTeal text-xs uppercase tracking-wider">
              <Sparkles size={12} className="animate-pulse" />
              Terminal Status: Active
            </div>
            <h2 className="text-3xl lg:text-4xl font-extrabold text-white leading-tight">
              {greeting}, <span className="bg-gradient-to-r from-accentTeal via-cyberBlue to-cyberPurple bg-clip-text text-transparent">{user?.displayName}</span>!
            </h2>
            <p className="text-gray-400 text-sm max-w-md mx-auto">
              Welcome to the local area network dashboard. Access real-time chat, instant file sharing, and office dining directly from your console.
            </p>
          </div>

          {/* Quick System Diagnostics */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 w-full">
            <div className="lc-stat-card bg-white/[0.01] border border-white/5 p-4 rounded-xl flex flex-col items-center justify-center gap-1 shadow-md">
              <span className="text-[10px] text-gray-500 uppercase tracking-widest font-bold">Network Socket</span>
              <span className={`text-xs font-bold ${isConnected ? 'text-accentTeal' : 'text-rose-500'}`}>
                {isConnected ? '✓ CONNECTED' : '✗ DISCONNECTED'}
              </span>
            </div>
            <div className="lc-stat-card bg-white/[0.01] border border-white/5 p-4 rounded-xl flex flex-col items-center justify-center gap-1 shadow-md">
              <span className="text-[10px] text-gray-500 uppercase tracking-widest font-bold">Workstation Address</span>
              <span className="text-xs font-bold text-white">{clientIP}</span>
            </div>
            <div className="lc-stat-card bg-white/[0.01] border border-white/5 p-4 rounded-xl flex flex-col items-center justify-center gap-1 shadow-md">
              <span className="text-[10px] text-gray-500 uppercase tracking-widest font-bold">Session Clock</span>
              <span className="text-xs font-bold text-white">{currentTime}</span>
            </div>
          </div>



          {/* Bottom padding */}
          <div className="h-4" />
        </div>
      </div>
    );
  }

  const isDM = room && !room.isGroup;
  const otherMember = isDM ? room?.members.find((m) => m.id !== user?.id) : null;
  const chatName = isDM ? otherMember?.displayName : room?.name;
  const chatSubtitle = isDM
    ? otherMember?.status === 'online'
      ? 'online'
      : 'offline'
    : `${room?.members.length || 0} members`;

  // Get typing string
  const typingRoomObj = typingUsers[rId] || {};
  const typers = Object.values(typingRoomObj);
  let typingString = '';
  if (typers.length === 1) {
    typingString = `${typers[0]} is typing...`;
  } else if (typers.length > 1) {
    typingString = 'Multiple users are typing...';
  }

  return (
    <div
      className="flex-1 flex flex-col h-full overflow-hidden relative"
      style={{
      background: bubbleTheme.chatBgGradient || 'var(--chat-bg)',
      transition: 'background 0.6s ease',
      }}
    >
      {/* Room Header */}
      <div className="h-16 border-b border-white/5 px-6 flex items-center justify-between bg-glassBg backdrop-blur-xl z-10 flex-shrink-0">
        <div className="flex items-center gap-3">
          {isDM && otherMember?.avatarUrl ? (
            <img src={otherMember.avatarUrl} alt="avatar" className="w-10 h-10 rounded-full object-cover shadow-neon-teal border border-white/10" />
          ) : (
            <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-cyberPurple via-cyberBlue to-accentTeal flex items-center justify-center font-extrabold text-white uppercase shadow-neon-teal">
              {chatName?.substring(0, 2)}
            </div>
          )}
          <div>
            <h4 className="font-bold text-xs leading-tight text-white/95">{chatName}</h4>
            <span className={`text-[10px] font-mono tracking-wider uppercase ${chatSubtitle === 'online' ? 'text-accentTeal online-pulse' : 'text-gray-500'}`}>
              {chatSubtitle}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1">
          {/* 1:1 Call buttons (for DMs) */}
          {isDM && (
            <>
              <button
                onClick={() => handleCall('audio')}
                title="Start Voice Call"
                className="p-2.5 text-gray-400 hover:text-accentTeal hover:bg-white/[0.04] rounded-xl transition-all"
              >
                <Phone size={16} />
              </button>
              <button
                onClick={() => handleCall('video')}
                title="Start Video Call"
                className="p-2.5 text-gray-400 hover:text-accentTeal hover:bg-white/[0.04] rounded-xl transition-all"
              >
                <Video size={16} />
              </button>
            </>
          )}

          {/* Conference call buttons */}
          {rId && (() => {
            const conf = activeConferences[rId];
            const isInThisConference = activeConferenceRoomId === rId;
            return (
              <>
                {conf && !isInThisConference && (
                  <button
                    onClick={() => handleConferenceCall(conf.callType)}
                    title={`Join Active Conference (${conf.participants.length} in call)`}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-accentTeal/10 hover:bg-accentTeal/20 text-accentTeal border border-accentTeal/20 rounded-xl text-xs font-semibold transition-all animate-pulse"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-accentTeal" />
                    Join Call · {conf.participants.length}
                  </button>
                )}
                {isInThisConference && (
                  <span className="flex items-center gap-1.5 px-3 py-1.5 bg-accentTeal/10 text-accentTeal border border-accentTeal/20 rounded-xl text-xs font-semibold">
                    <span className="w-1.5 h-1.5 rounded-full bg-accentTeal animate-pulse" />
                    In Call
                  </span>
                )}
                {!conf && !isInThisConference && (
                  <button
                    onClick={() => handleConferenceCall('video')}
                    title="Start Group Conference Call"
                    className="p-2.5 text-gray-400 hover:text-accentTeal hover:bg-white/[0.04] rounded-xl transition-all"
                  >
                    <Users size={16} />
                  </button>
                )}
              </>
            );
          })()}

          <button
            onClick={() => setShowThemePicker((v) => !v)}
            title="Chat Bubble Theme"
            className={`p-2.5 rounded-xl transition-all ${
              showThemePicker
                ? 'text-accentTeal bg-accentTeal/10'
                : 'text-gray-400 hover:text-accentTeal hover:bg-white/[0.04]'
            }`}
          >
            <Palette size={16} />
          </button>
        </div>
      </div>

      {/* Chat Theme Picker Panel */}
      {showThemePicker && (
        <ChatThemePicker onClose={() => setShowThemePicker(false)} />
      )}

      {/* Main Messages List Container */}
      <div
        ref={listContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto px-6 py-4 space-y-4 custom-scrollbar relative"
        style={{
          background: bubbleTheme.chatBgGradient || 'var(--chat-bg)',
          transition: 'background 0.6s ease',
        }}
      >
        {loading ? (
          // Message Loading Skeleton
          <div className="space-y-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className={`flex gap-3 max-w-[70%] ${i % 2 === 0 ? 'ml-auto flex-row-reverse' : ''}`}
              >
                <div className="w-8 h-8 rounded-full bg-white/10 flex-shrink-0 animate-pulse" />
                <div className="space-y-2 flex-1">
                  <div className="h-3 bg-white/10 rounded w-1/4 animate-pulse" />
                  <div className="h-10 bg-white/5 rounded-2xl border border-white/10 animate-pulse" />
                </div>
              </div>
            ))}
          </div>
        ) : messages.length === 0 ? (
          // Empty State
          <div className="flex flex-col items-center justify-center h-full text-gray-500 py-12">
            <MessageSquareIcon size={48} className="opacity-20 mb-2" />
            <p className="text-sm">No messages in this chat room yet</p>
            <p className="text-xs text-gray-400 mt-1">Send a message to start the conversation!</p>
          </div>
        ) : (
          <>
            {loadingMore && (
              <div className="flex justify-center py-2">
                <Loader2 size={18} className="animate-spin text-accentTeal" />
              </div>
            )}
            {messages.map((msg, index) => {
              const prevMsg = index > 0 ? messages[index - 1] : null;
              // Show sender header if previous sender is different or timestamp gap > 5 mins
              const showHeader =
                !prevMsg ||
                prevMsg.sender?.id !== msg.sender?.id ||
                new Date(msg.createdAt).getTime() - new Date(prevMsg.createdAt).getTime() >
                  5 * 60 * 1000;

              return (
                <MessageBubble
                  key={msg.id}
                  message={msg}
                  isSelf={msg.sender?.id === user?.id}
                  showHeader={showHeader}
                  currentUserId={user?.id}
                  roomId={rId}
                  onReact={(messageId, reaction) => emitReaction(messageId, rId, reaction)}
                />
              );
            })}
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      {/* Floating Scroll Bottom Button */}
      {showScrollBottomBtn && (
        <button
          onClick={() => scrollToBottom('smooth')}
          className="absolute bottom-24 right-8 p-3 rounded-full bg-accentTeal text-slate-900 shadow-xl hover:bg-emerald-400 transition-all border border-accentTeal/50 z-20 flex items-center justify-center hover:scale-110"
        >
          <ArrowDown size={18} />
        </button>
      )}

      {/* Upload Progress Area */}
      {showUploadZone && (
        <div className="absolute inset-x-0 bottom-[76px] px-6 z-20">
          <FileUpload
            roomId={rId}
            onComplete={() => {
              setShowUploadZone(false);
              setTimeout(scrollToBottom, 100);
            }}
            onCancel={() => setShowUploadZone(false)}
          />
        </div>
      )}

      {/* Footer Area with Input */}
      <div
        className="border-t border-white/5 p-4 backdrop-blur-xl flex-shrink-0 flex flex-col gap-1.5"
        style={{ background: 'var(--footer-bg)' }}
      >
        {/* Typing indicator row */}
        <div className="h-4 pl-2 text-[10px] font-mono tracking-wide text-accentTeal italic select-none">
          {typingString}
        </div>

        <MessageInput
          roomId={rId}
          onOpenUpload={() => setShowUploadZone(true)}
          onMessageSent={scrollToBottom}
          members={room?.members || []}
        />
      </div>
    </div>
  );
};

// Internal icon proxy for welcome page
const MessageSquareIcon = ({ size, className }: { size: number; className?: string }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
  </svg>
);

export default ChatArea;
