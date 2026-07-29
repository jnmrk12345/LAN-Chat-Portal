import { Router, Request, Response } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { pool } from '../db';
import { AuthenticatedRequest, authenticateJWT } from '../middleware/auth';

const router = Router();

const JWT_SECRET = process.env.JWT_SECRET || 'lanchat-jwt-secret-key-2024-change-in-production';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'lanchat-refresh-secret-key-2024-change-in-production';
const JWT_EXPIRY = process.env.JWT_EXPIRY || '15m';
const JWT_REFRESH_EXPIRY = process.env.JWT_REFRESH_EXPIRY || '7d';

// Helper to generate tokens
function generateAccessToken(user: { id: number; username: string; email: string; isAdmin: boolean }) {
  return jwt.sign(
    { id: user.id, username: user.username, email: user.email, isAdmin: user.isAdmin },
    JWT_SECRET as string,
    { expiresIn: JWT_EXPIRY as any }
  );
}

function generateRefreshToken(user: { id: number }) {
  return jwt.sign({ id: user.id }, JWT_REFRESH_SECRET as string, { expiresIn: JWT_REFRESH_EXPIRY as any });
}

// POST /api/auth/register
router.post('/register', async (req: Request, res: Response) => {
  const { username, email, displayName, password } = req.body;

  if (!username || !email || !displayName || !password) {
    return res.status(400).json({ error: 'All fields are required' });
  }

  try {
    // Check if user exists
    const existingUser = await pool.query(
      'SELECT id FROM users WHERE LOWER(username) = LOWER($1) OR LOWER(email) = LOWER($2)',
      [username, email]
    );

    if (existingUser.rows.length > 0) {
      return res.status(400).json({ error: 'Username or email already exists' });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const newUser = await pool.query(
      `INSERT INTO users (username, email, display_name, password_hash, status, is_admin)
       VALUES ($1, $2, $3, $4, 'online', false)
       RETURNING id, username, email, display_name as "displayName", avatar_url as "avatarUrl", status, is_admin as "isAdmin"`,
      [username, email, displayName, passwordHash]
    );

    const user = newUser.rows[0];
    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);

    // Save refresh token
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // 7 days

    await pool.query(
      'INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES ($1, $2, $3)',
      [user.id, refreshToken, expiresAt]
    );

    // Set status in DB to online
    await pool.query('UPDATE users SET status = \'online\', last_seen = NOW() WHERE id = $1', [user.id]);

    res.status(201).json({
      user,
      accessToken,
      refreshToken,
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/auth/login
router.post('/login', async (req: Request, res: Response) => {
  const { login, password } = req.body;

  if (!login || !password) {
    return res.status(400).json({ error: 'Login and password are required' });
  }

  try {
    const userQuery = await pool.query(
      `SELECT id, username, email, display_name as "displayName", password_hash as "passwordHash",
              avatar_url as "avatarUrl", status, is_admin as "isAdmin"
       FROM users
       WHERE LOWER(username) = LOWER($1) OR LOWER(email) = LOWER($1)`,
      [login]
    );

    if (userQuery.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const user = userQuery.rows[0];
    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);

    if (!isPasswordValid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Generate tokens
    const accessToken = generateAccessToken({
      id: user.id,
      username: user.username,
      email: user.email,
      isAdmin: user.isAdmin,
    });
    const refreshToken = generateRefreshToken(user);

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    // Store refresh token
    await pool.query(
      'INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES ($1, $2, $3)',
      [user.id, refreshToken, expiresAt]
    );

    // Set user online
    await pool.query('UPDATE users SET status = \'online\', last_seen = NOW() WHERE id = $1', [user.id]);
    user.status = 'online';

    // Remove password hash from response
    delete user.passwordHash;

    res.status(200).json({
      user,
      accessToken,
      refreshToken,
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/auth/refresh
router.post('/refresh', async (req: Request, res: Response) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    return res.status(400).json({ error: 'Refresh token is required' });
  }

  try {
    // Check if token exists in DB and is not expired
    const tokenQuery = await pool.query(
      'SELECT id, user_id, expires_at FROM refresh_tokens WHERE token = $1',
      [refreshToken]
    );

    if (tokenQuery.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid refresh token' });
    }

    const dbToken = tokenQuery.rows[0];
    if (new Date(dbToken.expires_at) < new Date()) {
      // Clean up expired token
      await pool.query('DELETE FROM refresh_tokens WHERE id = $1', [dbToken.id]);
      return res.status(401).json({ error: 'Expired refresh token' });
    }

    // Verify token cryptographically
    jwt.verify(refreshToken, JWT_REFRESH_SECRET, async (err: any, decoded: any) => {
      if (err) {
        return res.status(401).json({ error: 'Invalid refresh token' });
      }

      // Fetch user details for token generation
      const userQuery = await pool.query(
        'SELECT id, username, email, is_admin as "isAdmin" FROM users WHERE id = $1',
        [dbToken.user_id]
      );

      if (userQuery.rows.length === 0) {
        return res.status(401).json({ error: 'User not found' });
      }

      const user = userQuery.rows[0];
      const newAccessToken = generateAccessToken({
        id: user.id,
        username: user.username,
        email: user.email,
        isAdmin: user.isAdmin,
      });

      res.status(200).json({
        accessToken: newAccessToken,
      });
    });
  } catch (error) {
    console.error('Refresh token error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/auth/logout
router.post('/logout', authenticateJWT, async (req: AuthenticatedRequest, res: Response) => {
  const user = req.user;
  const { refreshToken } = req.body;

  try {
    if (refreshToken) {
      // Remove refresh token
      await pool.query('DELETE FROM refresh_tokens WHERE token = $1', [refreshToken]);
    }

    if (user) {
      // Set status to offline and update last_seen
      await pool.query(
        'UPDATE users SET status = \'offline\', last_seen = NOW() WHERE id = $1',
        [user.id]
      );
    }

    res.status(200).json({ message: 'Logged out successfully' });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
