const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

async function run() {
  try {
    const res = await pool.query(
      `SELECT u.id, u.username, u.email, u.display_name as "displayName",
              u.avatar_url as "avatarUrl",
              u.status, u.is_admin as "isAdmin",
              COALESCE(u.role, CASE WHEN u.is_admin THEN 'admin' ELSE 'user' END) as "role",
              u.created_at as "createdAt", u.last_seen as "lastSeen",
              COUNT(m.id) as "messageCount"
       FROM users u
       LEFT JOIN messages m ON u.id = m.sender_id
       GROUP BY u.id
       ORDER BY u.status DESC, u.last_seen DESC`
    );
    console.log("Success! Rows:", res.rows);
  } catch (err) {
    console.error("Error running query:", err);
  } finally {
    await pool.end();
  }
}

run();
