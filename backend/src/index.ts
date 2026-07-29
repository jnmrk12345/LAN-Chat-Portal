import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import dotenv from 'dotenv';
import { initDb } from './db';
import path from 'path';
import os from 'os';
import authRouter from './routes/auth';
import usersRouter from './routes/users';
import roomsRouter from './routes/rooms';
import messagesRouter from './routes/messages';
import { uploadRouter, filesRouter } from './routes/files';
import adminRouter from './routes/admin';
import ordersRouter from './routes/orders';
import { initSocket } from './socket';

dotenv.config();

const app = express();
const server = http.createServer(app);

// Configure CORS
const allowedOrigins = process.env.ALLOWED_ORIGINS || '*';
app.use(cors({
  origin: allowedOrigins,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  credentials: true,
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
const uploadDir = process.env.UPLOAD_DIR || './uploads';
app.use('/uploads', express.static(path.resolve(uploadDir)));
app.use('/assets', express.static(path.resolve('./assets')));

// Setup socket.io
const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ['GET', 'POST'],
    credentials: true,
  },
  maxHttpBufferSize: 1e8, // 100MB
});

// Set io instance on app for route access
app.set('io', io);

// Register routes
app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);
app.use('/api/rooms', roomsRouter);
app.use('/api/messages', messagesRouter);
app.use('/api/upload', uploadRouter); // POST /api/upload
app.use('/api/files', filesRouter);  // GET /api/files/:id/download.
app.use('/api/admin', adminRouter);
app.use('/api/orders', ordersRouter);

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', timestamp: new Date() });
});

// Client IP endpoint — returns the requesting client's IP address
app.get('/api/client-ip', (req, res) => {
  const forwarded = req.headers['x-forwarded-for'];
  const rawAddr = forwarded
    ? (Array.isArray(forwarded) ? forwarded[0] : forwarded.split(',')[0]).trim()
    : req.socket.remoteAddress || '—';
  
  let ip = rawAddr.trim().replace(/^::ffff:/, '');
  if (ip.includes('.')) {
    if (ip.includes(':')) {
      ip = ip.split(':')[0];
    }
  } else {
    if (ip.startsWith('[') && ip.includes(']')) {
      const match = ip.match(/^\[(.*)\]/);
      if (match) ip = match[1];
    }
  }
  res.json({ ip });
});

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    // Initialize DB schema & Admin user
    await initDb();

    // Initialize Socket.IO handlers
    initSocket(io);

    server.listen(PORT, () => {
      // --- Rich startup banner ---
      const divider = '─'.repeat(54);
      const nics = os.networkInterfaces();
      const lanAddresses: string[] = [];
      Object.values(nics).forEach((list) => {
        (list || []).forEach((iface) => {
          if (!iface.internal && iface.family === 'IPv4') {
            lanAddresses.push(iface.address);
          }
        });
      });

      console.log(`\n\x1b[36m${divider}\x1b[0m`);
      console.log(`  \x1b[1m\x1b[32m💬  LanChat — Server Ready\x1b[0m`);
      console.log(`\x1b[36m${divider}\x1b[0m`);
      console.log(`  \x1b[33mEnvironment :\x1b[0m  ${process.env.NODE_ENV || 'development'}`);
      console.log(`  \x1b[33mPort        :\x1b[0m  ${PORT}`);
      console.log(`  \x1b[33mLocal URL   :\x1b[0m  http://localhost:${PORT}`);
      if (lanAddresses.length > 0) {
        lanAddresses.forEach((ip, idx) => {
          const label = idx === 0 ? 'LAN URL     :' : '            :';
          console.log(`  \x1b[33m${label}\x1b[0m  \x1b[32mhttp://${ip}:${PORT}\x1b[0m`);
        });
        console.log(`\n  \x1b[1m\x1b[32m✔  LanChat is connected — all users on the network can now message each other.\x1b[0m`);
      } else {
        console.log(`  \x1b[33mLAN URL     :\x1b[0m  (no external interfaces found)`);
      }
      console.log(`\x1b[36m${divider}\x1b[0m\n`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();
