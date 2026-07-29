import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { pool } from '../db';

const JWT_SECRET = process.env.JWT_SECRET || 'lanchat-jwt-secret-key-2024-change-in-production';

export interface AuthenticatedRequest extends Request {
  user?: {
    id: number;
    username: string;
    email: string;
    isAdmin: boolean;
  };
}

export function authenticateJWT(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;

  if (authHeader) {
    const token = authHeader.split(' ')[1]; // Bearer <token>

    if (!token) {
      return res.status(401).json({ error: 'Authentication token missing' });
    }

    jwt.verify(token, JWT_SECRET, (err, decoded: any) => {
      if (err) {
        return res.status(403).json({ error: 'Invalid or expired token' });
      }

      req.user = {
        id: decoded.id,
        username: decoded.username,
        email: decoded.email,
        isAdmin: decoded.isAdmin,
      };
      next();
    });
  } else {
    res.status(401).json({ error: 'Authorization header missing' });
  }
}

export async function adminOnly(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    const userResult = await pool.query('SELECT is_admin, role FROM users WHERE id = $1', [req.user.id]);
    if (userResult.rows.length === 0) {
      return res.status(403).json({ error: 'Forbidden: User not found' });
    }

    const dbIsAdmin = userResult.rows[0].is_admin || userResult.rows[0].role === 'admin';
    if (!dbIsAdmin && !req.user.isAdmin) {
      return res.status(403).json({ error: 'Forbidden: Admin access only' });
    }

    req.user.isAdmin = true;
    next();
  } catch (error) {
    console.error('Error checking admin status in middleware:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}
