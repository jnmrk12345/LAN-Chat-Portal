import { Server, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { pool } from '../db';

const JWT_SECRET = process.env.JWT_SECRET || 'lanchat-jwt-secret-key-2024-change-in-production';

// Keep track of online users and their socket IDs
// Key: userId (number), Value: Set of socketId (string)
export const onlineUsers = new Map<number, Set<string>>();

// Key: userId (number), Value: client IP address (string)
export const userIPs = new Map<number, string>();

// Conference rooms: roomId -> Set of participant userIds
export const conferenceRooms = new Map<number, Set<number>>();

// Conference participant info: userId -> { displayName, avatarUrl }
export const conferenceParticipantInfo = new Map<number, { displayName: string; avatarUrl: string | null; userId: number }>();

// Helper to check if a user is online
export function isUserOnline(userId: number): boolean {
  const sockets = onlineUsers.get(userId);
  return sockets ? sockets.size > 0 : false;
}

export function initSocket(io: Server) {
  // Authentication middleware for Socket.IO
  io.use((socket: any, next) => {
    const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.split(' ')[1];

    if (!token) {
      return next(new Error('Authentication error: Token missing'));
    }

    jwt.verify(token, JWT_SECRET, (err: any, decoded: any) => {
      if (err) {
        return next(new Error('Authentication error: Invalid token'));
      }
      socket.user = decoded;
      next();
    });
  });

  io.on('connection', async (socket: any) => {
    const userId = Number(socket.user.id);
    const username = socket.user.username;
    console.log(`User connected: ${username} (${userId}) - Socket: ${socket.id}`);

    // Track online user sockets
    if (!onlineUsers.has(userId)) {
      onlineUsers.set(userId, new Set());
    }
    onlineUsers.get(userId)!.add(socket.id);

    console.log("Handshake headers:", JSON.stringify(socket.handshake.headers));


    // Update user status in DB to online
    try {
      await pool.query('UPDATE users SET status = \'online\', last_seen = NOW() WHERE id = $1', [userId]);
      // Broadcast online status to all connected clients
      io.emit('user-status', { userId, status: 'online' });
    } catch (err) {
      console.error('Error updating status on connect:', err);
    }

    // Auto-join socket rooms for all rooms this user is a member of
    try {
      const roomsQuery = await pool.query(
        'SELECT room_id FROM room_members WHERE user_id = $1',
        [userId]
      );
      roomsQuery.rows.forEach((row) => {
        const roomName = `room_${row.room_id}`;
        socket.join(roomName);
        console.log(`Socket ${socket.id} joined ${roomName}`);
      });
    } catch (err) {
      console.error('Error auto-joining rooms:', err);
    }

    // Emit the client's real LAN IP back to just this socket
    // socket.handshake.address is the true WebSocket peer address (not proxied)
    try {
      const rawAddr: string = socket.handshake.headers['x-forwarded-for']
        ? (socket.handshake.headers['x-forwarded-for'] as string).split(',')[0].trim()
        : socket.handshake.address || '';
      
      let clientIP = rawAddr.trim().replace(/^::ffff:/, '');
      if (clientIP.includes('.')) {
        if (clientIP.includes(':')) {
          clientIP = clientIP.split(':')[0];
        }
      } else {
        if (clientIP.startsWith('[') && clientIP.includes(']')) {
          const match = clientIP.match(/^\[(.*)\]/);
          if (match) clientIP = match[1];
        }
      }
      userIPs.set(userId, clientIP);
      socket.emit('your-ip', { ip: clientIP });
    } catch (_) { /* ignore */ }

    // Client->Server: "join" (explicit join fallback/support)
    socket.on('join', (data: { roomIds?: number[]; roomId?: number }) => {
      if (data.roomIds && Array.isArray(data.roomIds)) {
        data.roomIds.forEach((rId) => {
          socket.join(`room_${rId}`);
        });
      } else if (data.roomId) {
        socket.join(`room_${data.roomId}`);
      }
    });

    // Client->Server: "message"
    socket.on('message', async (data: { roomId: number; content: string; messageType?: string; fileId?: number }) => {
      const { roomId, content, messageType = 'text', fileId } = data;

      try {
        // Combined query: Verifies membership, inserts the message, and returns sender + file details in a single DB roundtrip.
        const queryText = `
          WITH inserted_message AS (
            INSERT INTO messages (room_id, sender_id, content, message_type, file_id)
            SELECT $1, $2, $3, $4, $5
            WHERE EXISTS (
              SELECT 1 FROM room_members WHERE room_id = $1 AND user_id = $2
            )
            RETURNING id, room_id, sender_id, content, message_type, file_id, created_at
          )
          SELECT 
            m.id, 
            m.room_id as "roomId", 
            m.content, 
            m.message_type as "messageType", 
            m.created_at as "createdAt",
            u.id as "senderId", 
            u.username as "senderUsername", 
            u.display_name as "senderDisplayName", 
            u.avatar_url as "senderAvatarUrl",
            f.id as "fileId", 
            f.original_name as "fileName", 
            f.file_size as "fileSize", 
            f.mime_type as "fileMimeType",
            cr.name as "roomName",
            cr.is_group as "roomIsGroup"
          FROM inserted_message m
          LEFT JOIN users u ON m.sender_id = u.id
          LEFT JOIN files f ON m.file_id = f.id
          LEFT JOIN chat_rooms cr ON cr.id = m.room_id;
        `;

        const result = await pool.query(queryText, [roomId, userId, content, messageType, fileId]);

        if (result.rows.length === 0) {
          return socket.emit('error-msg', { message: 'You are not a member of this room' });
        }

        const msg = result.rows[0];
        const fullMessage = {
          id: msg.id,
          roomId: msg.roomId,
          roomName: msg.roomName || null,
          roomIsGroup: msg.roomIsGroup ?? true,
          content: msg.content,
          messageType: msg.messageType,
          createdAt: msg.createdAt,
          sender: msg.senderId ? {
            id: msg.senderId,
            username: msg.senderUsername,
            displayName: msg.senderDisplayName,
            avatarUrl: msg.senderAvatarUrl
          } : null,
          file: msg.fileId ? {
            id: msg.fileId,
            name: msg.fileName,
            size: parseInt(msg.fileSize, 10),
            mimeType: msg.fileMimeType
          } : null
        };

        // Broadcast to all sockets in the room
        io.to(`room_${roomId}`).emit('new-message', fullMessage);
      } catch (err) {
        console.error('Socket message save error:', err);
        socket.emit('error-msg', { message: 'Failed to send message' });
      }
    });

    // Client->Server: "react-message"
    socket.on('react-message', async (data: { messageId: number; roomId: number; reaction: string }) => {
      const { messageId, roomId, reaction } = data;
      if (!messageId || !roomId) return;
      
      try {
        // Verify membership
        const memberCheck = await pool.query(
          'SELECT 1 FROM room_members WHERE room_id = $1 AND user_id = $2',
          [roomId, userId]
        );
        if (memberCheck.rows.length === 0) return;

        // If reaction is empty or click same, we delete. Let's do delete if same or empty.
        // Let's see: we can do a check first to see if the user already has this exact reaction.
        const existingReaction = await pool.query(
          'SELECT reaction FROM message_reactions WHERE message_id = $1 AND user_id = $2',
          [messageId, userId]
        );

        if (existingReaction.rows.length > 0 && (existingReaction.rows[0].reaction === reaction || !reaction)) {
          // Remove reaction
          await pool.query(
            'DELETE FROM message_reactions WHERE message_id = $1 AND user_id = $2',
            [messageId, userId]
          );
        } else {
          // Add/update reaction
          await pool.query(
            `INSERT INTO message_reactions (message_id, user_id, reaction)
             VALUES ($1, $2, $3)
             ON CONFLICT (message_id, user_id)
             DO UPDATE SET reaction = EXCLUDED.reaction`,
            [messageId, userId, reaction]
          );
        }

        // Fetch all reactions for this message to broadcast the updated state
        const allReactionsResult = await pool.query(
          `SELECT mr.user_id as "userId", u.username, u.display_name as "displayName", mr.reaction
           FROM message_reactions mr
           JOIN users u ON mr.user_id = u.id
           WHERE mr.message_id = $1`,
          [messageId]
        );

        // Broadcast updated reactions for this message to the room
        io.to(`room_${roomId}`).emit('message-reaction', {
          messageId,
          reactions: allReactionsResult.rows.map((r) => ({
            userId: r.userId,
            username: r.username,
            displayName: r.displayName,
            reaction: r.reaction,
          })),
        });
      } catch (err) {
        console.error('Socket reaction error:', err);
      }
    });

    // Client->Server: "typing"
    socket.on('typing', (data: { roomId: number; isTyping: boolean }) => {
      socket.to(`room_${data.roomId}`).emit('user-typing', {
        roomId: data.roomId,
        userId: userId,
        displayName: socket.user.display_name || username,
        isTyping: data.isTyping,
      });
    });

    // =====================================================================
    // LEGACY 1:1 CALL EVENTS (kept for backward compat, prefer conference-*)
    // =====================================================================

    // Client->Server: "call-request"
    socket.on('call-request', async (data: { roomId: number; callType: 'audio' | 'video' }) => {
      const { roomId, callType } = data;
      console.log(`Call request in room ${roomId} of type ${callType} from user ${username}`);

      try {
        // Get caller details
        const callerQuery = await pool.query(
          'SELECT id, username, display_name as "displayName", avatar_url as "avatarUrl" FROM users WHERE id = $1',
          [userId]
        );
        const caller = callerQuery.rows[0];

        // Get room details
        const roomQuery = await pool.query('SELECT name FROM chat_rooms WHERE id = $1', [roomId]);
        const roomName = roomQuery.rows[0]?.name || 'Direct Chat';

        // Broadcast incoming call to room members (excluding caller)
        socket.to(`room_${roomId}`).emit('incoming-call', {
          caller,
          roomId,
          callType,
          roomName,
        });
      } catch (err) {
        console.error('Socket call request error:', err);
      }
    });

    // Client->Server: "call-response"
    socket.on('call-response', (data: { roomId: number; accepted: boolean }) => {
      console.log(`Call response in room ${data.roomId} accepted: ${data.accepted} from user ${username}`);
      socket.to(`room_${data.roomId}`).emit('call-response', {
        roomId: data.roomId,
        accepted: data.accepted,
        responderId: userId,
        responderName: socket.user.display_name || username,
      });
    });

    // Client<->Server: "call-signal" (relay WebRTC SDP/ICE candidate)
    socket.on('call-signal', (data: { roomId: number; signal: any; to: number }) => {
      const targetUserId = Number(data.to);
      const targetSockets = onlineUsers.get(targetUserId);

      if (targetSockets) {
        targetSockets.forEach((socketId) => {
          io.to(socketId).emit('call-signal', {
            roomId: data.roomId,
            signal: data.signal,
            from: userId,
          });
        });
      }
    });

    // Client->Server: "call-ended"
    socket.on('call-ended', (data: { roomId: number }) => {
      console.log(`Call ended in room ${data.roomId} by user ${username}`);
      socket.to(`room_${data.roomId}`).emit('call-ended', {
        roomId: data.roomId,
        userId: userId,
      });
    });

    // =====================================================================
    // MULTI-PARTY CONFERENCE CALL EVENTS
    // =====================================================================

    /**
     * conference-join: A user joins (or starts) a conference in a room.
     * Server adds them to the conference room registry and:
     *  1. Sends back the current list of participants (so they can initiate offers to each)
     *  2. Notifies existing participants that a new peer joined
     *  3. Broadcasts to all room members so they see the active conference banner
     */
    socket.on('conference-join', async (data: { roomId: number; callType: 'audio' | 'video' }) => {
      const { roomId, callType } = data;
      console.log(`[Conference] User ${username} (${userId}) joining conference in room ${roomId}`);

      try {
        // Fetch user info for participant list
        const userQuery = await pool.query(
          'SELECT id, username, display_name as "displayName", avatar_url as "avatarUrl" FROM users WHERE id = $1',
          [userId]
        );
        const userInfo = userQuery.rows[0];

        // Register participant info
        conferenceParticipantInfo.set(userId, {
          userId,
          displayName: userInfo.displayName || userInfo.username,
          avatarUrl: userInfo.avatarUrl || null,
        });

        // Initialise conference room if not exists
        if (!conferenceRooms.has(roomId)) {
          conferenceRooms.set(roomId, new Set());
        }

        const participants = conferenceRooms.get(roomId)!;
        const existingParticipants = Array.from(participants);

        // Add this user
        participants.add(userId);

        // Build participant info list for client
        const existingParticipantInfoList = existingParticipants.map((pid) =>
          conferenceParticipantInfo.get(pid)
        ).filter(Boolean);

        // Send existing participants list to the joiner so they can initiate offers
        socket.emit('conference-joined', {
          roomId,
          callType,
          participants: existingParticipantInfoList,
        });

        // Notify existing participants that this user joined
        existingParticipants.forEach((existingUserId) => {
          const existingSockets = onlineUsers.get(existingUserId);
          if (existingSockets) {
            existingSockets.forEach((sid) => {
              io.to(sid).emit('conference-peer-joined', {
                roomId,
                userId,
                displayName: userInfo.displayName || userInfo.username,
                avatarUrl: userInfo.avatarUrl || null,
              });
            });
          }
        });

        // Broadcast conference-active to all room members (so they see a banner)
        const allParticipantInfo = Array.from(participants).map((pid) =>
          conferenceParticipantInfo.get(pid)
        ).filter(Boolean);

        io.to(`room_${roomId}`).emit('conference-active', {
          roomId,
          callType,
          participants: allParticipantInfo,
        });

        // Get room info for incoming call notification to non-participants
        const roomQuery = await pool.query('SELECT name FROM chat_rooms WHERE id = $1', [roomId]);
        const roomName = roomQuery.rows[0]?.name || 'Group Chat';

        // Notify non-participating room members about the ongoing conference
        io.to(`room_${roomId}`).emit('conference-invite', {
          roomId,
          callType,
          roomName,
          initiator: {
            userId,
            displayName: userInfo.displayName || userInfo.username,
            avatarUrl: userInfo.avatarUrl || null,
          },
          participantCount: participants.size,
        });

      } catch (err) {
        console.error('Socket conference-join error:', err);
      }
    });

    /**
     * conference-leave: A user leaves the conference.
     */
    socket.on('conference-leave', (data: { roomId: number }) => {
      const { roomId } = data;
      console.log(`[Conference] User ${username} (${userId}) leaving conference in room ${roomId}`);

      const participants = conferenceRooms.get(roomId);
      if (participants) {
        participants.delete(userId);

        if (participants.size === 0) {
          conferenceRooms.delete(roomId);
          // Broadcast conference ended
          io.to(`room_${roomId}`).emit('conference-ended', { roomId });
        } else {
          // Notify remaining participants
          const allParticipantInfo = Array.from(participants).map((pid) =>
            conferenceParticipantInfo.get(pid)
          ).filter(Boolean);

          io.to(`room_${roomId}`).emit('conference-peer-left', {
            roomId,
            userId,
            participants: allParticipantInfo,
          });

          // Update active state for non-participants
          io.to(`room_${roomId}`).emit('conference-active', {
            roomId,
            participants: allParticipantInfo,
          });
        }
      }

      conferenceParticipantInfo.delete(userId);
    });

    /**
     * conference-signal: Relay WebRTC SDP offer/answer/ICE candidate between peers.
     * data.to = target userId, data.from is inferred from socket auth.
     */
    socket.on('conference-signal', (data: { roomId: number; signal: any; to: number }) => {
      const targetUserId = Number(data.to);
      const targetSockets = onlineUsers.get(targetUserId);

      if (targetSockets) {
        targetSockets.forEach((socketId) => {
          io.to(socketId).emit('conference-signal', {
            roomId: data.roomId,
            signal: data.signal,
            from: userId,
          });
        });
      }
    });

    /**
     * conference-screen-share: Notify peers that a participant started/stopped screen sharing.
     */
    socket.on('conference-screen-share', (data: { roomId: number; isSharing: boolean }) => {
      socket.to(`room_${data.roomId}`).emit('conference-screen-share', {
        roomId: data.roomId,
        userId,
        isSharing: data.isSharing,
      });
    });

    // --- Order system socket events ---

    // Join user-specific room for targeted notifications
    socket.join(`user_${userId}`);

    // When admin joins, add them to admin room for order notifications
    if (socket.user.isAdmin) {
      socket.join('admin_room');
    }

    // Client->Server: "new-order" (broadcast to admin users)
    socket.on('new-order', (orderData: any) => {
      console.log(`New order received from ${username}:`, orderData?.id);
      io.to('admin_room').emit('new-order', orderData);
    });

    // Client->Server: "order-status-update" (broadcast to the order creator)
    socket.on('order-status-update', (data: { orderId: number; userId: number; status: string; customerName?: string }) => {
      console.log(`Order ${data.orderId} status updated to ${data.status}`);
      // Notify the specific user who placed the order
      io.to(`user_${data.userId}`).emit('order-status-update', data);
      // Also notify all admins
      io.to('admin_room').emit('order-status-update', data);
    });

    // Disconnect handler
    socket.on('disconnect', async () => {
      console.log(`User disconnected: ${username} - Socket: ${socket.id}`);
      const userSockets = onlineUsers.get(userId);
      if (userSockets) {
        userSockets.delete(socket.id);
        if (userSockets.size === 0) {
          onlineUsers.delete(userId);
          userIPs.delete(userId);

          // Auto-leave any conferences
          conferenceRooms.forEach((participants, roomId) => {
            if (participants.has(userId)) {
              participants.delete(userId);
              conferenceParticipantInfo.delete(userId);

              if (participants.size === 0) {
                conferenceRooms.delete(roomId);
                io.to(`room_${roomId}`).emit('conference-ended', { roomId });
              } else {
                const allParticipantInfo = Array.from(participants).map((pid) =>
                  conferenceParticipantInfo.get(pid)
                ).filter(Boolean);

                io.to(`room_${roomId}`).emit('conference-peer-left', {
                  roomId,
                  userId,
                  participants: allParticipantInfo,
                });
                io.to(`room_${roomId}`).emit('conference-active', {
                  roomId,
                  participants: allParticipantInfo,
                });
              }
            }
          });

          // Set status offline only if no other tabs/sockets are open for this user
          try {
            await pool.query(
              'UPDATE users SET status = \'offline\', last_seen = NOW() WHERE id = $1',
              [userId]
            );
            io.emit('user-status', { userId, status: 'offline' });
          } catch (err) {
            console.error('Error updating status on disconnect:', err);
          }
        }
      }
    });
  });
}
