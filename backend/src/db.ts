import { Pool } from 'pg';
import bcrypt from 'bcrypt';
import dotenv from 'dotenv';

dotenv.config();

const connectionString = process.env.DATABASE_URL;

export const pool = new Pool({
  connectionString,
});

const schemaSQL = `
  CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    display_name VARCHAR(100),
    password_hash VARCHAR(255) NOT NULL,
    avatar_url TEXT,
    status VARCHAR(20) DEFAULT 'offline',
    is_admin BOOLEAN DEFAULT false,
    role VARCHAR(50) DEFAULT 'user',
    created_at TIMESTAMP DEFAULT NOW(),
    last_seen TIMESTAMP
  );

  CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
  CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

  CREATE TABLE IF NOT EXISTS chat_rooms (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    is_group BOOLEAN DEFAULT false,
    created_by INT REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP DEFAULT NOW()
  );

  CREATE INDEX IF NOT EXISTS idx_chat_rooms_created_by ON chat_rooms(created_by);

  CREATE TABLE IF NOT EXISTS room_members (
    id SERIAL PRIMARY KEY,
    room_id INT REFERENCES chat_rooms(id) ON DELETE CASCADE,
    user_id INT REFERENCES users(id) ON DELETE CASCADE,
    joined_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(room_id, user_id)
  );

  CREATE INDEX IF NOT EXISTS idx_room_members_room ON room_members(room_id);
  CREATE INDEX IF NOT EXISTS idx_room_members_user ON room_members(user_id);

  CREATE TABLE IF NOT EXISTS files (
    id SERIAL PRIMARY KEY,
    original_name VARCHAR(255) NOT NULL,
    stored_name VARCHAR(255) NOT NULL,
    file_path TEXT NOT NULL,
    file_size BIGINT NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    uploader_id INT REFERENCES users(id) ON DELETE SET NULL,
    room_id INT REFERENCES chat_rooms(id) ON DELETE CASCADE,
    created_at TIMESTAMP DEFAULT NOW()
  );

  CREATE INDEX IF NOT EXISTS idx_files_room ON files(room_id);

  CREATE TABLE IF NOT EXISTS messages (
    id SERIAL PRIMARY KEY,
    room_id INT REFERENCES chat_rooms(id) ON DELETE CASCADE,
    sender_id INT REFERENCES users(id) ON DELETE SET NULL,
    content TEXT,
    message_type VARCHAR(20) DEFAULT 'text',
    file_id INT REFERENCES files(id) ON DELETE SET NULL,
    created_at TIMESTAMP DEFAULT NOW()
  );

  CREATE INDEX IF NOT EXISTS idx_messages_room_created_at ON messages(room_id, created_at DESC);

  CREATE TABLE IF NOT EXISTS refresh_tokens (
    id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(id) ON DELETE CASCADE,
    token TEXT NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
  );

  CREATE INDEX IF NOT EXISTS idx_refresh_tokens_token ON refresh_tokens(token);

  CREATE TABLE IF NOT EXISTS message_reactions (
    id SERIAL PRIMARY KEY,
    message_id INT REFERENCES messages(id) ON DELETE CASCADE,
    user_id INT REFERENCES users(id) ON DELETE CASCADE,
    reaction VARCHAR(20) NOT NULL,
    UNIQUE(message_id, user_id)
  );

  CREATE INDEX IF NOT EXISTS idx_message_reactions_message ON message_reactions(message_id);

  CREATE TABLE IF NOT EXISTS menu_shops (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(50) UNIQUE NOT NULL,
    logo_emoji VARCHAR(10) DEFAULT '☕',
    brand_color VARCHAR(7) NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
  );

  CREATE TABLE IF NOT EXISTS menu_categories (
    id SERIAL PRIMARY KEY,
    shop_id INT REFERENCES menu_shops(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    sort_order INT DEFAULT 0
  );

  CREATE INDEX IF NOT EXISTS idx_menu_categories_shop ON menu_categories(shop_id);

  CREATE TABLE IF NOT EXISTS menu_items (
    id SERIAL PRIMARY KEY,
    category_id INT REFERENCES menu_categories(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    description TEXT,
    image_key VARCHAR(100),
    emoji VARCHAR(10) DEFAULT '🧋',
    is_available BOOLEAN DEFAULT true,
    allow_size BOOLEAN DEFAULT true,
    allow_sugar BOOLEAN DEFAULT true,
    allow_ice BOOLEAN DEFAULT true,
    allow_addons BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT NOW()
  );

  CREATE INDEX IF NOT EXISTS idx_menu_items_category ON menu_items(category_id);

  CREATE TABLE IF NOT EXISTS menu_addons (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    emoji VARCHAR(10) DEFAULT '🫧'
  );

  CREATE TABLE IF NOT EXISTS orders (
    id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(id) ON DELETE SET NULL,
    customer_name VARCHAR(100) NOT NULL,
    total DECIMAL(10,2) NOT NULL,
    status VARCHAR(20) DEFAULT 'pending',
    notes TEXT,
    admin_note TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
  );

  CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
  CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);

  CREATE TABLE IF NOT EXISTS order_items (
    id SERIAL PRIMARY KEY,
    order_id INT REFERENCES orders(id) ON DELETE CASCADE,
    menu_item_id INT REFERENCES menu_items(id) ON DELETE SET NULL,
    item_name VARCHAR(150) NOT NULL,
    item_price DECIMAL(10,2) NOT NULL,
    quantity INT DEFAULT 1,
    size VARCHAR(20) DEFAULT 'Medium',
    sugar_level VARCHAR(10) DEFAULT '100%',
    ice_level VARCHAR(20) DEFAULT 'Normal Ice',
    addons TEXT,
    addons_price DECIMAL(10,2) DEFAULT 0,
    subtotal DECIMAL(10,2) NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
`;

async function seedMenuData(client: import('pg').PoolClient) {
  // --- Shops ---
  const shops = [
    { name: 'COCO Bubble Tea and Juice', slug: 'coco', logo_emoji: '🧋', brand_color: '#FF6B35' },
    { name: 'Zus Coffee', slug: 'zus', logo_emoji: '☕', brand_color: '#8B4513' },
    { name: 'Pickup Coffee', slug: 'pickup', logo_emoji: '🟢', brand_color: '#2ECC71' },
  ];

  const shopIds: { [slug: string]: number } = {};
  for (const shop of shops) {
    const result = await client.query(
      `INSERT INTO menu_shops (name, slug, logo_emoji, brand_color)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, logo_emoji = EXCLUDED.logo_emoji, brand_color = EXCLUDED.brand_color
       RETURNING id`,
      [shop.name, shop.slug, shop.logo_emoji, shop.brand_color]
    );
    if (result.rows.length > 0) {
      shopIds[shop.slug] = result.rows[0].id;
    } else {
      const existing = await client.query('SELECT id FROM menu_shops WHERE slug = $1', [shop.slug]);
      shopIds[shop.slug] = existing.rows[0].id;
    }
  }

  // Check if categories already exist
  const categoryCheck = await client.query('SELECT COUNT(*) FROM menu_categories');
  if (parseInt(categoryCheck.rows[0].count, 10) > 0) {
    console.log('Shop details updated. Menu categories and items already seeded.');
    return;
  }

  console.log('Seeding menu data...');

  // --- Categories & Items ---
  interface MenuItem { name: string; price: number; emoji: string; }
  interface CategoryData { name: string; sort_order: number; items: MenuItem[]; }
  interface ShopMenu { slug: string; categories: CategoryData[]; }

  const shopMenus: ShopMenu[] = [
    {
      slug: 'coco',
      categories: [
        {
          name: 'Milk Tea', sort_order: 0,
          items: [
            { name: 'Classic Milk Tea', price: 95, emoji: '🧋' },
            { name: 'Wintermelon Milk Tea', price: 100, emoji: '🧋' },
            { name: 'Okinawa Milk Tea', price: 105, emoji: '🧋' },
            { name: 'Taro Milk Tea', price: 110, emoji: '🟣' },
            { name: 'Matcha Milk Tea', price: 115, emoji: '🍵' },
            { name: 'Chocolate Milk Tea', price: 100, emoji: '🍫' },
            { name: 'Red Bean Milk Tea', price: 105, emoji: '🫘' },
          ],
        },
        {
          name: 'Fruit Tea', sort_order: 1,
          items: [
            { name: 'Passion Fruit Tea', price: 85, emoji: '🍈' },
            { name: 'Mango Fruit Tea', price: 90, emoji: '🥭' },
            { name: 'Lychee Fruit Tea', price: 90, emoji: '🍑' },
            { name: 'Lemon Fruit Tea', price: 80, emoji: '🍋' },
            { name: 'Grapefruit Tea', price: 95, emoji: '🍊' },
            { name: 'Peach Fruit Tea', price: 85, emoji: '🍑' },
          ],
        },
        {
          name: 'Signature Drinks', sort_order: 2,
          items: [
            { name: 'Brown Sugar Pearl Milk', price: 120, emoji: '🤎' },
            { name: 'Tiger Sugar Milk', price: 125, emoji: '🐯' },
            { name: 'Cheese Foam Tea', price: 130, emoji: '🧀' },
            { name: 'Oreo Milk Tea', price: 120, emoji: '🍪' },
          ],
        },
        {
          name: 'Coffee Series', sort_order: 3,
          items: [
            { name: 'Coffee Milk Tea', price: 110, emoji: '☕' },
            { name: 'Mocha Milk Tea', price: 115, emoji: '☕' },
            { name: 'Caramel Macchiato', price: 125, emoji: '☕' },
          ],
        },
      ],
    },
    {
      slug: 'zus',
      categories: [
        {
          name: 'Signature Coffee', sort_order: 0,
          items: [
            { name: 'Zus Signature Latte', price: 130, emoji: '☕' },
            { name: 'Spanish Latte', price: 140, emoji: '☕' },
            { name: 'Butterscotch Latte', price: 145, emoji: '🍯' },
            { name: 'Hazelnut Latte', price: 145, emoji: '🌰' },
            { name: 'Vietnamese Coffee', price: 135, emoji: '☕' },
            { name: 'Coconut Latte', price: 140, emoji: '🥥' },
          ],
        },
        {
          name: 'Non-Coffee', sort_order: 1,
          items: [
            { name: 'Matcha Latte', price: 135, emoji: '🍵' },
            { name: 'Chocolate Frappe', price: 150, emoji: '🍫' },
            { name: 'Strawberry Milk', price: 130, emoji: '🍓' },
            { name: 'Taro Frappe', price: 155, emoji: '🟣' },
            { name: 'Mango Yogurt', price: 140, emoji: '🥭' },
            { name: 'Cookies and Cream', price: 150, emoji: '🍪' },
          ],
        },
        {
          name: 'Tea Collection', sort_order: 2,
          items: [
            { name: 'Earl Grey Tea', price: 120, emoji: '🫖' },
            { name: 'Jasmine Green Tea', price: 115, emoji: '🍵' },
            { name: 'Peach Tea', price: 125, emoji: '🍑' },
            { name: 'Lychee Tea', price: 125, emoji: '🍑' },
          ],
        },
        {
          name: 'Premium Series', sort_order: 3,
          items: [
            { name: 'Pour Over Coffee', price: 160, emoji: '☕' },
            { name: 'Cold Brew', price: 155, emoji: '🧊' },
            { name: 'Affogato', price: 170, emoji: '🍨' },
            { name: 'Nitro Coffee', price: 180, emoji: '💨' },
          ],
        },
      ],
    },
    {
      slug: 'pickup',
      categories: [
        {
          name: 'Classic Coffee', sort_order: 0,
          items: [
            { name: 'Americano', price: 100, emoji: '☕' },
            { name: 'Latte', price: 110, emoji: '☕' },
            { name: 'Cappuccino', price: 110, emoji: '☕' },
            { name: 'Mocha', price: 120, emoji: '☕' },
            { name: 'Caramel Macchiato', price: 125, emoji: '☕' },
            { name: 'Flat White', price: 115, emoji: '☕' },
          ],
        },
        {
          name: 'Flavored Coffee', sort_order: 1,
          items: [
            { name: 'Vanilla Latte', price: 130, emoji: '🍦' },
            { name: 'Hazelnut Latte', price: 130, emoji: '🌰' },
            { name: 'Caramel Latte', price: 130, emoji: '🍮' },
            { name: 'Irish Cream Latte', price: 135, emoji: '🍀' },
            { name: 'Salted Caramel', price: 135, emoji: '🧂' },
          ],
        },
        {
          name: 'Coolers & Frappes', sort_order: 2,
          items: [
            { name: 'Coffee Frappe', price: 140, emoji: '🧊' },
            { name: 'Mocha Frappe', price: 145, emoji: '🧊' },
            { name: 'Matcha Frappe', price: 150, emoji: '🍵' },
            { name: 'Strawberry Cooler', price: 135, emoji: '🍓' },
            { name: 'Blue Lemonade', price: 120, emoji: '💙' },
          ],
        },
        {
          name: 'Non-Coffee', sort_order: 3,
          items: [
            { name: 'Hot Chocolate', price: 110, emoji: '🍫' },
            { name: 'Matcha Latte', price: 125, emoji: '🍵' },
            { name: 'Chai Tea Latte', price: 120, emoji: '🫖' },
            { name: 'Strawberry Milk', price: 115, emoji: '🍓' },
          ],
        },
      ],
    },
  ];

  for (const shopMenu of shopMenus) {
    const shopId = shopIds[shopMenu.slug];
    for (const category of shopMenu.categories) {
      const catResult = await client.query(
        `INSERT INTO menu_categories (shop_id, name, sort_order)
         VALUES ($1, $2, $3)
         RETURNING id`,
        [shopId, category.name, category.sort_order]
      );
      const categoryId = catResult.rows[0].id;

      for (const item of category.items) {
        await client.query(
          `INSERT INTO menu_items (category_id, name, price, emoji)
           VALUES ($1, $2, $3, $4)`,
          [categoryId, item.name, item.price, item.emoji]
        );
      }
    }
  }

  // --- Addons ---
  const addons = [
    { name: 'Pearls/Boba', price: 20, emoji: '🫧' },
    { name: 'Coconut Jelly', price: 20, emoji: '🥥' },
    { name: 'Coffee Jelly', price: 25, emoji: '☕' },
    { name: 'Cheese Foam', price: 30, emoji: '🧀' },
    { name: 'Oreo Crush', price: 25, emoji: '🍪' },
    { name: 'Aloe Vera', price: 20, emoji: '🌿' },
    { name: 'Red Bean', price: 25, emoji: '🫘' },
    { name: 'Pudding', price: 30, emoji: '🍮' },
    { name: 'Grass Jelly', price: 20, emoji: '🌿' },
  ];

  for (const addon of addons) {
    await client.query(
      `INSERT INTO menu_addons (name, price, emoji)
       VALUES ($1, $2, $3)`,
      [addon.name, addon.price, addon.emoji]
    );
  }

  console.log('Menu data seeded successfully.');
}

export async function initDb() {
  const client = await pool.connect();
  try {
    console.log('Initializing database schema...');
    await client.query(schemaSQL);
    // Migration: create message_reactions table if it doesn't exist
    await client.query(`
      CREATE TABLE IF NOT EXISTS message_reactions (
        id SERIAL PRIMARY KEY,
        message_id INT REFERENCES messages(id) ON DELETE CASCADE,
        user_id INT REFERENCES users(id) ON DELETE CASCADE,
        reaction VARCHAR(20) NOT NULL,
        UNIQUE(message_id, user_id)
      );
      CREATE INDEX IF NOT EXISTS idx_message_reactions_message ON message_reactions(message_id);
    `);
    // Migration: add admin_note column if it doesn't exist (for existing databases)
    await client.query(`
      ALTER TABLE orders ADD COLUMN IF NOT EXISTS admin_note TEXT;
    `);
    // Migration: add image_key column to menu_shops if it doesn't exist
    await client.query(`
      ALTER TABLE menu_shops ADD COLUMN IF NOT EXISTS image_key VARCHAR(100);
    `);
    // Migration: add customization options flags to menu_items if they don't exist
    await client.query(`
      ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS allow_size BOOLEAN DEFAULT true;
      ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS allow_sugar BOOLEAN DEFAULT true;
      ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS allow_ice BOOLEAN DEFAULT true;
      ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS allow_addons BOOLEAN DEFAULT true;
    `);

    // Migration: add new custom options tables
    await client.query(`
      CREATE TABLE IF NOT EXISTS menu_sizes (
        id SERIAL PRIMARY KEY,
        name VARCHAR(50) UNIQUE NOT NULL,
        price_adjustment DECIMAL(10,2) NOT NULL
      );
    `);
    await client.query(`
      CREATE TABLE IF NOT EXISTS menu_sugar_levels (
        id SERIAL PRIMARY KEY,
        name VARCHAR(50) UNIQUE NOT NULL
      );
    `);
    await client.query(`
      CREATE TABLE IF NOT EXISTS menu_ice_levels (
        id SERIAL PRIMARY KEY,
        name VARCHAR(50) UNIQUE NOT NULL
      );
    `);

    // Seed default sizes
    const sizeCheck = await client.query('SELECT COUNT(*) FROM menu_sizes');
    if (parseInt(sizeCheck.rows[0].count, 10) === 0) {
      await client.query(`
        INSERT INTO menu_sizes (name, price_adjustment) VALUES
        ('Medium', 0.00),
        ('Large', 20.00),
        ('Extra Large', 35.00);
      `);
    }

    // Seed default sugar levels
    const sugarCheck = await client.query('SELECT COUNT(*) FROM menu_sugar_levels');
    if (parseInt(sugarCheck.rows[0].count, 10) === 0) {
      await client.query(`
        INSERT INTO menu_sugar_levels (name) VALUES
        ('0%'), ('25%'), ('50%'), ('75%'), ('100%');
      `);
    }

    // Seed default ice levels
    const iceCheck = await client.query('SELECT COUNT(*) FROM menu_ice_levels');
    if (parseInt(iceCheck.rows[0].count, 10) === 0) {
      await client.query(`
        INSERT INTO menu_ice_levels (name) VALUES
        ('No Ice'), ('Less Ice'), ('Normal Ice'), ('Extra Ice');
      `);
    }

    // Ensure role column exists on existing DB installations
    await client.query(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS role VARCHAR(50) DEFAULT 'user';
      UPDATE users SET role = 'admin' WHERE is_admin = true AND (role IS NULL OR role = 'user');
    `);

    console.log('Schema initialized successfully.');

    // Seed default admin
    const adminUsername = process.env.ADMIN_USERNAME || 'admin';
    const adminEmail = process.env.ADMIN_EMAIL || 'admin@lanchat.local';
    const adminPassword = process.env.ADMIN_PASSWORD || '123123qw';

    const adminCheck = await client.query('SELECT * FROM users WHERE username = $1 OR email = $2', [adminUsername, adminEmail]);
    if (adminCheck.rows.length === 0) {
      console.log('Seeding default admin user...');
      const passwordHash = await bcrypt.hash(adminPassword, 12);
      await client.query(
        `INSERT INTO users (username, email, display_name, password_hash, is_admin, role, status)
         VALUES ($1, $2, $3, $4, true, 'admin', 'offline')`,
        [adminUsername, adminEmail, 'Administrator', passwordHash]
      );
      console.log('Default admin seeded.');
    } else {
      console.log('Admin user already exists.');
    }

    // Seed menu data
    await seedMenuData(client);
  } catch (error) {
    console.error('Error initializing database:', error);
    throw error;
  } finally {
    client.release();
  }
}
