import { Router, Response } from 'express';
import { pool } from '../db';
import { AuthenticatedRequest, authenticateJWT } from '../middleware/auth';

const router = Router();

// GET /api/rooms (user's rooms with last message and sender details)
router.get('/', authenticateJWT, async (req: AuthenticatedRequest, res: Response) => {
  const currentUserId = req.user?.id;

  try {
    // 1. Get all rooms current user is member of
    const roomsQuery = await pool.query(
      `SELECT r.id, r.name, r.is_group as "isGroup", r.created_by as "createdBy", r.created_at as "createdAt"
       FROM chat_rooms r
       JOIN room_members rm ON r.id = rm.room_id
       WHERE rm.user_id = $1
       ORDER BY r.created_at DESC`,
      [currentUserId]
    );

    const rooms = roomsQuery.rows;
    const roomsWithDetails = [];

    for (const room of rooms) {
      // 2. Fetch room members
      const membersQuery = await pool.query(
        `SELECT u.id, u.username, u.email, u.display_name as "displayName", u.avatar_url as "avatarUrl", u.status, u.is_admin as "isAdmin"
         FROM users u
         JOIN room_members rm ON u.id = rm.user_id
         WHERE rm.room_id = $1`,
        [room.id]
      );
      room.members = membersQuery.rows;

      // 3. Fetch last message
      const lastMessageQuery = await pool.query(
        `SELECT m.id, m.content, m.message_type as "messageType", m.created_at as "createdAt",
                u.id as "senderId", u.username as "senderUsername", u.display_name as "senderDisplayName"
         FROM messages m
         LEFT JOIN users u ON m.sender_id = u.id
         WHERE m.room_id = $1
         ORDER BY m.created_at DESC
         LIMIT 1`,
        [room.id]
      );

      if (lastMessageQuery.rows.length > 0) {
        const msg = lastMessageQuery.rows[0];
        room.lastMessage = {
          id: msg.id,
          content: msg.content,
          messageType: msg.messageType,
          createdAt: msg.createdAt,
          sender: msg.senderId ? {
            id: msg.senderId,
            username: msg.senderUsername,
            displayName: msg.senderDisplayName,
          } : null,
        };
      } else {
        room.lastMessage = null;
      }

      roomsWithDetails.push(room);
    }

    res.status(200).json(roomsWithDetails);
  } catch (error) {
    console.error('Error fetching rooms:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/rooms {name, isGroup, memberIds[]}
router.post('/', authenticateJWT, async (req: AuthenticatedRequest, res: Response) => {
  const currentUserId = req.user?.id;
  const { name, isGroup, memberIds } = req.body;

  if (isGroup === undefined || !memberIds || !Array.isArray(memberIds)) {
    return res.status(400).json({ error: 'isGroup and memberIds are required' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // If it's a DM (isGroup is false), check if a room already exists with the same two users
    if (!isGroup) {
      if (memberIds.length !== 1) {
        await client.query('ROLLBACK');
        return res.status(400).json({ error: 'Direct chat must have exactly one other member' });
      }

      const otherUserId = memberIds[0];

      const existingRoomQuery = await client.query(
        `SELECT r.id, r.name, r.is_group as "isGroup", r.created_by as "createdBy", r.created_at as "createdAt"
         FROM chat_rooms r
         JOIN room_members rm1 ON r.id = rm1.room_id AND rm1.user_id = $1
         JOIN room_members rm2 ON r.id = rm2.room_id AND rm2.user_id = $2
         WHERE r.is_group = false
         LIMIT 1`,
        [currentUserId, otherUserId]
      );

      if (existingRoomQuery.rows.length > 0) {
        await client.query('COMMIT');
        const existingRoom = existingRoomQuery.rows[0];

        // Fetch members for the existing room
        const membersQuery = await pool.query(
          `SELECT u.id, u.username, u.email, u.display_name as "displayName", u.avatar_url as "avatarUrl", u.status, u.is_admin as "isAdmin"
           FROM users u
           JOIN room_members rm ON u.id = rm.user_id
           WHERE rm.room_id = $1`,
          [existingRoom.id]
        );
        existingRoom.members = membersQuery.rows;
        existingRoom.lastMessage = null; // DM existed but let's query last message to be safe
        const lastMsgQ = await pool.query(
          `SELECT m.id, m.content, m.message_type as "messageType", m.created_at as "createdAt",
                  u.id as "senderId", u.username as "senderUsername", u.display_name as "senderDisplayName"
           FROM messages m LEFT JOIN users u ON m.sender_id = u.id WHERE m.room_id = $1 ORDER BY m.created_at DESC LIMIT 1`,
          [existingRoom.id]
        );
        if (lastMsgQ.rows.length > 0) {
          const msg = lastMsgQ.rows[0];
          existingRoom.lastMessage = {
            id: msg.id,
            content: msg.content,
            messageType: msg.messageType,
            createdAt: msg.createdAt,
            sender: msg.senderId ? { id: msg.senderId, username: msg.senderUsername, displayName: msg.senderDisplayName } : null
          };
        }
        return res.status(200).json(existingRoom);
      }
    }

    // Create room
    const roomName = isGroup ? name : 'Direct Chat';
    const createRoomQuery = await client.query(
      `INSERT INTO chat_rooms (name, is_group, created_by)
       VALUES ($1, $2, $3)
       RETURNING id, name, is_group as "isGroup", created_by as "createdBy", created_at as "createdAt"`,
      [roomName, isGroup, currentUserId]
    );

    const room = createRoomQuery.rows[0];

    // Add creator to room_members
    await client.query(
      'INSERT INTO room_members (room_id, user_id) VALUES ($1, $2)',
      [room.id, currentUserId]
    );

    // Add other members
    for (const memberId of memberIds) {
      if (memberId !== currentUserId) {
        await client.query(
          'INSERT INTO room_members (room_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
          [room.id, memberId]
        );
      }
    }

    await client.query('COMMIT');

    // Fetch members to return complete object
    const membersQuery = await client.query(
      `SELECT u.id, u.username, u.email, u.display_name as "displayName", u.avatar_url as "avatarUrl", u.status, u.is_admin as "isAdmin"
       FROM users u
       JOIN room_members rm ON u.id = rm.user_id
       WHERE rm.room_id = $1`,
      [room.id]
    );
    room.members = membersQuery.rows;
    room.lastMessage = null;

    res.status(201).json(room);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error creating room:', error);
    res.status(500).json({ error: 'Internal server error' });
  } finally {
    client.release();
  }
});

// POST /api/rooms/:id/join
router.post('/:id/join', authenticateJWT, async (req: AuthenticatedRequest, res: Response) => {
  const currentUserId = req.user?.id;
  const roomId = req.params.id;

  try {
    // Check if room exists
    const roomQuery = await pool.query('SELECT id FROM chat_rooms WHERE id = $1', [roomId]);
    if (roomQuery.rows.length === 0) {
      return res.status(404).json({ error: 'Room not found' });
    }

    await pool.query(
      'INSERT INTO room_members (room_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [roomId, currentUserId]
    );

    res.status(200).json({ message: 'Joined room successfully' });
  } catch (error) {
    console.error('Error joining room:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/rooms/:id/leave
router.post('/:id/leave', authenticateJWT, async (req: AuthenticatedRequest, res: Response) => {
  const currentUserId = req.user?.id;
  const roomId = req.params.id;

  try {
    await pool.query(
      'DELETE FROM room_members WHERE room_id = $1 AND user_id = $2',
      [roomId, currentUserId]
    );

    // If it was a group and has no members left, delete the room
    const membersCount = await pool.query('SELECT COUNT(*) FROM room_members WHERE room_id = $1', [roomId]);
    if (parseInt(membersCount.rows[0].count, 10) === 0) {
      await pool.query('DELETE FROM chat_rooms WHERE id = $1', [roomId]);
    }

    res.status(200).json({ message: 'Left room successfully' });
  } catch (error) {
    console.error('Error leaving room:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
