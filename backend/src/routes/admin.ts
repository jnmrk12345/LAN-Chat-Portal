import { Router, Response } from 'express';
import { pool } from '../db';
import { AuthenticatedRequest, authenticateJWT, adminOnly } from '../middleware/auth';
import { upload } from '../middleware/upload';
import fs from 'fs';
import path from 'path';
import os from 'os';
import dns from 'dns';
import bcrypt from 'bcrypt';
import { userIPs } from '../socket';

const router = Router();

// GET /api/admin/stats (stats for cards and timeline charts)
router.get('/stats', authenticateJWT, adminOnly, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const totalUsersQuery = await pool.query('SELECT COUNT(*) FROM users');
    const totalRoomsQuery = await pool.query('SELECT COUNT(*) FROM chat_rooms');
    const totalMessagesQuery = await pool.query('SELECT COUNT(*) FROM messages');
    const totalFilesQuery = await pool.query('SELECT COUNT(*) FROM files');
    const onlineUsersQuery = await pool.query('SELECT COUNT(*) FROM users WHERE status = \'online\'');

    const totalUsers = parseInt(totalUsersQuery.rows[0].count, 10);
    const totalRooms = parseInt(totalRoomsQuery.rows[0].count, 10);
    const totalMessages = parseInt(totalMessagesQuery.rows[0].count, 10);
    const totalFiles = parseInt(totalFilesQuery.rows[0].count, 10);
    const onlineUsersCount = parseInt(onlineUsersQuery.rows[0].count, 10);

    // Fetch message activity for last 7 days
    const messageActivityQuery = await pool.query(
      `SELECT TO_CHAR(created_at, 'YYYY-MM-DD') as date, COUNT(*) as count
       FROM messages
       WHERE created_at >= NOW() - INTERVAL '7 days'
       GROUP BY TO_CHAR(created_at, 'YYYY-MM-DD')
       ORDER BY date ASC`
    );

    // Fetch user registrations for last 7 days
    const userRegQuery = await pool.query(
      `SELECT TO_CHAR(created_at, 'YYYY-MM-DD') as date, COUNT(*) as count
       FROM users
       WHERE created_at >= NOW() - INTERVAL '7 days'
       GROUP BY TO_CHAR(created_at, 'YYYY-MM-DD')
       ORDER BY date ASC`
    );

    // Fill missing days with 0 to construct a complete 7-day timeline
    const activityMap: { [key: string]: number } = {};
    const regMap: { [key: string]: number } = {};

    messageActivityQuery.rows.forEach((row) => {
      activityMap[row.date] = parseInt(row.count, 10);
    });

    userRegQuery.rows.forEach((row) => {
      regMap[row.date] = parseInt(row.count, 10);
    });

    const chartsData = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];

      chartsData.push({
        date: dateStr,
        messages: activityMap[dateStr] || 0,
        users: regMap[dateStr] || 0,
      });
    }

    res.status(200).json({
      totalUsers,
      totalRooms,
      totalMessages,
      totalFiles,
      onlineUsersCount,
      chartsData,
    });
  } catch (error) {
    console.error('Error fetching admin stats:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/admin/users (all users with message counts)
router.get('/users', authenticateJWT, adminOnly, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const usersQuery = await pool.query(
      `SELECT u.id, u.username, u.email, u.display_name as "displayName", u.status, u.is_admin as "isAdmin",
              COALESCE(u.role, CASE WHEN u.is_admin THEN 'admin' ELSE 'user' END) as "role",
              u.created_at as "createdAt", u.last_seen as "lastSeen", COUNT(m.id) as "messageCount"
       FROM users u
       LEFT JOIN messages m ON u.id = m.sender_id
       GROUP BY u.id
       ORDER BY u.created_at DESC`
    );

    res.status(200).json(usersQuery.rows);
  } catch (error) {
    console.error('Error fetching admin users:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/admin/rooms (all rooms with stats)
router.get('/rooms', authenticateJWT, adminOnly, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const roomsQuery = await pool.query(
      `SELECT r.id, r.name, r.is_group as "isGroup", r.created_at as "createdAt", r.created_by as "createdBy",
              u.username as "creatorUsername", COUNT(DISTINCT rm.id) as "memberCount", COUNT(DISTINCT m.id) as "messageCount"
       FROM chat_rooms r
       LEFT JOIN users u ON r.created_by = u.id
       LEFT JOIN room_members rm ON r.id = rm.room_id
       LEFT JOIN messages m ON r.id = m.room_id
       GROUP BY r.id, u.username
       ORDER BY r.created_at DESC`
    );

    res.status(200).json(roomsQuery.rows);
  } catch (error) {
    console.error('Error fetching admin rooms:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/admin/network-info (server + user network diagnostics)
router.get('/network-info', authenticateJWT, adminOnly, async (req: AuthenticatedRequest, res: Response) => {
  try {
    // ── Server info ───────────────────────────────────────────────
    const nics = os.networkInterfaces();
    const nicList: { name: string; address: string; family: string; internal: boolean; mac: string }[] = [];
    Object.entries(nics).forEach(([name, list]) => {
      (list || []).forEach((iface) => {
        nicList.push({
          name,
          address: iface.address,
          family: iface.family,
          internal: iface.internal,
          mac: iface.mac,
        });
      });
    });

    // DNS servers
    const dnsServers = dns.getServers();

    // ── User data with network context ────────────────────────────
    const usersQuery = await pool.query(
      `SELECT u.id, u.username, u.email, u.display_name as "displayName",
              u.status, u.is_admin as "isAdmin",
              COALESCE(u.role, CASE WHEN u.is_admin THEN 'admin' ELSE 'user' END) as "role",
              u.created_at as "createdAt", u.last_seen as "lastSeen",
              COUNT(m.id) as "messageCount"
       FROM users u
       LEFT JOIN messages m ON u.id = m.sender_id
       GROUP BY u.id
       ORDER BY u.status DESC, u.last_seen DESC`
    );

    // ── Aggregate stats ───────────────────────────────────────────
    const onlineCount = usersQuery.rows.filter((u: any) => u.status === 'online').length;
    const totalCount = usersQuery.rows.length;

    // Attach current IP address if online
    const usersWithIP = usersQuery.rows.map((u: any) => ({
      ...u,
      ipAddress: userIPs.get(Number(u.id)) || '—',
    }));

    res.status(200).json({
      server: {
        hostname: os.hostname(),
        platform: os.platform(),
        arch: os.arch(),
        uptimeSeconds: os.uptime(),
        totalMemoryMB: Math.round(os.totalmem() / 1024 / 1024),
        freeMemoryMB: Math.round(os.freemem() / 1024 / 1024),
        cpus: os.cpus().length,
        dnsServers,
        nics: nicList,
      },
      users: usersWithIP,
      summary: {
        onlineCount,
        totalCount,
        offlineCount: totalCount - onlineCount,
      },
    });
  } catch (error) {
    console.error('Error fetching network info:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /api/admin/users/:id (delete user - cannot delete self or super admin)
router.delete('/users/:id', authenticateJWT, adminOnly, async (req: AuthenticatedRequest, res: Response) => {
  const targetUserId = parseInt(req.params.id, 10);
  const currentUserId = req.user?.id;

  if (targetUserId === currentUserId) {
    return res.status(400).json({ error: 'Cannot delete your own admin account' });
  }

  try {
    // Prevent deletion of seeded default admin user
    const checkUser = await pool.query('SELECT username, is_admin FROM users WHERE id = $1', [targetUserId]);
    if (checkUser.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (checkUser.rows[0].username === 'admin') {
      return res.status(400).json({ error: 'Cannot delete the primary administrator account' });
    }

    // Delete user (cascade handles memberships, tokens, messages sender will be set to NULL)
    await pool.query('DELETE FROM users WHERE id = $1', [targetUserId]);

    res.status(200).json({ message: 'User deleted successfully' });
  } catch (error) {
    console.error('Error deleting user:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /api/admin/rooms/:id (delete room)
router.delete('/rooms/:id', authenticateJWT, adminOnly, async (req: AuthenticatedRequest, res: Response) => {
  const roomId = req.params.id;

  try {
    const checkRoom = await pool.query('SELECT id FROM chat_rooms WHERE id = $1', [roomId]);
    if (checkRoom.rows.length === 0) {
      return res.status(404).json({ error: 'Room not found' });
    }

    // Delete room (cascade handles messages, members, files)
    await pool.query('DELETE FROM chat_rooms WHERE id = $1', [roomId]);

    res.status(200).json({ message: 'Room deleted successfully' });
  } catch (error) {
    console.error('Error deleting room:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PATCH /api/admin/users/:id/role (assign user role)
router.patch('/users/:id/role', authenticateJWT, adminOnly, async (req: AuthenticatedRequest, res: Response) => {
  const targetUserId = parseInt(req.params.id, 10);
  const currentUserId = req.user?.id;
  const { role } = req.body;

  if (!role || typeof role !== 'string') {
    return res.status(400).json({ error: 'Valid role string is required' });
  }

  const validRoles = ['admin', 'manager', 'staff', 'user'];
  const normalizedRole = role.toLowerCase().trim();
  if (!validRoles.includes(normalizedRole)) {
    return res.status(400).json({ error: `Invalid role. Allowed roles: ${validRoles.join(', ')}` });
  }

  if (targetUserId === currentUserId && normalizedRole !== 'admin') {
    return res.status(400).json({ error: 'Cannot downgrade your own administrator account role' });
  }

  try {
    const checkUser = await pool.query('SELECT username, is_admin FROM users WHERE id = $1', [targetUserId]);
    if (checkUser.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (checkUser.rows[0].username === 'admin' && normalizedRole !== 'admin') {
      return res.status(400).json({ error: 'Cannot change the primary administrator account role' });
    }

    const isAdmin = (normalizedRole === 'admin');

    await pool.query('UPDATE users SET role = $1, is_admin = $2 WHERE id = $3', [normalizedRole, isAdmin, targetUserId]);

    res.status(200).json({ message: `User role updated to ${normalizedRole}`, role: normalizedRole, isAdmin });
  } catch (error) {
    console.error('Error assigning user role:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PATCH /api/admin/users/:id/toggle-admin (toggle admin status)
router.patch('/users/:id/toggle-admin', authenticateJWT, adminOnly, async (req: AuthenticatedRequest, res: Response) => {
  const targetUserId = parseInt(req.params.id, 10);
  const currentUserId = req.user?.id;

  if (targetUserId === currentUserId) {
    return res.status(400).json({ error: 'Cannot change your own admin status' });
  }

  try {
    // Prevent changing seeded default admin
    const checkUser = await pool.query('SELECT username, is_admin FROM users WHERE id = $1', [targetUserId]);
    if (checkUser.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (checkUser.rows[0].username === 'admin') {
      return res.status(400).json({ error: 'Cannot change the primary administrator\'s status' });
    }

    const newIsAdmin = !checkUser.rows[0].is_admin;
    const newRole = newIsAdmin ? 'admin' : 'user';

    await pool.query('UPDATE users SET is_admin = $1, role = $2 WHERE id = $3', [newIsAdmin, newRole, targetUserId]);

    res.status(200).json({ message: `User ${newIsAdmin ? 'promoted to' : 'removed from'} admin`, isAdmin: newIsAdmin, role: newRole });
  } catch (error) {
    console.error('Error toggling admin status:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PUT /api/admin/users/:id (update user details by admin, including resetting password)
router.put('/users/:id', authenticateJWT, adminOnly, async (req: AuthenticatedRequest, res: Response) => {
  const targetUserId = parseInt(req.params.id, 10);
  const { displayName, username, email, password } = req.body;

  if (!displayName && !username && !email && !password) {
    return res.status(400).json({ error: 'At least one field is required to update' });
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

  // Validate password
  if (password !== undefined && password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }

  try {
    const checkUser = await pool.query('SELECT username, is_admin FROM users WHERE id = $1', [targetUserId]);
    if (checkUser.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Check username uniqueness
    if (username) {
      const existingUsername = await pool.query(
        'SELECT id FROM users WHERE username = $1 AND id != $2',
        [username.trim().toLowerCase(), targetUserId]
      );
      if (existingUsername.rows.length > 0) {
        return res.status(409).json({ error: 'Username is already taken' });
      }
    }

    // Check email uniqueness
    if (email) {
      const existingEmail = await pool.query(
        'SELECT id FROM users WHERE email = $1 AND id != $2',
        [email.trim().toLowerCase(), targetUserId]
      );
      if (existingEmail.rows.length > 0) {
        return res.status(409).json({ error: 'Email is already in use' });
      }
    }

    // Build dynamic UPDATE query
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
    if (password !== undefined) {
      const hash = await bcrypt.hash(password, 12);
      fields.push(`password_hash = $${idx++}`);
      values.push(hash);
    }

    values.push(targetUserId);

    const result = await pool.query(
      `UPDATE users
       SET ${fields.join(', ')}
       WHERE id = $${idx}
       RETURNING id, username, email, display_name as "displayName", avatar_url as "avatarUrl", status, is_admin as "isAdmin", role`,
      values
    );

    // Broadcast the update so other clients receive it in real-time
    const io = req.app.get('io');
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
    console.error('Error updating user details by admin:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PATCH /api/admin/menu/items/:id (update menu item details)
router.patch('/menu/items/:id', authenticateJWT, adminOnly, async (req: AuthenticatedRequest, res: Response) => {
  const itemId = parseInt(req.params.id, 10);
  const { name, price, description, emoji, isAvailable, allowSize, allowSugar, allowIce, allowAddons } = req.body;

  try {
    const checkItem = await pool.query('SELECT id FROM menu_items WHERE id = $1', [itemId]);
    if (checkItem.rows.length === 0) {
      return res.status(404).json({ error: 'Menu item not found' });
    }

    await pool.query(
      `UPDATE menu_items
       SET name = COALESCE($1, name),
           price = COALESCE($2, price),
           description = COALESCE($3, description),
           emoji = COALESCE($4, emoji),
           is_available = COALESCE($5, is_available),
           allow_size = COALESCE($6, allow_size),
           allow_sugar = COALESCE($7, allow_sugar),
           allow_ice = COALESCE($8, allow_ice),
           allow_addons = COALESCE($9, allow_addons)
       WHERE id = $10`,
      [name, price, description, emoji, isAvailable, allowSize, allowSugar, allowIce, allowAddons, itemId]
    );

    res.status(200).json({ message: 'Menu item updated successfully' });
  } catch (error) {
    console.error('Error updating menu item:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/admin/menu/items/:id/image (upload menu item image)
router.post('/menu/items/:id/image', authenticateJWT, adminOnly, upload.single('file'), async (req: AuthenticatedRequest, res: Response) => {
  const itemId = parseInt(req.params.id, 10);
  const file = req.file;

  if (!file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }

  try {
    const checkItem = await pool.query('SELECT id FROM menu_items WHERE id = $1', [itemId]);
    if (checkItem.rows.length === 0) {
      if (fs.existsSync(file.path)) {
        fs.unlinkSync(file.path);
      }
      return res.status(404).json({ error: 'Menu item not found' });
    }

    const imageKey = `/uploads/${file.filename}`;

    await pool.query(
      'UPDATE menu_items SET image_key = $1 WHERE id = $2',
      [imageKey, itemId]
    );

    res.status(200).json({ message: 'Image uploaded successfully', imageKey });
  } catch (error) {
    if (file && fs.existsSync(file.path)) {
      fs.unlinkSync(file.path);
    }
    console.error('Error uploading menu item image:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/admin/menu - full menu data for admin editing
router.get('/menu', authenticateJWT, adminOnly, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const shopsResult = await pool.query(
      `SELECT id, name, slug, logo_emoji as "logoEmoji", brand_color as "brandColor", image_key as "imageKey"
       FROM menu_shops ORDER BY id`
    );
    const categoriesResult = await pool.query(
      `SELECT id, shop_id as "shopId", name, sort_order as "sortOrder" FROM menu_categories ORDER BY sort_order`
    );
    const itemsResult = await pool.query(
      `SELECT id, category_id as "categoryId", name, price, description, image_key as "imageKey", emoji, is_available as "isAvailable",
              allow_size as "allowSize", allow_sugar as "allowSugar", allow_ice as "allowIce", allow_addons as "allowAddons"
       FROM menu_items ORDER BY id`
    );

    const shops = shopsResult.rows.map((shop) => {
      const categories = categoriesResult.rows
        .filter((cat) => cat.shopId === shop.id)
        .map((cat) => ({
          id: cat.id,
          name: cat.name,
          sortOrder: cat.sortOrder,
          items: itemsResult.rows
            .filter((item) => item.categoryId === cat.id)
            .map((item) => ({
              id: item.id,
              name: item.name,
              price: parseFloat(item.price),
              description: item.description,
              imageKey: item.imageKey,
              emoji: item.emoji,
              isAvailable: item.isAvailable,
              allowSize: item.allowSize,
              allowSugar: item.allowSugar,
              allowIce: item.allowIce,
              allowAddons: item.allowAddons,
            })),
        }));
      return { ...shop, categories };
    });

    res.json({ shops });
  } catch (error) {
    console.error('Error fetching admin menu:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PATCH /api/admin/menu/shops/:id (update shop details)
router.patch('/menu/shops/:id', authenticateJWT, adminOnly, async (req: AuthenticatedRequest, res: Response) => {
  const shopId = parseInt(req.params.id, 10);
  const { name, logoEmoji, brandColor } = req.body;
  try {
    await pool.query(
      `UPDATE menu_shops SET
         name = COALESCE($1, name),
         logo_emoji = COALESCE($2, logo_emoji),
         brand_color = COALESCE($3, brand_color)
       WHERE id = $4`,
      [name, logoEmoji, brandColor, shopId]
    );
    res.status(200).json({ message: 'Shop updated successfully' });
  } catch (error) {
    console.error('Error updating shop:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/admin/menu/shops (create a new shop)
router.post('/menu/shops', authenticateJWT, adminOnly, async (req: AuthenticatedRequest, res: Response) => {
  const { name, slug, logoEmoji, brandColor } = req.body;
  if (!name || !brandColor) {
    return res.status(400).json({ error: 'Name and brand color are required' });
  }
  const finalSlug = (slug || name).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  try {
    const result = await pool.query(
      `INSERT INTO menu_shops (name, slug, logo_emoji, brand_color)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, slug, logo_emoji as "logoEmoji", brand_color as "brandColor", image_key as "imageKey"`,
      [name, finalSlug, logoEmoji || '☕', brandColor]
    );
    res.status(201).json(result.rows[0]);
  } catch (error: any) {
    console.error('Error creating shop:', error);
    if (error.code === '23505') {
      return res.status(400).json({ error: 'A shop with this name or slug already exists' });
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /api/admin/menu/shops/:id (delete a shop)
router.delete('/menu/shops/:id', authenticateJWT, adminOnly, async (req: AuthenticatedRequest, res: Response) => {
  const shopId = parseInt(req.params.id, 10);
  try {
    const checkShop = await pool.query('SELECT image_key FROM menu_shops WHERE id = $1', [shopId]);
    if (checkShop.rows.length === 0) {
      return res.status(404).json({ error: 'Shop not found' });
    }

    const imageKey = checkShop.rows[0].image_key;
    if (imageKey && imageKey.startsWith('/uploads/')) {
      const uploadDir = process.env.UPLOAD_DIR || './uploads';
      const filename = imageKey.replace('/uploads/', '');
      const filePath = path.resolve(uploadDir, filename);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }

    const itemsImages = await pool.query(
      `SELECT mi.image_key FROM menu_items mi
       JOIN menu_categories mc ON mi.category_id = mc.id
       WHERE mc.shop_id = $1`,
      [shopId]
    );

    for (const item of itemsImages.rows) {
      const itemImageKey = item.image_key;
      if (itemImageKey && itemImageKey.startsWith('/uploads/')) {
        const uploadDir = process.env.UPLOAD_DIR || './uploads';
        const filename = itemImageKey.replace('/uploads/', '');
        const filePath = path.resolve(uploadDir, filename);
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      }
    }

    await pool.query('DELETE FROM menu_shops WHERE id = $1', [shopId]);
    res.status(200).json({ message: 'Shop deleted successfully' });
  } catch (error) {
    console.error('Error deleting shop:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/admin/menu/categories (create a new category)
router.post('/menu/categories', authenticateJWT, adminOnly, async (req: AuthenticatedRequest, res: Response) => {
  const { shopId, name, sortOrder } = req.body;
  if (!shopId || !name) {
    return res.status(400).json({ error: 'Shop ID and name are required' });
  }
  try {
    let order = sortOrder;
    if (order === undefined) {
      const maxOrderResult = await pool.query('SELECT MAX(sort_order) as max FROM menu_categories WHERE shop_id = $1', [shopId]);
      order = (maxOrderResult.rows[0].max || 0) + 1;
    }
    const result = await pool.query(
      `INSERT INTO menu_categories (shop_id, name, sort_order)
       VALUES ($1, $2, $3)
       RETURNING id, shop_id as "shopId", name, sort_order as "sortOrder"`,
      [shopId, name, order]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error creating category:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PATCH /api/admin/menu/categories/:id (update category name or sort order)
router.patch('/menu/categories/:id', authenticateJWT, adminOnly, async (req: AuthenticatedRequest, res: Response) => {
  const catId = parseInt(req.params.id, 10);
  const { name, sortOrder } = req.body;
  try {
    const result = await pool.query(
      `UPDATE menu_categories
       SET name = COALESCE($1, name),
           sort_order = COALESCE($2, sort_order)
       WHERE id = $3
       RETURNING id, shop_id as "shopId", name, sort_order as "sortOrder"`,
      [name, sortOrder, catId]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Category not found' });
    }
    res.status(200).json(result.rows[0]);
  } catch (error) {
    console.error('Error updating category:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /api/admin/menu/categories/:id (delete a category)
router.delete('/menu/categories/:id', authenticateJWT, adminOnly, async (req: AuthenticatedRequest, res: Response) => {
  const catId = parseInt(req.params.id, 10);
  try {
    const itemsImages = await pool.query(
      `SELECT image_key FROM menu_items WHERE category_id = $1`,
      [catId]
    );

    for (const item of itemsImages.rows) {
      const itemImageKey = item.image_key;
      if (itemImageKey && itemImageKey.startsWith('/uploads/')) {
        const uploadDir = process.env.UPLOAD_DIR || './uploads';
        const filename = itemImageKey.replace('/uploads/', '');
        const filePath = path.resolve(uploadDir, filename);
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      }
    }

    const result = await pool.query('DELETE FROM menu_categories WHERE id = $1 RETURNING id', [catId]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Category not found' });
    }
    res.status(200).json({ message: 'Category deleted successfully' });
  } catch (error) {
    console.error('Error deleting category:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/admin/menu/shops/:id/image (upload shop banner/logo image)
router.post('/menu/shops/:id/image', authenticateJWT, adminOnly, upload.single('file'), async (req: AuthenticatedRequest, res: Response) => {
  const shopId = parseInt(req.params.id, 10);
  const file = req.file;
  if (!file) return res.status(400).json({ error: 'No file uploaded' });
  try {
    const check = await pool.query('SELECT id FROM menu_shops WHERE id = $1', [shopId]);
    if (check.rows.length === 0) {
      if (fs.existsSync(file.path)) fs.unlinkSync(file.path);
      return res.status(404).json({ error: 'Shop not found' });
    }
    const imageKey = `/uploads/${file.filename}`;
    await pool.query('UPDATE menu_shops SET image_key = $1 WHERE id = $2', [imageKey, shopId]);
    res.status(200).json({ message: 'Shop image uploaded', imageKey });
  } catch (error) {
    if (file && fs.existsSync(file.path)) fs.unlinkSync(file.path);
    console.error('Error uploading shop image:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/admin/menu/items (create a new menu item)
router.post('/menu/items', authenticateJWT, adminOnly, async (req: AuthenticatedRequest, res: Response) => {
  const { categoryId, name, price, description, emoji, isAvailable, allowSize, allowSugar, allowIce, allowAddons } = req.body;
  if (!categoryId || !name || price === undefined) {
    return res.status(400).json({ error: 'Category ID, name, and price are required' });
  }
  try {
    const result = await pool.query(
      `INSERT INTO menu_items (category_id, name, price, description, emoji, is_available, allow_size, allow_sugar, allow_ice, allow_addons)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING id, category_id as "categoryId", name, price, description, image_key as "imageKey", emoji, is_available as "isAvailable",
                 allow_size as "allowSize", allow_sugar as "allowSugar", allow_ice as "allowIce", allow_addons as "allowAddons"`,
      [
        categoryId,
        name,
        price,
        description || '',
        emoji || '🧋',
        isAvailable !== false,
        allowSize !== false,
        allowSugar !== false,
        allowIce !== false,
        allowAddons !== false
      ]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error creating menu item:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /api/admin/menu/items/:id (delete a menu item)
router.delete('/menu/items/:id', authenticateJWT, adminOnly, async (req: AuthenticatedRequest, res: Response) => {
  const itemId = parseInt(req.params.id, 10);
  try {
    const checkItem = await pool.query('SELECT image_key FROM menu_items WHERE id = $1', [itemId]);
    if (checkItem.rows.length === 0) {
      return res.status(404).json({ error: 'Menu item not found' });
    }
    // Delete physical uploaded image file if exists
    const imageKey = checkItem.rows[0].image_key;
    if (imageKey && imageKey.startsWith('/uploads/')) {
      const uploadDir = process.env.UPLOAD_DIR || './uploads';
      const filename = imageKey.replace('/uploads/', '');
      const filePath = path.resolve(uploadDir, filename);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }
    await pool.query('DELETE FROM menu_items WHERE id = $1', [itemId]);
    res.status(200).json({ message: 'Menu item deleted successfully' });
  } catch (error) {
    console.error('Error deleting menu item:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/admin/menu/addons (create a new addon)
router.post('/menu/addons', authenticateJWT, adminOnly, async (req: AuthenticatedRequest, res: Response) => {
  const { name, price, emoji } = req.body;
  if (!name || price === undefined) {
    return res.status(400).json({ error: 'Name and price are required' });
  }
  try {
    const result = await pool.query(
      `INSERT INTO menu_addons (name, price, emoji)
       VALUES ($1, $2, $3)
       RETURNING id, name, price, emoji`,
      [name, price, emoji || '🫧']
    );
    res.status(201).json({
      ...result.rows[0],
      price: parseFloat(result.rows[0].price)
    });
  } catch (error) {
    console.error('Error creating addon:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PATCH /api/admin/menu/addons/:id (update addon details)
router.patch('/menu/addons/:id', authenticateJWT, adminOnly, async (req: AuthenticatedRequest, res: Response) => {
  const addonId = parseInt(req.params.id, 10);
  const { name, price, emoji } = req.body;
  try {
    const result = await pool.query(
      `UPDATE menu_addons
       SET name = COALESCE($1, name),
           price = COALESCE($2, price),
           emoji = COALESCE($3, emoji)
       WHERE id = $4
       RETURNING id, name, price, emoji`,
      [name, price, emoji, addonId]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Addon not found' });
    }
    res.status(200).json({
      ...result.rows[0],
      price: parseFloat(result.rows[0].price)
    });
  } catch (error) {
    console.error('Error updating addon:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /api/admin/menu/addons/:id (delete an addon)
router.delete('/menu/addons/:id', authenticateJWT, adminOnly, async (req: AuthenticatedRequest, res: Response) => {
  const addonId = parseInt(req.params.id, 10);
  try {
    const result = await pool.query('DELETE FROM menu_addons WHERE id = $1 RETURNING id', [addonId]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Addon not found' });
    }
    res.status(200).json({ message: 'Addon deleted successfully' });
  } catch (error) {
    console.error('Error deleting addon:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/admin/menu/sizes (create a new size option)
router.post('/menu/sizes', authenticateJWT, adminOnly, async (req: AuthenticatedRequest, res: Response) => {
  const { name, priceAdjustment } = req.body;
  if (!name || priceAdjustment === undefined) {
    return res.status(400).json({ error: 'Name and price adjustment are required' });
  }
  try {
    const result = await pool.query(
      `INSERT INTO menu_sizes (name, price_adjustment)
       VALUES ($1, $2)
       RETURNING id, name, price_adjustment as "priceAdjustment"`,
      [name, priceAdjustment]
    );
    res.status(201).json({
      ...result.rows[0],
      priceAdjustment: parseFloat(result.rows[0].priceAdjustment)
    });
  } catch (error) {
    console.error('Error creating size:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PATCH /api/admin/menu/sizes/:id (update size option details)
router.patch('/menu/sizes/:id', authenticateJWT, adminOnly, async (req: AuthenticatedRequest, res: Response) => {
  const sizeId = parseInt(req.params.id, 10);
  const { name, priceAdjustment } = req.body;
  try {
    const result = await pool.query(
      `UPDATE menu_sizes
       SET name = COALESCE($1, name),
           price_adjustment = COALESCE($2, price_adjustment)
       WHERE id = $3
       RETURNING id, name, price_adjustment as "priceAdjustment"`,
      [name, priceAdjustment, sizeId]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Size option not found' });
    }
    res.status(200).json({
      ...result.rows[0],
      priceAdjustment: parseFloat(result.rows[0].priceAdjustment)
    });
  } catch (error) {
    console.error('Error updating size:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /api/admin/menu/sizes/:id (delete a size option)
router.delete('/menu/sizes/:id', authenticateJWT, adminOnly, async (req: AuthenticatedRequest, res: Response) => {
  const sizeId = parseInt(req.params.id, 10);
  try {
    const result = await pool.query('DELETE FROM menu_sizes WHERE id = $1 RETURNING id', [sizeId]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Size option not found' });
    }
    res.status(200).json({ message: 'Size option deleted successfully' });
  } catch (error) {
    console.error('Error deleting size option:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/admin/menu/sugar-levels (create a new sugar level)
router.post('/menu/sugar-levels', authenticateJWT, adminOnly, async (req: AuthenticatedRequest, res: Response) => {
  const { name } = req.body;
  if (!name) {
    return res.status(400).json({ error: 'Name is required' });
  }
  try {
    const result = await pool.query(
      `INSERT INTO menu_sugar_levels (name)
       VALUES ($1)
       RETURNING id, name`,
      [name]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error creating sugar level:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /api/admin/menu/sugar-levels/:id (delete a sugar level)
router.delete('/menu/sugar-levels/:id', authenticateJWT, adminOnly, async (req: AuthenticatedRequest, res: Response) => {
  const levelId = parseInt(req.params.id, 10);
  try {
    const result = await pool.query('DELETE FROM menu_sugar_levels WHERE id = $1 RETURNING id', [levelId]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Sugar level not found' });
    }
    res.status(200).json({ message: 'Sugar level deleted successfully' });
  } catch (error) {
    console.error('Error deleting sugar level:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/admin/menu/ice-levels (create a new ice level)
router.post('/menu/ice-levels', authenticateJWT, adminOnly, async (req: AuthenticatedRequest, res: Response) => {
  const { name } = req.body;
  if (!name) {
    return res.status(400).json({ error: 'Name is required' });
  }
  try {
    const result = await pool.query(
      `INSERT INTO menu_ice_levels (name)
       VALUES ($1)
       RETURNING id, name`,
      [name]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error creating ice level:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /api/admin/menu/ice-levels/:id (delete an ice level)
router.delete('/menu/ice-levels/:id', authenticateJWT, adminOnly, async (req: AuthenticatedRequest, res: Response) => {
  const levelId = parseInt(req.params.id, 10);
  try {
    const result = await pool.query('DELETE FROM menu_ice_levels WHERE id = $1 RETURNING id', [levelId]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Ice level not found' });
    }
    res.status(200).json({ message: 'Ice level deleted successfully' });
  } catch (error) {
    console.error('Error deleting ice level:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PATCH /api/admin/menu/sugar-levels/:id (update sugar level details)
router.patch('/menu/sugar-levels/:id', authenticateJWT, adminOnly, async (req: AuthenticatedRequest, res: Response) => {
  const levelId = parseInt(req.params.id, 10);
  const { name } = req.body;
  if (!name) {
    return res.status(400).json({ error: 'Name is required' });
  }
  try {
    const result = await pool.query(
      `UPDATE menu_sugar_levels
       SET name = $1
       WHERE id = $2
       RETURNING id, name`,
      [name, levelId]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Sugar level not found' });
    }
    res.status(200).json(result.rows[0]);
  } catch (error) {
    console.error('Error updating sugar level:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PATCH /api/admin/menu/ice-levels/:id (update ice level details)
router.patch('/menu/ice-levels/:id', authenticateJWT, adminOnly, async (req: AuthenticatedRequest, res: Response) => {
  const levelId = parseInt(req.params.id, 10);
  const { name } = req.body;
  if (!name) {
    return res.status(400).json({ error: 'Name is required' });
  }
  try {
    const result = await pool.query(
      `UPDATE menu_ice_levels
       SET name = $1
       WHERE id = $2
       RETURNING id, name`,
      [name, levelId]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Ice level not found' });
    }
    res.status(200).json(result.rows[0]);
  } catch (error) {
    console.error('Error updating ice level:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
