/**
 * NotificationBridge
 * Sits inside both SocketProvider and MessageNotifProvider.
 * Listens for socket events and pushes top-banner in-app notifications.
 */
import React, { useEffect, useRef } from 'react';
import { useSocket } from '../contexts/SocketContext';
import { useAuth } from '../contexts/AuthContext';
import { useMessageNotif } from './MessageNotifProvider';

function initials(name: string): string {
  return name
    .split(' ')
    .map((w) => w[0] ?? '')
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

export const NotificationBridge: React.FC = () => {
  const { socket } = useSocket();
  const { user } = useAuth();
  const { pushNotification } = useMessageNotif();
  const userRef = useRef(user);
  userRef.current = user;

  useEffect(() => {
    if (!socket) return;

    const handleNewMessage = (msg: any) => {
      const currentUser = userRef.current;
      // Only notify for messages from other people
      if (!currentUser || !msg.sender || msg.sender.id === currentUser.id) return;

      const senderName: string = msg.sender.displayName || msg.sender.username || 'Someone';
      const preview: string =
        msg.messageType === 'text'
          ? msg.content
          : msg.messageType === 'image'
          ? '📷 Sent an image'
          : '📎 Sent a file';

      // For DMs show sender name as room; for groups show room name
      const roomLabel: string = msg.roomIsGroup === false
        ? 'Direct Message'
        : msg.roomName || `Room ${msg.roomId}`;

      pushNotification({
        type: 'message',
        senderName,
        senderInitials: initials(senderName),
        senderAvatarUrl: msg.sender?.avatarUrl,
        roomName: roomLabel,
        preview: preview.length > 72 ? preview.slice(0, 72) + '…' : preview,
        roomId: msg.roomId,
      });
    };

    const handleIncomingCall = (data: {
      caller: { displayName?: string; username?: string; avatarUrl?: string };
      callType: 'audio' | 'video';
      roomName: string;
      roomId: number;
    }) => {
      const callerName = data.caller.displayName || data.caller.username || 'Someone';
      pushNotification({
        type: data.callType === 'video' ? 'video' : 'call',
        senderName: callerName,
        senderInitials: initials(callerName),
        senderAvatarUrl: data.caller?.avatarUrl,
        roomName: data.roomName,
        preview: data.callType === 'video' ? 'Starting a video call…' : 'Starting a voice call…',
        roomId: data.roomId,
      });
    };

    socket.on('new-message', handleNewMessage);
    socket.on('incoming-call', handleIncomingCall);

    return () => {
      socket.off('new-message', handleNewMessage);
      socket.off('incoming-call', handleIncomingCall);
    };
  }, [socket, pushNotification]);

  return null;
};

export default NotificationBridge;
