import { Router, Response } from 'express';
import { pool } from '../db';
import { AuthenticatedRequest, authenticateJWT, adminOnly } from '../middleware/auth';
import { onlineUsers } from '../socket';

const router = Router();

const SIZE_OPTIONS = [
  { id: 1, name: 'Medium', priceAdjustment: 0.00 },
  { id: 2, name: 'Large', priceAdjustment: 20.00 },
  { id: 3, name: 'Extra Large', priceAdjustment: 35.00 },
];

// GET /api/orders/sizes - Get available sizes with price adjustments
router.get('/sizes', async (_req, res: Response) => {
  try {
    const result = await pool.query('SELECT id, name, price_adjustment as "priceAdjustment" FROM menu_sizes ORDER BY id');
    res.json(result.rows.map((row: any) => ({
      ...row,
      priceAdjustment: parseFloat(row.priceAdjustment),
    })));
  } catch (error) {
    console.error('Error fetching sizes:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/orders/sugar-levels - Get available sugar levels
router.get('/sugar-levels', async (_req, res: Response) => {
  try {
    const result = await pool.query('SELECT id, name FROM menu_sugar_levels ORDER BY id');
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching sugar levels:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/orders/ice-levels - Get available ice levels
router.get('/ice-levels', async (_req, res: Response) => {
  try {
    const result = await pool.query('SELECT id, name FROM menu_ice_levels ORDER BY id');
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching ice levels:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/orders/addons - Get all addons
router.get('/addons', async (_req, res: Response) => {
  try {
    const result = await pool.query(
      'SELECT id, name, price, emoji FROM menu_addons ORDER BY id'
    );
    res.json(result.rows.map((row: any) => ({
      ...row,
      price: parseFloat(row.price),
    })));
  } catch (error) {
    console.error('Error fetching addons:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/orders/stats/summary - Get order statistics (admin)
router.get('/stats/summary', authenticateJWT, adminOnly, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    // Total orders & revenue
    const totalsQuery = await pool.query(
      `SELECT COUNT(*) as total_orders, COALESCE(SUM(total), 0) as total_revenue FROM orders`
    );
    const totalOrders = parseInt(totalsQuery.rows[0].total_orders, 10);
    const totalRevenue = parseFloat(totalsQuery.rows[0].total_revenue);

    // Orders by status
    const statusQuery = await pool.query(
      `SELECT status, COUNT(*) as count FROM orders GROUP BY status ORDER BY status`
    );
    const ordersByStatus: { [key: string]: number } = {};
    statusQuery.rows.forEach((row) => {
      ordersByStatus[row.status] = parseInt(row.count, 10);
    });

    // Popular items (top 10)
    const popularQuery = await pool.query(
      `SELECT oi.item_name as "itemName", SUM(oi.quantity) as "totalQuantity", SUM(oi.subtotal) as "totalRevenue"
       FROM order_items oi
       JOIN orders o ON oi.order_id = o.id
       WHERE o.status != 'cancelled'
       GROUP BY oi.item_name
       ORDER BY "totalQuantity" DESC
       LIMIT 10`
    );
    const popularItems = popularQuery.rows.map((row) => ({
      itemName: row.itemName,
      totalQuantity: parseInt(row.totalQuantity, 10),
      totalRevenue: parseFloat(row.totalRevenue),
    }));

    // Revenue by shop
    const revenueByShopQuery = await pool.query(
      `SELECT ms.name as "shopName", ms.logo_emoji as "logoEmoji",
              COALESCE(SUM(oi.subtotal), 0) as "totalRevenue", COALESCE(SUM(oi.quantity), 0) as "totalItems"
       FROM menu_shops ms
       LEFT JOIN menu_categories mc ON ms.id = mc.shop_id
       LEFT JOIN menu_items mi ON mc.id = mi.category_id
       LEFT JOIN order_items oi ON mi.id = oi.menu_item_id
       LEFT JOIN orders o ON oi.order_id = o.id AND o.status != 'cancelled'
       GROUP BY ms.id, ms.name, ms.logo_emoji
       ORDER BY "totalRevenue" DESC`
    );
    const revenueByShop = revenueByShopQuery.rows.map((row) => ({
      shopName: row.shopName,
      logoEmoji: row.logoEmoji,
      totalRevenue: parseFloat(row.totalRevenue),
      totalItems: parseInt(row.totalItems, 10),
    }));

    res.json({
      totalOrders,
      totalRevenue,
      ordersByStatus,
      popularItems,
      revenueByShop,
    });
  } catch (error) {
    console.error('Error fetching order stats:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/orders/menu - Get full menu (shops with categories, items, addons)
router.get('/menu', async (_req, res: Response) => {
  try {
    const shopsResult = await pool.query(
      `SELECT id, name, slug, logo_emoji as "logoEmoji", brand_color as "brandColor", image_key as "imageKey", created_at as "createdAt"
       FROM menu_shops ORDER BY id`
    );

    const categoriesResult = await pool.query(
      `SELECT id, shop_id as "shopId", name, sort_order as "sortOrder"
       FROM menu_categories ORDER BY sort_order`
    );

    const itemsResult = await pool.query(
      `SELECT id, category_id as "categoryId", name, price, description, image_key as "imageKey",
              emoji, is_available as "isAvailable",
              allow_size as "allowSize", allow_sugar as "allowSugar", allow_ice as "allowIce", allow_addons as "allowAddons"
       FROM menu_items ORDER BY id`
    );

    const addonsResult = await pool.query(
      'SELECT id, name, price, emoji FROM menu_addons ORDER BY id'
    );

    // Build nested structure
    const shops = shopsResult.rows.map((shop) => {
      const categories = categoriesResult.rows
        .filter((cat) => cat.shopId === shop.id)
        .map((cat) => {
          const items = itemsResult.rows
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
            }));
          return {
            id: cat.id,
            name: cat.name,
            sortOrder: cat.sortOrder,
            items,
          };
        });
      return {
        id: shop.id,
        name: shop.name,
        slug: shop.slug,
        logoEmoji: shop.logoEmoji,
        brandColor: shop.brandColor,
        imageKey: shop.imageKey,
        categories,
      };
    });

    const sizesResult = await pool.query('SELECT id, name, price_adjustment as "priceAdjustment" FROM menu_sizes ORDER BY id');

    res.json({
      shops,
      addons: addonsResult.rows.map((a) => ({
        id: a.id,
        name: a.name,
        price: parseFloat(a.price),
        emoji: a.emoji,
      })),
      sizes: sizesResult.rows.map((row: any) => ({
        ...row,
        priceAdjustment: parseFloat(row.priceAdjustment),
      })),
    });
  } catch (error) {
    console.error('Error fetching menu:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/orders/menu/:shopSlug - Get menu for specific shop
router.get('/menu/:shopSlug', async (req, res: Response) => {
  const { shopSlug } = req.params;

  try {
    const shopResult = await pool.query(
      `SELECT id, name, slug, logo_emoji as "logoEmoji", brand_color as "brandColor"
       FROM menu_shops WHERE slug = $1`,
      [shopSlug]
    );

    if (shopResult.rows.length === 0) {
      return res.status(404).json({ error: 'Shop not found' });
    }

    const shop = shopResult.rows[0];

    const categoriesResult = await pool.query(
      `SELECT mc.id, mc.name, mc.sort_order as "sortOrder"
       FROM menu_categories mc
       WHERE mc.shop_id = $1
       ORDER BY mc.sort_order`,
      [shop.id]
    );

    const categoryIds = categoriesResult.rows.map((c) => c.id);

    let items: any[] = [];
    if (categoryIds.length > 0) {
      const itemsResult = await pool.query(
        `SELECT id, category_id as "categoryId", name, price, description, image_key as "imageKey",
                emoji, is_available as "isAvailable",
                allow_size as "allowSize", allow_sugar as "allowSugar", allow_ice as "allowIce", allow_addons as "allowAddons"
         FROM menu_items
         WHERE category_id = ANY($1)
         ORDER BY id`,
        [categoryIds]
      );
      items = itemsResult.rows;
    }

    const categories = categoriesResult.rows.map((cat) => ({
      id: cat.id,
      name: cat.name,
      sortOrder: cat.sortOrder,
      items: items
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

    const addonsResult = await pool.query(
      'SELECT id, name, price, emoji FROM menu_addons ORDER BY id'
    );

    const sizesResult = await pool.query('SELECT id, name, price_adjustment as "priceAdjustment" FROM menu_sizes ORDER BY id');

    res.json({
      shop: {
        id: shop.id,
        name: shop.name,
        slug: shop.slug,
        logoEmoji: shop.logoEmoji,
        brandColor: shop.brandColor,
        categories,
      },
      addons: addonsResult.rows.map((a) => ({
        id: a.id,
        name: a.name,
        price: parseFloat(a.price),
        emoji: a.emoji,
      })),
      sizes: sizesResult.rows.map((row: any) => ({
        ...row,
        priceAdjustment: parseFloat(row.priceAdjustment),
      })),
    });
  } catch (error) {
    console.error('Error fetching shop menu:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/orders - Create a new order
router.post('/', authenticateJWT, async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  const { items, notes, customerName } = req.body;

  if (!items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Order must contain at least one item' });
  }

  const resolvedCustomerName = customerName || req.user?.username || 'Guest';

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const dbSizesResult = await client.query('SELECT name, price_adjustment as "priceAdjustment" FROM menu_sizes');
    const dbSizes = dbSizesResult.rows.map((row: any) => ({
      name: row.name,
      priceAdjustment: parseFloat(row.priceAdjustment)
    }));

    let orderTotal = 0;
    const orderItemsData: any[] = [];

    for (const item of items) {
      const { menuItemId, quantity = 1, size = 'Medium', sugarLevel = '100%', iceLevel = 'Normal Ice', addons = [] } = item;

      if (!menuItemId || quantity < 1) {
        await client.query('ROLLBACK');
        return res.status(400).json({ error: 'Invalid item data: menuItemId and quantity are required' });
      }

      // Fetch menu item
      const menuItemResult = await client.query(
        'SELECT id, name, price, is_available FROM menu_items WHERE id = $1',
        [menuItemId]
      );

      if (menuItemResult.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: `Menu item with id ${menuItemId} not found` });
      }

      const menuItem = menuItemResult.rows[0];

      if (!menuItem.is_available) {
        await client.query('ROLLBACK');
        return res.status(400).json({ error: `${menuItem.name} is currently unavailable` });
      }

      // Calculate price
      let basePrice = parseFloat(menuItem.price);

      // Size adjustment
      const sizeOption = dbSizes.find((s) => s.name === size);
      if (sizeOption) {
        basePrice += sizeOption.priceAdjustment;
      }

      // Addons price
      let addonsPrice = 0;
      if (addons && Array.isArray(addons)) {
        for (const addon of addons) {
          addonsPrice += parseFloat(addon.price) || 0;
        }
      }

      const subtotal = (basePrice + addonsPrice) * quantity;
      orderTotal += subtotal;

      orderItemsData.push({
        menuItemId,
        itemName: menuItem.name,
        itemPrice: basePrice,
        quantity,
        size,
        sugarLevel,
        iceLevel,
        addons: addons.length > 0 ? JSON.stringify(addons) : null,
        addonsPrice,
        subtotal,
      });
    }

    // Insert order
    const orderResult = await client.query(
      `INSERT INTO orders (user_id, customer_name, total, status, notes)
       VALUES ($1, $2, $3, 'pending', $4)
       RETURNING id, user_id, customer_name, total, status, notes, created_at, updated_at`,
      [userId, resolvedCustomerName, orderTotal, notes || null]
    );

    const order = orderResult.rows[0];

    // Insert order items
    const insertedItems: any[] = [];
    for (const oi of orderItemsData) {
      const oiResult = await client.query(
        `INSERT INTO order_items (order_id, menu_item_id, item_name, item_price, quantity, size, sugar_level, ice_level, addons, addons_price, subtotal)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         RETURNING id, menu_item_id as "menuItemId", item_name as "itemName", item_price as "itemPrice",
                   quantity, size, sugar_level as "sugarLevel", ice_level as "iceLevel", addons, addons_price as "addonsPrice", subtotal`,
        [order.id, oi.menuItemId, oi.itemName, oi.itemPrice, oi.quantity, oi.size, oi.sugarLevel, oi.iceLevel, oi.addons, oi.addonsPrice, oi.subtotal]
      );
      const insertedItem = oiResult.rows[0];
      insertedItem.addons = insertedItem.addons ? JSON.parse(insertedItem.addons) : [];
      insertedItem.itemPrice = parseFloat(insertedItem.itemPrice);
      insertedItem.addonsPrice = parseFloat(insertedItem.addonsPrice);
      insertedItem.subtotal = parseFloat(insertedItem.subtotal);
      insertedItems.push(insertedItem);
    }

    await client.query('COMMIT');

    const responseOrder = {
      id: order.id,
      userId: order.user_id,
      customerName: order.customer_name,
      total: parseFloat(order.total),
      status: order.status,
      notes: order.notes,
      createdAt: order.created_at,
      updatedAt: order.updated_at,
      items: insertedItems,
    };

    // Emit socket event for new order (notify admins)
    const io = req.app.get('io');
    if (io) {
      io.emit('new-order', responseOrder);
    }

    // Direct the order to administrator(s) via a direct message containing full order details
    try {
      const adminsResult = await pool.query('SELECT id FROM users WHERE is_admin = true');
      const adminIds = adminsResult.rows.map((r: any) => r.id);

      for (const adminId of adminIds) {
        if (adminId !== userId) {
          // 1. Find or create a DM room between the user and this admin
          let roomId: number;
          const existingRoom = await pool.query(
            `SELECT r.id
             FROM chat_rooms r
             JOIN room_members rm1 ON r.id = rm1.room_id AND rm1.user_id = $1
             JOIN room_members rm2 ON r.id = rm2.room_id AND rm2.user_id = $2
             WHERE r.is_group = false
             LIMIT 1`,
            [userId, adminId]
          );

          if (existingRoom.rows.length > 0) {
            roomId = existingRoom.rows[0].id;
          } else {
            // Create a DM room
            const createRoom = await pool.query(
              `INSERT INTO chat_rooms (name, is_group, created_by)
               VALUES ('Direct Chat', false, $1)
               RETURNING id`,
              [userId]
            );
            roomId = createRoom.rows[0].id;

            // Add members
            await pool.query(
              'INSERT INTO room_members (room_id, user_id) VALUES ($1, $2), ($1, $3)',
              [roomId, userId, adminId]
            );
          }

          // 2. Insert the status command message
          const orderMessageContent = `[COMMAND:status:${order.id}]`;
          const msgInsert = await pool.query(
            `INSERT INTO messages (room_id, sender_id, content, message_type)
             VALUES ($1, $2, $3, 'text')
             RETURNING id, created_at`,
            [roomId, userId, orderMessageContent]
          );
          const msgRow = msgInsert.rows[0];

          // 3. Fetch sender information
          const senderResult = await pool.query(
            'SELECT id, username, display_name as "displayName", avatar_url as "avatarUrl" FROM users WHERE id = $1',
            [userId]
          );
          const sender = senderResult.rows[0];

          const fullMessage = {
            id: msgRow.id,
            roomId: roomId,
            content: orderMessageContent,
            messageType: 'text',
            createdAt: msgRow.created_at,
            sender: {
              id: sender.id,
              username: sender.username,
              displayName: sender.displayName,
              avatarUrl: sender.avatarUrl,
            },
            file: null,
          };

          // 4. Force user and admin socket connections to join the room channel
          const userSocketIds = onlineUsers.get(userId || 0);
          if (userSocketIds && io) {
            userSocketIds.forEach((sId: string) => {
              const s = io.sockets.sockets.get(sId);
              if (s) s.join(`room_${roomId}`);
            });
          }

          const adminSocketIds = onlineUsers.get(adminId);
          if (adminSocketIds && io) {
            adminSocketIds.forEach((sId: string) => {
              const s = io.sockets.sockets.get(sId);
              if (s) s.join(`room_${roomId}`);
            });
          }

          // 5. Emit socket event
          if (io) {
            io.to(`room_${roomId}`).emit('new-message', fullMessage);
          }
        }
      }
    } catch (msgErr) {
      console.error('Failed to send order DM notification to admin:', msgErr);
    }

    res.status(201).json(responseOrder);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error creating order:', error);
    res.status(500).json({ error: 'Internal server error' });
  } finally {
    client.release();
  }
});

// GET /api/orders - Get all orders (admin) or user's orders
router.get('/', authenticateJWT, async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  const isAdmin = req.user?.isAdmin;
  const { status, limit = '50', offset = '0' } = req.query;

  try {
    let queryText: string;
    const queryParams: any[] = [];
    let paramIdx = 1;

    if (isAdmin) {
      queryText = `SELECT o.id, o.user_id as "userId", o.customer_name as "customerName",
                          o.total, o.status, o.notes, o.admin_note as "adminNote", o.created_at as "createdAt", o.updated_at as "updatedAt",
                          u.username
                   FROM orders o
                   LEFT JOIN users u ON o.user_id = u.id`;
    } else {
      queryText = `SELECT o.id, o.user_id as "userId", o.customer_name as "customerName",
                          o.total, o.status, o.notes, o.admin_note as "adminNote", o.created_at as "createdAt", o.updated_at as "updatedAt"
                   FROM orders o
                   WHERE o.user_id = $${paramIdx}`;
      queryParams.push(userId);
      paramIdx++;
    }

    if (status) {
      if (isAdmin && queryParams.length === 0) {
        queryText += ` WHERE o.status = $${paramIdx}`;
      } else {
        queryText += ` AND o.status = $${paramIdx}`;
      }
      queryParams.push(status);
      paramIdx++;
    }

    queryText += ` ORDER BY o.created_at DESC LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`;
    queryParams.push(parseInt(limit as string, 10), parseInt(offset as string, 10));

    const result = await pool.query(queryText, queryParams);

    const orders = result.rows.map((row) => ({
      ...row,
      total: parseFloat(row.total),
    }));

    res.json(orders);
  } catch (error) {
    console.error('Error fetching orders:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/orders/:id - Get single order with items
router.get('/:id', authenticateJWT, async (req: AuthenticatedRequest, res: Response) => {
  const orderId = parseInt(req.params.id, 10);
  const userId = req.user?.id;
  const isAdmin = req.user?.isAdmin;

  try {
    const orderResult = await pool.query(
      `SELECT o.id, o.user_id as "userId", o.customer_name as "customerName",
              o.total, o.status, o.notes, o.admin_note as "adminNote", o.created_at as "createdAt", o.updated_at as "updatedAt",
              u.username
       FROM orders o
       LEFT JOIN users u ON o.user_id = u.id
       WHERE o.id = $1`,
      [orderId]
    );

    if (orderResult.rows.length === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const order = orderResult.rows[0];

    // Non-admin can only view their own orders
    if (!isAdmin && order.userId !== userId) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    // Fetch order items with shop name
    const itemsResult = await pool.query(
      `SELECT oi.id, oi.menu_item_id as "menuItemId", oi.item_name as "itemName",
              oi.item_price as "itemPrice", oi.quantity, oi.size,
              oi.sugar_level as "sugarLevel", oi.ice_level as "iceLevel",
              oi.addons, oi.addons_price as "addonsPrice", oi.subtotal,
              mi.emoji, mi.description as "description",
              ms.name as "shopName", ms.brand_color as "shopColor", ms.logo_emoji as "shopEmoji"
       FROM order_items oi
       LEFT JOIN menu_items mi ON oi.menu_item_id = mi.id
       LEFT JOIN menu_categories mc ON mi.category_id = mc.id
       LEFT JOIN menu_shops ms ON mc.shop_id = ms.id
       WHERE oi.order_id = $1
       ORDER BY oi.id`,
      [orderId]
    );

    const items = itemsResult.rows.map((item) => ({
      ...item,
      itemPrice: parseFloat(item.itemPrice),
      addonsPrice: parseFloat(item.addonsPrice),
      subtotal: parseFloat(item.subtotal),
      addons: item.addons ? JSON.parse(item.addons) : [],
    }));

    res.json({
      ...order,
      total: parseFloat(order.total),
      items,
    });
  } catch (error) {
    console.error('Error fetching order:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PATCH /api/orders/:id/status - Update order status (admin only)
router.patch('/:id/status', authenticateJWT, adminOnly, async (req: AuthenticatedRequest, res: Response) => {
  const orderId = parseInt(req.params.id, 10);
  const { status, adminNote } = req.body;

  const validStatuses = ['pending', 'preparing', 'ready', 'delivered', 'cancelled'];
  if (!status || !validStatuses.includes(status)) {
    return res.status(400).json({ error: `Invalid status. Must be one of: ${validStatuses.join(', ')}` });
  }

  try {
    const result = await pool.query(
      `UPDATE orders SET status = $1, admin_note = COALESCE($2, admin_note), updated_at = NOW()
       WHERE id = $3
       RETURNING id, user_id as "userId", customer_name as "customerName", total, status, notes, admin_note as "adminNote",
                 created_at as "createdAt", updated_at as "updatedAt"`,
      [status, adminNote !== undefined ? adminNote : null, orderId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const order = {
      ...result.rows[0],
      total: parseFloat(result.rows[0].total),
    };

    // Fetch full order items with shop info for the notification
    const updatedItemsResult = await pool.query(
      `SELECT oi.id, oi.menu_item_id as "menuItemId", oi.item_name as "itemName",
              oi.item_price as "itemPrice", oi.quantity, oi.size,
              oi.sugar_level as "sugarLevel", oi.ice_level as "iceLevel",
              oi.addons, oi.addons_price as "addonsPrice", oi.subtotal,
              mi.emoji, mi.description as "description",
              ms.name as "shopName", ms.brand_color as "shopColor", ms.logo_emoji as "shopEmoji"
       FROM order_items oi
       LEFT JOIN menu_items mi ON oi.menu_item_id = mi.id
       LEFT JOIN menu_categories mc ON mi.category_id = mc.id
       LEFT JOIN menu_shops ms ON mc.shop_id = ms.id
       WHERE oi.order_id = $1
       ORDER BY oi.id`,
      [orderId]
    );

    const updatedItems = updatedItemsResult.rows.map((item: any) => ({
      ...item,
      itemPrice: parseFloat(item.itemPrice),
      addonsPrice: parseFloat(item.addonsPrice),
      subtotal: parseFloat(item.subtotal),
      addons: item.addons ? JSON.parse(item.addons) : [],
    }));

    // Emit socket event for status update with full order details
    const io = req.app.get('io');
    if (io) {
      io.emit('order-status-update', {
        orderId: order.id,
        userId: order.userId,
        status: order.status,
        customerName: order.customerName,
        total: order.total,
        notes: order.notes,
        adminNote: order.adminNote,
        updatedAt: order.updatedAt,
        items: updatedItems,
      });
    }

    // Direct the status update note to the user who ordered via a direct message
    try {
      const orderUser = order.userId;
      const adminId = req.user?.id;

      if (orderUser && adminId && orderUser !== adminId) {
        // 1. Find or create a DM room between the user and this admin
        let roomId: number;
        const existingRoom = await pool.query(
          `SELECT r.id
           FROM chat_rooms r
           JOIN room_members rm1 ON r.id = rm1.room_id AND rm1.user_id = $1
           JOIN room_members rm2 ON r.id = rm2.room_id AND rm2.user_id = $2
           WHERE r.is_group = false
           LIMIT 1`,
          [orderUser, adminId]
        );

        if (existingRoom.rows.length > 0) {
          roomId = existingRoom.rows[0].id;
        } else {
          // Create DM room
          const createRoom = await pool.query(
            `INSERT INTO chat_rooms (name, is_group, created_by)
             VALUES ('Direct Chat', false, $1)
             RETURNING id`,
            [adminId]
          );
          roomId = createRoom.rows[0].id;

          // Add members
          await pool.query(
            'INSERT INTO room_members (room_id, user_id) VALUES ($1, $2), ($1, $3)',
            [roomId, orderUser, adminId]
          );
        }

        // 2. Insert message content detailing status and notes
        const statusMsg = `Your order #${order.id} status has been updated to **${status}**.${adminNote ? `\n\n**Note from shop:** ${adminNote}` : ''}`;
        const msgInsert = await pool.query(
          `INSERT INTO messages (room_id, sender_id, content, message_type)
           VALUES ($1, $2, $3, 'text')
           RETURNING id, created_at`,
          [roomId, adminId, statusMsg]
        );
        const msgRow = msgInsert.rows[0];

        // 3. Fetch sender information
        const senderResult = await pool.query(
          'SELECT id, username, display_name as "displayName", avatar_url as "avatarUrl" FROM users WHERE id = $1',
          [adminId]
        );
        const sender = senderResult.rows[0];

        const fullMessage = {
          id: msgRow.id,
          roomId: roomId,
          content: statusMsg,
          messageType: 'text',
          createdAt: msgRow.created_at,
          sender: {
            id: sender.id,
            username: sender.username,
            displayName: sender.displayName,
            avatarUrl: sender.avatarUrl,
          },
          file: null,
        };

        // 4. Force user and admin sockets to join the channel
        const userSocketIds = onlineUsers.get(orderUser);
        if (userSocketIds && io) {
          userSocketIds.forEach((sId: string) => {
            const s = io.sockets.sockets.get(sId);
            if (s) s.join(`room_${roomId}`);
          });
        }
        const adminSocketIds = onlineUsers.get(adminId);
        if (adminSocketIds && io) {
          adminSocketIds.forEach((sId: string) => {
            const s = io.sockets.sockets.get(sId);
            if (s) s.join(`room_${roomId}`);
          });
        }

        // 5. Emit socket event
        if (io) {
          io.to(`room_${roomId}`).emit('new-message', fullMessage);
        }
      }
    } catch (msgErr) {
      console.error('Failed to send order status DM update to user:', msgErr);
    }

    res.json({ ...order, items: updatedItems });
  } catch (error) {
    console.error('Error updating order status:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PATCH /api/orders/:id/note - Update order admin note and notify customer (admin only)
router.patch('/:id/note', authenticateJWT, adminOnly, async (req: AuthenticatedRequest, res: Response) => {
  const orderId = parseInt(req.params.id, 10);
  const { adminNote } = req.body;

  if (adminNote === undefined) {
    return res.status(400).json({ error: 'adminNote is required' });
  }

  try {
    const result = await pool.query(
      `UPDATE orders SET admin_note = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING id, user_id as "userId", customer_name as "customerName", total, status, notes, admin_note as "adminNote",
                 created_at as "createdAt", updated_at as "updatedAt"`,
      [adminNote, orderId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const order = {
      ...result.rows[0],
      total: parseFloat(result.rows[0].total),
    };

    // Fetch full order items with shop info for the notification
    const updatedItemsResult = await pool.query(
      `SELECT oi.id, oi.menu_item_id as "menuItemId", oi.item_name as "itemName",
              oi.item_price as "itemPrice", oi.quantity, oi.size,
              oi.sugar_level as "sugarLevel", oi.ice_level as "iceLevel",
              oi.addons, oi.addons_price as "addonsPrice", oi.subtotal,
              mi.emoji, mi.description as "description",
              ms.name as "shopName", ms.brand_color as "shopColor", ms.logo_emoji as "shopEmoji"
       FROM order_items oi
       LEFT JOIN menu_items mi ON oi.menu_item_id = mi.id
       LEFT JOIN menu_categories mc ON mi.category_id = mc.id
       LEFT JOIN menu_shops ms ON mc.shop_id = ms.id
       WHERE oi.order_id = $1
       ORDER BY oi.id`,
      [orderId]
    );

    const updatedItems = updatedItemsResult.rows.map((item: any) => ({
      ...item,
      itemPrice: parseFloat(item.itemPrice),
      addonsPrice: parseFloat(item.addonsPrice),
      subtotal: parseFloat(item.subtotal),
      addons: item.addons ? JSON.parse(item.addons) : [],
    }));

    // Emit socket event for status/note update with full order details
    const io = req.app.get('io');
    if (io) {
      io.emit('order-status-update', {
        orderId: order.id,
        userId: order.userId,
        status: order.status,
        customerName: order.customerName,
        total: order.total,
        notes: order.notes,
        adminNote: order.adminNote,
        updatedAt: order.updatedAt,
        items: updatedItems,
      });
    }

    // Direct the note to the user who ordered via a direct message
    try {
      const orderUser = order.userId;
      const adminId = req.user?.id;

      if (orderUser && adminId && orderUser !== adminId) {
        // 1. Find or create a DM room between the user and this admin
        let roomId: number;
        const existingRoom = await pool.query(
          `SELECT r.id
           FROM chat_rooms r
           JOIN room_members rm1 ON r.id = rm1.room_id AND rm1.user_id = $1
           JOIN room_members rm2 ON r.id = rm2.room_id AND rm2.user_id = $2
           WHERE r.is_group = false
           LIMIT 1`,
          [orderUser, adminId]
        );

        if (existingRoom.rows.length > 0) {
          roomId = existingRoom.rows[0].id;
        } else {
          // Create DM room
          const createRoom = await pool.query(
            `INSERT INTO chat_rooms (name, is_group, created_by)
             VALUES ('Direct Chat', false, $1)
             RETURNING id`,
            [adminId]
          );
          roomId = createRoom.rows[0].id;

          // Add members
          await pool.query(
            'INSERT INTO room_members (room_id, user_id) VALUES ($1, $2), ($1, $3)',
            [roomId, orderUser, adminId]
          );
        }

        // 2. Insert message content detailing order update note
        const noteMsg = `**Update for Order #${order.id} (${order.status}):** ${adminNote}`;
        const msgInsert = await pool.query(
          `INSERT INTO messages (room_id, sender_id, content, message_type)
           VALUES ($1, $2, $3, 'text')
           RETURNING id, created_at`,
          [roomId, adminId, noteMsg]
        );
        const msgRow = msgInsert.rows[0];

        // 3. Fetch sender information
        const senderResult = await pool.query(
          'SELECT id, username, display_name as "displayName", avatar_url as "avatarUrl" FROM users WHERE id = $1',
          [adminId]
        );
        const sender = senderResult.rows[0];

        const fullMessage = {
          id: msgRow.id,
          roomId: roomId,
          content: noteMsg,
          messageType: 'text',
          createdAt: msgRow.created_at,
          sender: {
            id: sender.id,
            username: sender.username,
            displayName: sender.displayName,
            avatarUrl: sender.avatarUrl,
          },
          file: null,
        };

        // 4. Force user and admin sockets to join the channel
        const userSocketIds = onlineUsers.get(orderUser);
        if (userSocketIds && io) {
          userSocketIds.forEach((sId: string) => {
            const s = io.sockets.sockets.get(sId);
            if (s) s.join(`room_${roomId}`);
          });
        }
        const adminSocketIds = onlineUsers.get(adminId);
        if (adminSocketIds && io) {
          adminSocketIds.forEach((sId: string) => {
            const s = io.sockets.sockets.get(sId);
            if (s) s.join(`room_${roomId}`);
          });
        }

        // 5. Emit socket event
        if (io) {
          io.to(`room_${roomId}`).emit('new-message', fullMessage);
        }
      }
    } catch (msgErr) {
      console.error('Failed to send order note DM update to user:', msgErr);
    }

    res.json({ ...order, items: updatedItems });
  } catch (error) {
    console.error('Error updating order note:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /api/orders/:id - Cancel order
router.delete('/:id', authenticateJWT, async (req: AuthenticatedRequest, res: Response) => {
  const orderId = parseInt(req.params.id, 10);
  const userId = req.user?.id;
  const isAdmin = req.user?.isAdmin;

  try {
    const orderResult = await pool.query(
      'SELECT id, user_id, status FROM orders WHERE id = $1',
      [orderId]
    );

    if (orderResult.rows.length === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const order = orderResult.rows[0];

    // Non-admin can only cancel their own orders
    if (!isAdmin && order.user_id !== userId) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    // Can only cancel pending orders (unless admin)
    if (!isAdmin && order.status !== 'pending') {
      return res.status(400).json({ error: 'Only pending orders can be cancelled' });
    }

    await pool.query(
      "UPDATE orders SET status = 'cancelled', updated_at = NOW() WHERE id = $1",
      [orderId]
    );

    // Emit socket event
    const io = req.app.get('io');
    if (io) {
      io.emit('order-status-update', {
        orderId: order.id,
        userId: order.user_id,
        status: 'cancelled',
        updatedAt: new Date(),
      });
    }

    res.json({ message: 'Order cancelled successfully' });
  } catch (error) {
    console.error('Error cancelling order:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
