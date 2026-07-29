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
  sendMessage: (roomId: number, content: string, messageType?: 'text' | 'image' | 'file', fileId?: number) => void;
  emitTyping: (roomId: number, isTyping: boolean) => void;
  emitCallRequest: (roomId: number, callType: 'audio' | 'video') => void;
  emitCallResponse: (roomId: number, accepted: boolean) => void;
  emitCallEnded: (roomId: number) => void;
  emitReaction: (messageId: number, roomId: number, reaction: string) => void;
}

const SocketContext = createContext<SocketContextType | undefined>(undefined);

export const SocketProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [clientIP, setClientIP] = useState<string>('detecting…');
  const [onlineUsers, setOnlineUsers] = useState<Record<number, 'online' | 'offline'>>({});
  const [typingUsers, setTypingUsers] = useState<Record<number, Record<number, string>>>({});
  const [incomingCall, setIncomingCall] = useState<IncomingCallType | null>(null);
  const [activeCallRoomId, setActiveCallRoomId] = useState<number | null>(null);
  const [isCaller, setIsCaller] = useState<boolean>(false);
  const [callType, setCallType] = useState<'audio' | 'video' | null>(null);
  const [orderStatusNotification, setOrderStatusNotification] = useState<OrderStatusNotification | null>(null);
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
      // Desktop notification for incoming call
      notifyCall(
        data.caller.displayName || data.caller.username,
        data.callType,
        data.roomName
      );
    });

    newSocket.on('new-message', (msg: any) => {
      // Desktop notification for messages sent by others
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
      setCallType((prev) => null);
    });

    newSocket.on('order-status-update', (data: OrderStatusNotification) => {
      setOrderStatusNotification(data);
    });

    setSocket(newSocket);

    return () => {
      newSocket.disconnect();
    };
  }, [user]); // Only reconnect when user changes, not on call state changes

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
        sendMessage,
        emitTyping,
        emitCallRequest,
        emitCallResponse,
        emitCallEnded,
        emitReaction,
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
