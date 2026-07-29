import { Router, Response } from 'express';
import { pool } from '../db';
import { AuthenticatedRequest, authenticateJWT } from '../middleware/auth';
import { upload } from '../middleware/upload';
import path from 'path';

const router = Router();

// GET /api/users (all users except self)
router.get('/', authenticateJWT, async (req: AuthenticatedRequest, res: Response) => {
  const currentUserId = req.user?.id;

  try {
    const usersQuery = await pool.query(
      `SELECT id, username, email, display_name as "displayName", avatar_url as "avatarUrl", status, is_admin as "isAdmin", last_seen as "lastSeen"
       FROM users
       WHERE id != $1
       ORDER BY display_name ASC`,
      [currentUserId]
    );

    res.status(200).json(usersQuery.rows);
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PUT /api/users/profile (update own profile: displayName)
router.put('/profile', authenticateJWT, async (req: AuthenticatedRequest, res: Response) => {
  const currentUserId = req.user?.id;
  const { displayName } = req.body;

  if (!displayName || displayName.trim().length === 0) {
    return res.status(400).json({ error: 'Display name is required' });
  }

  try {
    const result = await pool.query(
      `UPDATE users SET display_name = $1 WHERE id = $2
       RETURNING id, username, email, display_name as "displayName", avatar_url as "avatarUrl", status, is_admin as "isAdmin"`,
      [displayName.trim(), currentUserId]
    );

    res.status(200).json(result.rows[0]);
  } catch (error) {
    console.error('Error updating profile:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/users/avatar (upload avatar image)
router.post('/avatar', authenticateJWT, upload.single('avatar'), async (req: AuthenticatedRequest, res: Response) => {
  const currentUserId = req.user?.id;
  const file = req.file;

  if (!file) {
    return res.status(400).json({ error: 'No image file uploaded' });
  }

  // Validate it's an image
  if (!file.mimetype.startsWith('image/')) {
    return res.status(400).json({ error: 'Only image files are allowed for avatars' });
  }

  try {
    // Store relative path as avatar_url (will be served via /api/users/avatar/:filename)
    const avatarUrl = `/api/users/avatar/${file.filename}`;

    const result = await pool.query(
      `UPDATE users SET avatar_url = $1 WHERE id = $2
       RETURNING id, username, email, display_name as "displayName", avatar_url as "avatarUrl", status, is_admin as "isAdmin"`,
      [avatarUrl, currentUserId]
    );

    res.status(200).json(result.rows[0]);
  } catch (error) {
    console.error('Error uploading avatar:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/users/avatar/:filename (serve avatar images)
router.get('/avatar/:filename', async (req: any, res: Response) => {
  const filename = req.params.filename;
  const uploadDir = process.env.UPLOAD_DIR || './uploads';
  const filePath = path.resolve(uploadDir, filename);

  res.sendFile(filePath, (err) => {
    if (err) {
      res.status(404).json({ error: 'Avatar not found' });
    }
  });
});

// GET /api/users/:id (single user details) - MUST be last due to catch-all :id param
router.get('/:id', authenticateJWT, async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.params.id;

  try {
    const userQuery = await pool.query(
      `SELECT id, username, email, display_name as "displayName", avatar_url as "avatarUrl", status, is_admin as "isAdmin", last_seen as "lastSeen", created_at as "createdAt"
       FROM users
       WHERE id = $1`,
      [userId]
    );

    if (userQuery.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.status(200).json(userQuery.rows[0]);
  } catch (error) {
    console.error('Error fetching user details:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
