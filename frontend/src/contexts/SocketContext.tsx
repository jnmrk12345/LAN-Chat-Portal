import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { Message, User } from '../types';
import { useDesktopNotifications } from '../hooks/useDesktopNotifications';

interface IncomingCallType {
  caller: User;
  roomId: number;
  callType: 'audio' | 'video';
  roomName: string;
}

// Conference-specific types
export interface ConferenceParticipantInfo {
  userId: number;
  displayName: string;
  avatarUrl: string | null;
}

export interface ActiveConference {
  roomId: number;
  callType: 'audio' | 'video';
  participants: ConferenceParticipantInfo[];
}

export interface ConferenceInvite {
  roomId: number;
  callType: 'audio' | 'video';
  roomName: string;
  initiator: ConferenceParticipantInfo;
  participantCount: number;
}

interface OrderStatusNotification {
  orderId: number;
  userId: number;
  status: string;
  customerName: string;
  total?: number;
  notes?: string | null;
  adminNote?: string | null;
  updatedAt: string;
  items?: {
    id: number;
    itemName: string;
    quantity: number;
    size: string;
    subtotal: number;
    emoji?: string;
    shopName?: string;
    shopColor?: string;
    shopEmoji?: string;
    addons: { id: number; name: string; price: number }[];
    sugarLevel?: string;
    iceLevel?: string;
  }[];
}

interface SocketContextType {
  socket: Socket | null;
  clientIP: string;
  onlineUsers: Record<number, 'online' | 'offline'>;
  typingUsers: Record<number, Record<number, string>>; // roomId -> { userId: displayName }
  incomingCall: IncomingCallType | null;
  setIncomingCall: (call: IncomingCallType | null) => void;
  activeCallRoomId: number | null;
  setActiveCallRoomId: (roomId: number | null) => void;
  isCaller: boolean;
  setIsCaller: (val: boolean) => void;
  callType: 'audio' | 'video' | null;
  setCallType: (type: 'audio' | 'video' | null) => void;
  orderStatusNotification: OrderStatusNotification | null;
  clearOrderStatusNotification: () => void;
  /** Map of userId → partial User profile updated in real-time */
  updatedProfiles: Record<number, Partial<User>>;
  sendMessage: (roomId: number, content: string, messageType?: 'text' | 'image' | 'file', fileId?: number) => void;
  emitTyping: (roomId: number, isTyping: boolean) => void;
  emitCallRequest: (roomId: number, callType: 'audio' | 'video') => void;
  emitCallResponse: (roomId: number, accepted: boolean) => void;
  emitCallEnded: (roomId: number) => void;
  emitReaction: (messageId: number, roomId: number, reaction: string) => void;

  // Conference call API
  activeConferences: Record<number, ActiveConference>; // roomId -> conference info
  conferenceInvite: ConferenceInvite | null;
  setConferenceInvite: (invite: ConferenceInvite | null) => void;
  activeConferenceRoomId: number | null;
  setActiveConferenceRoomId: (roomId: number | null) => void;
  conferenceCallType: 'audio' | 'video' | null;
  setConferenceCallType: (type: 'audio' | 'video' | null) => void;
  emitConferenceJoin: (roomId: number, callType: 'audio' | 'video') => void;
  emitConferenceLeave: (roomId: number) => void;
}

const SocketContext = createContext<SocketContextType | undefined>(undefined);

export const SocketProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, updateUser } = useAuth();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [clientIP, setClientIP] = useState<string>('detecting…');
  const [onlineUsers, setOnlineUsers] = useState<Record<number, 'online' | 'offline'>>({});
  const [typingUsers, setTypingUsers] = useState<Record<number, Record<number, string>>>({});
  const [incomingCall, setIncomingCall] = useState<IncomingCallType | null>(null);
  const [activeCallRoomId, setActiveCallRoomId] = useState<number | null>(null);
  const [isCaller, setIsCaller] = useState<boolean>(false);
  const [callType, setCallType] = useState<'audio' | 'video' | null>(null);
  const [orderStatusNotification, setOrderStatusNotification] = useState<OrderStatusNotification | null>(null);
  const [updatedProfiles, setUpdatedProfiles] = useState<Record<number, Partial<User>>>({});

  // Conference state
  const [activeConferences, setActiveConferences] = useState<Record<number, ActiveConference>>({});
  const [conferenceInvite, setConferenceInvite] = useState<ConferenceInvite | null>(null);
  const [activeConferenceRoomId, setActiveConferenceRoomId] = useState<number | null>(null);
  const [conferenceCallType, setConferenceCallType] = useState<'audio' | 'video' | null>(null);

  const userRef = useRef(user);
  userRef.current = user;

  const clearOrderStatusNotification = () => setOrderStatusNotification(null);

  const { notifyMessage, notifyCall } = useDesktopNotifications();

  useEffect(() => {
    if (!user) {
      if (socket) {
        socket.disconnect();
        setSocket(null);
      }
      return;
    }

    const token = localStorage.getItem('accessToken');
    const newSocket = io({
      auth: {
        token,
      },
      transports: ['websocket'],
    });

    newSocket.on('connect', () => {
      console.log('Connected to WebSocket server');
    });

    // Receive this client's real LAN IP from the server
    newSocket.on('your-ip', (data: { ip: string }) => {
      if (data?.ip) setClientIP(data.ip);
    });

    newSocket.on('user-status', (data: { userId: number; status: 'online' | 'offline' }) => {
      setOnlineUsers((prev) => ({
        ...prev,
        [data.userId]: data.status,
      }));
    });

    newSocket.on('user-typing', (data: { roomId: number; userId: number; displayName: string; isTyping: boolean }) => {
      setTypingUsers((prev) => {
        const roomTyping = prev[data.roomId] || {};
        if (data.isTyping) {
          roomTyping[data.userId] = data.displayName;
        } else {
          delete roomTyping[data.userId];
        }
        return {
          ...prev,
          [data.roomId]: { ...roomTyping },
        };
      });
    });

    newSocket.on('incoming-call', (data: IncomingCallType) => {
      console.log('Received incoming call:', data);
      setIncomingCall(data);
      setIsCaller(false);
      setCallType(data.callType);
      notifyCall(
        data.caller.displayName || data.caller.username,
        data.callType,
        data.roomName
      );
    });

    newSocket.on('new-message', (msg: any) => {
      const currentUser = userRef.current;
      if (currentUser && msg.sender && msg.sender.id !== currentUser.id) {
        const senderName = msg.sender.displayName || msg.sender.username || 'Someone';
        const preview =
          msg.messageType === 'text'
            ? msg.content
            : msg.messageType === 'image'
            ? '📷 Sent an image'
            : '📎 Sent a file';
        notifyMessage(senderName, `Room ${msg.roomId}`, preview);
      }
    });

    newSocket.on('call-ended', (data: { roomId: number }) => {
      setIncomingCall((prev) => {
        if (prev?.roomId === data.roomId) return null;
        return prev;
      });
      setActiveCallRoomId((prev) => {
        if (prev === data.roomId) return null;
        return prev;
      });
      setCallType(() => null);
    });

    // -------------------------------------------------------
    // Conference socket events
    // -------------------------------------------------------

    // Conference banner: someone started/updated a conference in a room
    newSocket.on('conference-active', (data: {
      roomId: number;
      callType?: 'audio' | 'video';
      participants: ConferenceParticipantInfo[];
    }) => {
      setActiveConferences((prev) => ({
        ...prev,
        [data.roomId]: {
          roomId: data.roomId,
          callType: data.callType || prev[data.roomId]?.callType || 'video',
          participants: data.participants,
        },
      }));
    });

    // Conference invitation (for non-participants in the room)
    newSocket.on('conference-invite', (data: ConferenceInvite) => {
      const currentUser = userRef.current;
      // Don't show invite if we're already in this conference
      if (currentUser && data.initiator.userId !== currentUser.id) {
        setConferenceInvite(data);
        notifyCall(
          `${data.initiator.displayName} and ${data.participantCount} other(s)`,
          data.callType,
          data.roomName
        );
      }
    });

    // Conference ended (no participants left)
    newSocket.on('conference-ended', (data: { roomId: number }) => {
      setActiveConferences((prev) => {
        const updated = { ...prev };
        delete updated[data.roomId];
        return updated;
      });
      setConferenceInvite((prev) => {
        if (prev?.roomId === data.roomId) return null;
        return prev;
      });
      // If we were in this conference, clear it
      setActiveConferenceRoomId((prev) => {
        if (prev === data.roomId) return null;
        return prev;
      });
    });

    // Conference participant list updated (peer left)
    newSocket.on('conference-peer-left', (data: {
      roomId: number;
      userId: number;
      participants: ConferenceParticipantInfo[];
    }) => {
      setActiveConferences((prev) => {
        if (!prev[data.roomId]) return prev;
        return {
          ...prev,
          [data.roomId]: {
            ...prev[data.roomId],
            participants: data.participants,
          },
        };
      });
    });

    newSocket.on('order-status-update', (data: OrderStatusNotification) => {
      setOrderStatusNotification(data);
    });

    // Real-time profile sync
    newSocket.on('user-profile-updated', (updated: Partial<User> & { id: number }) => {
      setUpdatedProfiles((prev) => ({ ...prev, [updated.id]: updated }));
      const currentUser = userRef.current;
      if (currentUser && updated.id === currentUser.id) {
        updateUser({ ...currentUser, ...updated });
      }
    });

    setSocket(newSocket);

    return () => {
      newSocket.disconnect();
    };
  }, [user]);

  const sendMessage = (roomId: number, content: string, messageType: 'text' | 'image' | 'file' = 'text', fileId?: number) => {
    if (socket) {
      socket.emit('message', { roomId, content, messageType, fileId });
    }
  };

  const emitTyping = (roomId: number, isTyping: boolean) => {
    if (socket) {
      socket.emit('typing', { roomId, isTyping });
    }
  };

  const emitCallRequest = (roomId: number, typeVal: 'audio' | 'video') => {
    if (socket) {
      setIsCaller(true);
      setCallType(typeVal);
      socket.emit('call-request', { roomId, callType: typeVal });
    }
  };

  const emitCallResponse = (roomId: number, accepted: boolean) => {
    if (socket) {
      socket.emit('call-response', { roomId, accepted });
    }
  };

  const emitCallEnded = (roomId: number) => {
    if (socket) {
      socket.emit('call-ended', { roomId });
    }
  };

  const emitReaction = (messageId: number, roomId: number, reaction: string) => {
    if (socket) {
      socket.emit('react-message', { messageId, roomId, reaction });
    }
  };

  // Conference emitters
  const emitConferenceJoin = (roomId: number, typeVal: 'audio' | 'video') => {
    if (socket) {
      setConferenceCallType(typeVal);
      setActiveConferenceRoomId(roomId);
      socket.emit('conference-join', { roomId, callType: typeVal });
    }
  };

  const emitConferenceLeave = (roomId: number) => {
    if (socket) {
      socket.emit('conference-leave', { roomId });
      setActiveConferenceRoomId(null);
      setConferenceCallType(null);
    }
  };

  return (
    <SocketContext.Provider
      value={{
        socket,
        clientIP,
        onlineUsers,
        typingUsers,
        incomingCall,
        setIncomingCall,
        activeCallRoomId,
        setActiveCallRoomId,
        isCaller,
        setIsCaller,
        callType,
        setCallType,
        orderStatusNotification,
        clearOrderStatusNotification,
        updatedProfiles,
        sendMessage,
        emitTyping,
        emitCallRequest,
        emitCallResponse,
        emitCallEnded,
        emitReaction,
        // Conference
        activeConferences,
        conferenceInvite,
        setConferenceInvite,
        activeConferenceRoomId,
        setActiveConferenceRoomId,
        conferenceCallType,
        setConferenceCallType,
        emitConferenceJoin,
        emitConferenceLeave,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => {
  const context = useContext(SocketContext);
  if (context === undefined) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
};
export default SocketContext;
