# 💬 LanChat — Premium LAN Messaging Platform

A production-ready, real-time messaging platform for local area networks with video calling, file sharing, and an admin dashboard.

## 🚀 Quick Start

```bash
# Clone/navigate to the project directory
cd lanchat

# Start all services (postgres, backend, frontend)
docker-compose up -d

# Access the app at:
http://localhost:3001
```

Default admin credentials:
- **Username:** `admin`
- **Password:** `123123qw`
- **Email:** `admin@lanchat.local`

---

## 🏗️ Architecture

```
lanchat/
├── docker-compose.yml       # Orchestrates all services
├── .env                     # Environment variables
├── backend/                 # Node.js + Express + TypeScript
│   ├── Dockerfile
│   ├── src/
│   │   ├── index.ts         # Entry point, server setup
│   │   ├── db.ts            # PostgreSQL pool + schema auto-init + admin seed
│   │   ├── middleware/
│   │   │   ├── auth.ts      # JWT verification + admin guard
│   │   │   └── upload.ts    # Multer 100MB file upload config
│   │   ├── routes/
│   │   │   ├── auth.ts      # Register, login (email/username), refresh, logout
│   │   │   ├── users.ts     # List users, get user by ID
│   │   │   ├── rooms.ts     # Create, list, join, leave rooms + DM dedup
│   │   │   ├── messages.ts  # Paginated room messages
│   │   │   ├── files.ts     # File upload + download
│   │   │   └── admin.ts     # Stats, manage users/rooms
│   │   └── socket/
│   │       └── index.ts     # WebSocket: messaging, typing, online status, WebRTC signaling
└── frontend/                # React + TypeScript + Vite + Tailwind CSS
    ├── Dockerfile            # Multi-stage build → nginx
    ├── nginx.conf            # Serves SPA + proxies /api and /socket.io
    └── src/
        ├── App.tsx           # Routes with protected/admin guards
        ├── contexts/
        │   ├── AuthContext.tsx    # Auth state + JWT management
        │   └── SocketContext.tsx  # Socket.IO connection + real-time state
        ├── hooks/
        │   └── useWebRTC.ts      # WebRTC peer connection + screen sharing
        ├── components/
        │   ├── Layout.tsx         # Shell with responsive sidebar
        │   ├── Sidebar.tsx        # Rooms/users list + search
        │   ├── ChatArea.tsx       # Message viewport + pagination
        │   ├── MessageBubble.tsx  # Text/image/file rendering
        │   ├── MessageInput.tsx   # Emoji picker + typing indicator
        │   ├── FileUpload.tsx     # Drag-and-drop + progress bar
        │   ├── VideoCall.tsx      # Full-screen + PiP call UI
        │   ├── IncomingCall.tsx   # Incoming call modal
        │   ├── AdminDashboard.tsx # Stats + user/room management
        │   ├── CreateRoom.tsx     # Group/DM room creation
        │   ├── Toast.tsx          # Toast notification system
        │   └── FilePreview.tsx    # Image zoom modal
        ├── pages/
        │   ├── LoginPage.tsx
        │   └── RegisterPage.tsx
        ├── services/
        │   └── api.ts             # Axios client + auto token refresh
        └── types/
            └── index.ts           # TypeScript interfaces
```

---

## ✨ Features

### Messaging
- **Real-time** messages via Socket.IO WebSockets
- **Typing indicators** with 2-second debounce
- **Pagination** — load older messages on scroll-up
- **Message grouping** — consecutive messages from same sender are visually grouped

### File Sharing
- **Drag & drop** file upload with progress bar
- **100MB limit** per file (configurable)
- **Image previews** with zoom modal
- **File attachments** with file type icons and size display
- **Secure download** — only room members can download files

### Video & Audio Calling
- **WebRTC** peer-to-peer calls (audio + video)
- **Screen sharing** support
- **Picture-in-Picture** — minimize call to a floating window
- **Native browser PiP** for remote video stream
- **Call duration timer**

### Admin Dashboard
- **System stats** — total users, rooms, messages, files, online count
- **7-day activity charts** for messages and user registrations
- **User management** — view, delete users (protected: can't delete default admin)
- **Room management** — view, delete rooms

### Authentication
- **JWT-based** with access + refresh token rotation
- **Login with username or email**
- **Auto refresh** — seamless token renewal in the background
- **Secure logout** — revokes refresh token and sets user offline

### User Experience
- **Dark glassmorphism** UI with teal accent colors
- **Online/offline status** badges with real-time updates
- **Toast notifications** for errors and success
- **Loading skeletons** during data fetches
- **Empty states** with helpful messages
- **Responsive** — mobile hamburger menu sidebar

---

## ⚙️ Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `POSTGRES_DB` | `lanchat` | Database name |
| `POSTGRES_USER` | `lanchat_user` | Database user |
| `POSTGRES_PASSWORD` | `lanchat_password` | Database password |
| `DATABASE_URL` | `postgresql://lanchat_user:lanchat_password@postgres:5432/lanchat` | Full connection string |
| `JWT_SECRET` | `lanchat-jwt-secret-key-2024...` | Access token signing key |
| `JWT_REFRESH_SECRET` | `lanchat-refresh-secret-key-2024...` | Refresh token signing key |
| `JWT_EXPIRY` | `15m` | Access token lifetime |
| `JWT_REFRESH_EXPIRY` | `7d` | Refresh token lifetime |
| `PORT` | `5000` | Backend server port |
| `UPLOAD_DIR` | `/app/uploads` | File upload directory (mounted as Docker volume) |
| `ADMIN_USERNAME` | `admin` | Default admin username |
| `ADMIN_EMAIL` | `admin@lanchat.local` | Default admin email |
| `ADMIN_PASSWORD` | `123123qw` | Default admin password (hashed with bcrypt-12 on seed) |

---

## 🔌 API Endpoints

### Auth
| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/auth/register` | Register new user |
| POST | `/api/auth/login` | Login (username or email) |
| POST | `/api/auth/refresh` | Refresh access token |
| POST | `/api/auth/logout` | Logout and invalidate refresh token |

### Users
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/users` | ✅ | List all other users |
| GET | `/api/users/:id` | ✅ | Get user details |

### Rooms
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/rooms` | ✅ | Get user's rooms with last message |
| POST | `/api/rooms` | ✅ | Create room (or return existing DM) |
| POST | `/api/rooms/:id/join` | ✅ | Join a room |
| POST | `/api/rooms/:id/leave` | ✅ | Leave a room |

### Messages
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/messages/:roomId` | ✅ | Get paginated messages (`?page=1&limit=50`) |

### Files
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/upload` | ✅ | Upload file (multipart/form-data: `file`, `roomId`) |
| GET | `/api/files/:id/download` | ✅ | Download file with original filename |

### Admin (admin only)
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/admin/stats` | 🛡️ | Get system statistics + charts |
| GET | `/api/admin/users` | 🛡️ | List all users with message counts |
| GET | `/api/admin/rooms` | 🛡️ | List all rooms with member/message counts |
| DELETE | `/api/admin/users/:id` | 🛡️ | Delete a user |
| DELETE | `/api/admin/rooms/:id` | 🛡️ | Delete a room |

---

## 🛠️ Development

### Backend only
```bash
cd backend
npm install
npm run dev    # Uses nodemon + ts-node
```

### Frontend only
```bash
cd frontend
npm install
npm run dev    # Vite dev server on port 3000 with proxy to backend:5000
```

### Production build
```bash
docker-compose up -d --build
```

---

## 🔒 Security Notes

- Change `JWT_SECRET` and `JWT_REFRESH_SECRET` before deploying to any shared/public network
- The default admin password should be changed after first login
- File access is restricted to room members only
- All WebSocket connections require valid JWT tokens
