const express = require('express');
const { createProxyMiddleware } = require('http-proxy-middleware');
const path = require('path');

const app = express();
const PORT = process.env.FRONTEND_PORT || 3001;
const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:5000';

// Proxy /api to backend
app.use('/api', createProxyMiddleware({
  target: BACKEND_URL,
  changeOrigin: true,
}));

// Proxy /uploads to backend
app.use('/uploads', createProxyMiddleware({
  target: BACKEND_URL,
  changeOrigin: true,
}));

// Proxy /socket.io to backend with WebSocket support
app.use('/socket.io', createProxyMiddleware({
  target: BACKEND_URL,
  changeOrigin: true,
  ws: true,
}));

// Serve static React build
app.use(express.static(path.join(__dirname, 'dist')));

// SPA fallback - all routes serve index.html
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`LanChat frontend server running on http://localhost:${PORT}`);
  console.log(`Proxying API and Socket.IO to ${BACKEND_URL}`);
});
