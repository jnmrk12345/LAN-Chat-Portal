import { Router, Response } from 'express';
import { pool } from '../db';
import { AuthenticatedRequest, authenticateJWT } from '../middleware/auth';

const router = Router();

// GET /api/messages/:roomId?page=1&limit=50
router.get('/:roomId', authenticateJWT, async (req: AuthenticatedRequest, res: Response) => {
  const roomId = req.params.roomId;
  const page = parseInt(req.query.page as string, 10) || 1;
  const limit = parseInt(req.query.limit as string, 10) || 50;
  const offset = (page - 1) * limit;

  try {
    // Check if user is a member of the room
    const memberCheck = await pool.query(
      'SELECT id FROM room_members WHERE room_id = $1 AND user_id = $2',
      [roomId, req.user?.id]
    );

    if (memberCheck.rows.length === 0) {
      return res.status(403).json({ error: 'Forbidden: You are not a member of this chat room' });
    }

    // Get messages with sender and file info
    const messagesQuery = await pool.query(
      `SELECT m.id, m.room_id as "roomId", m.content, m.message_type as "messageType", m.created_at as "createdAt",
              u.id as "senderId", u.username as "senderUsername", u.display_name as "senderDisplayName", u.avatar_url as "senderAvatarUrl",
              f.id as "fileId", f.original_name as "fileName", f.file_size as "fileSize", f.mime_type as "fileMimeType"
       FROM messages m
       LEFT JOIN users u ON m.sender_id = u.id
       LEFT JOIN files f ON m.file_id = f.id
       WHERE m.room_id = $1
       ORDER BY m.created_at DESC
       LIMIT $2 OFFSET $3`,
      [roomId, limit, offset]
    );

    const messageIds = messagesQuery.rows.map((msg) => msg.id);
    let reactions: any[] = [];
    if (messageIds.length > 0) {
      const reactionsQuery = await pool.query(
        `SELECT mr.message_id as "messageId", mr.user_id as "userId", u.username, u.display_name as "displayName", mr.reaction
         FROM message_reactions mr
         JOIN users u ON mr.user_id = u.id
         WHERE mr.message_id = ANY($1)`,
        [messageIds]
      );
      reactions = reactionsQuery.rows;
    }

    // Format the messages to structure sender and file objects
    const messages = messagesQuery.rows.map((msg) => ({
      id: msg.id,
      roomId: msg.roomId,
      content: msg.content,
      messageType: msg.messageType,
      createdAt: msg.createdAt,
      sender: msg.senderId ? {
        id: msg.senderId,
        username: msg.senderUsername,
        displayName: msg.senderDisplayName,
        avatarUrl: msg.senderAvatarUrl,
      } : null,
      file: msg.fileId ? {
        id: msg.fileId,
        name: msg.fileName,
        size: msg.fileSize,
        mimeType: msg.fileMimeType,
      } : null,
      reactions: reactions
        .filter((r) => r.messageId === msg.id)
        .map((r) => ({
          userId: r.userId,
          username: r.username,
          displayName: r.displayName,
          reaction: r.reaction,
        })),
    }));

    // Return messages in descending order (client handles displaying them chronologically)
    res.status(200).json(messages);
  } catch (error) {
    console.error('Error fetching messages:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
