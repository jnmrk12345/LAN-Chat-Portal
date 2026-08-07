import { Router, Response } from 'express';
import { pool } from '../db';
import { AuthenticatedRequest, authenticateJWT } from '../middleware/auth';
import { upload } from '../middleware/upload';
import bcrypt from 'bcrypt';
import path from 'path';
import { Server } from 'socket.io';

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

// PUT /api/users/profile (update own profile: displayName, username, email)
router.put('/profile', authenticateJWT, async (req: AuthenticatedRequest, res: Response) => {
  const currentUserId = req.user?.id;
  const { displayName, username, email } = req.body;

  // At least one field must be provided
  if (!displayName && !username && !email) {
    return res.status(400).json({ error: 'At least one field is required' });
  }

  // Validate displayName
  if (displayName !== undefined && displayName.trim().length === 0) {
    return res.status(400).json({ error: 'Display name cannot be empty' });
  }

  // Validate username
  if (username !== undefined) {
    if (username.trim().length < 3) {
      return res.status(400).json({ error: 'Username must be at least 3 characters' });
    }
    if (!/^[a-zA-Z0-9_]+$/.test(username.trim())) {
      return res.status(400).json({ error: 'Username can only contain letters, numbers, and underscores' });
    }
  }

  // Validate email
  if (email !== undefined) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      return res.status(400).json({ error: 'Invalid email address' });
    }
  }

  try {
    // Check uniqueness for username
    if (username) {
      const existingUsername = await pool.query(
        'SELECT id FROM users WHERE username = $1 AND id != $2',
        [username.trim().toLowerCase(), currentUserId]
      );
      if (existingUsername.rows.length > 0) {
        return res.status(409).json({ error: 'Username is already taken' });
      }
    }

    // Check uniqueness for email
    if (email) {
      const existingEmail = await pool.query(
        'SELECT id FROM users WHERE email = $1 AND id != $2',
        [email.trim().toLowerCase(), currentUserId]
      );
      if (existingEmail.rows.length > 0) {
        return res.status(409).json({ error: 'Email is already in use' });
      }
    }

    // Build dynamic SET clause
    const fields: string[] = [];
    const values: any[] = [];
    let idx = 1;

    if (displayName !== undefined) {
      fields.push(`display_name = $${idx++}`);
      values.push(displayName.trim());
    }
    if (username !== undefined) {
      fields.push(`username = $${idx++}`);
      values.push(username.trim().toLowerCase());
    }
    if (email !== undefined) {
      fields.push(`email = $${idx++}`);
      values.push(email.trim().toLowerCase());
    }

    values.push(currentUserId);

    const result = await pool.query(
      `UPDATE users SET ${fields.join(', ')} WHERE id = $${idx}
       RETURNING id, username, email, display_name as "displayName", avatar_url as "avatarUrl", status, is_admin as "isAdmin", role`,
      values
    );

    // Broadcast the profile update to all connected clients so they see the new name/avatar in real-time
    const io: Server = req.app.get('io');
    if (io) {
      io.emit('user-profile-updated', {
        id: result.rows[0].id,
        username: result.rows[0].username,
        displayName: result.rows[0].displayName,
        avatarUrl: result.rows[0].avatarUrl,
        email: result.rows[0].email,
        isAdmin: result.rows[0].isAdmin,
        role: result.rows[0].role,
      });
    }

    res.status(200).json(result.rows[0]);
  } catch (error) {
    console.error('Error updating profile:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PUT /api/users/password (change own password)
router.put('/password', authenticateJWT, async (req: AuthenticatedRequest, res: Response) => {
  const currentUserId = req.user?.id;
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: 'Current password and new password are required' });
  }

  if (newPassword.length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters' });
  }

  try {
    // Fetch current hash
    const userQuery = await pool.query(
      'SELECT password_hash FROM users WHERE id = $1',
      [currentUserId]
    );

    if (userQuery.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const isMatch = await bcrypt.compare(currentPassword, userQuery.rows[0].password_hash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Current password is incorrect' });
    }

    const newHash = await bcrypt.hash(newPassword, 12);
    await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [newHash, currentUserId]);

    res.status(200).json({ message: 'Password updated successfully' });
  } catch (error) {
    console.error('Error changing password:', error);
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
    const avatarUrl = `/api/users/avatar/${file.filename}`;

    const result = await pool.query(
      `UPDATE users SET avatar_url = $1 WHERE id = $2
       RETURNING id, username, email, display_name as "displayName", avatar_url as "avatarUrl", status, is_admin as "isAdmin", role`,
      [avatarUrl, currentUserId]
    );

    // Broadcast avatar update to all connected clients
    const io: Server = req.app.get('io');
    if (io) {
      io.emit('user-profile-updated', {
        id: result.rows[0].id,
        username: result.rows[0].username,
        displayName: result.rows[0].displayName,
        avatarUrl: result.rows[0].avatarUrl,
        email: result.rows[0].email,
        isAdmin: result.rows[0].isAdmin,
        role: result.rows[0].role,
      });
    }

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
