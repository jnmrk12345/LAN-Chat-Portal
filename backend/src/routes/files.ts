import { Router, Response } from 'express';
import { upload } from '../middleware/upload';
import { pool } from '../db';
import { AuthenticatedRequest, authenticateJWT } from '../middleware/auth';
import fs from 'fs';

// POST /api/upload
export const uploadRouter = Router();

uploadRouter.post('/', authenticateJWT, upload.single('file'), async (req: AuthenticatedRequest, res: Response) => {
  const currentUserId = req.user?.id;
  const roomId = req.body.roomId;
  const file = req.file;

  if (!roomId) {
    return res.status(400).json({ error: 'roomId is required' });
  }

  if (!file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Verify user is in the room
    const memberCheck = await client.query(
      'SELECT id FROM room_members WHERE room_id = $1 AND user_id = $2',
      [roomId, currentUserId]
    );

    if (memberCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      if (fs.existsSync(file.path)) {
        fs.unlinkSync(file.path);
      }
      return res.status(403).json({ error: 'Forbidden: You are not a member of this chat room' });
    }

    // 2. Insert into files table
    const fileInsert = await client.query(
      `INSERT INTO files (original_name, stored_name, file_path, file_size, mime_type, uploader_id, room_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, original_name as "name", file_size as "size", mime_type as "mimeType"`,
      [file.originalname, file.filename, file.path, file.size, file.mimetype, currentUserId, roomId]
    );

    const fileData = fileInsert.rows[0];

    // Determine message type (image or file)
    const isImage = file.mimetype.startsWith('image/');
    const messageType = isImage ? 'image' : 'file';

    // 3. Insert into messages table
    const messageInsert = await client.query(
      `INSERT INTO messages (room_id, sender_id, content, message_type, file_id)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, room_id as "roomId", content, message_type as "messageType", created_at as "createdAt"`,
      [roomId, currentUserId, file.originalname, messageType, fileData.id]
    );

    const messageData = messageInsert.rows[0];

    await client.query('COMMIT');

    // Fetch sender details
    const senderQuery = await pool.query(
      'SELECT id, username, display_name as "displayName", avatar_url as "avatarUrl" FROM users WHERE id = $1',
      [currentUserId]
    );
    const sender = senderQuery.rows[0];

    const fullMessage = {
      ...messageData,
      sender,
      file: fileData,
    };

    // 4. Broadcast the new message via Socket.IO
    const io = req.app.get('io');
    if (io) {
      io.to(`room_${roomId}`).emit('new-message', fullMessage);
    }

    res.status(201).json(fullMessage);
  } catch (error) {
    await client.query('ROLLBACK');
    if (file && fs.existsSync(file.path)) {
      fs.unlinkSync(file.path);
    }
    console.error('Upload error:', error);
    res.status(500).json({ error: 'Internal server error' });
  } finally {
    client.release();
  }
});

// GET /api/files/:fileId/download
export const filesRouter = Router();

filesRouter.get('/:fileId/download', authenticateJWT, async (req: AuthenticatedRequest, res: Response) => {
  const fileId = req.params.fileId;
  const currentUserId = req.user?.id;

  try {
    // 1. Fetch file info
    const fileQuery = await pool.query(
      `SELECT id, original_name as "originalName", stored_name as "storedName", file_path as "filePath", room_id as "roomId"
       FROM files
       WHERE id = $1`,
      [fileId]
    );

    if (fileQuery.rows.length === 0) {
      return res.status(404).json({ error: 'File not found' });
    }

    const file = fileQuery.rows[0];

    // 2. Check if user is room member
    const memberCheck = await pool.query(
      'SELECT id FROM room_members WHERE room_id = $1 AND user_id = $2',
      [file.roomId, currentUserId]
    );

    if (memberCheck.rows.length === 0) {
      return res.status(403).json({ error: 'Forbidden: You cannot access files from this room' });
    }

    if (!fs.existsSync(file.filePath)) {
      return res.status(404).json({ error: 'File not found on disk' });
    }

    res.download(file.filePath, file.originalName);
  } catch (error) {
    console.error('Download error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default filesRouter;
