'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

// ---------------------------------------------------------------------------
// Config: real env vars win, otherwise fall back to ../.env (shared with PHP)
// ---------------------------------------------------------------------------
function loadDotEnv() {
  const out = {};
  try {
    const raw = fs.readFileSync(path.join(__dirname, '..', '.env'), 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const t = line.trim();
      if (!t || t.startsWith('#') || !t.includes('=')) continue;
      const i = t.indexOf('=');
      let v = t.slice(i + 1).trim();
      if (v.length >= 2 && (v[0] === '"' || v[0] === "'") && v.endsWith(v[0])) v = v.slice(1, -1);
      out[t.slice(0, i).trim()] = v;
    }
  } catch (_) { /* no .env file */ }
  return out;
}
const fileEnv = loadDotEnv();
const env = (k, d = '') => (process.env[k] !== undefined && process.env[k] !== '' ? process.env[k] : (fileEnv[k] ?? d));

const JWT_SECRET = env('JWT_SECRET');
const INTERNAL_SECRET = env('REALTIME_INTERNAL_SECRET');
const ALLOWED_ORIGINS = env('CORS_ORIGINS', 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',').map((s) => s.trim()).filter(Boolean);
const ADMIN_ROLES = new Set(['superadmin', 'moderator']);
const IS_PROD = env('APP_ENV', 'production').toLowerCase() === 'production';
const PRIVATE_ORIGIN_RE = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\]|192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})(:\d+)?$/;
// Same rule as backend/src/env.php cors_origin_allowed(): allowlist, plus local/LAN origins outside production.
const corsOrigin = (origin, cb) => cb(null, !origin || ALLOWED_ORIGINS.includes(origin) || (!IS_PROD && PRIVATE_ORIGIN_RE.test(origin)));

if (JWT_SECRET.length < 32 || JWT_SECRET.includes('your_jwt_secret')) {
  console.error('FATAL: JWT_SECRET missing/too short (must match backend/.env, >= 32 chars)');
  process.exit(1);
}
if (INTERNAL_SECRET.length < 24) {
  console.error('FATAL: REALTIME_INTERNAL_SECRET missing/too short (>= 24 chars, must match backend/.env)');
  process.exit(1);
}

// ---------------------------------------------------------------------------
// JWT (HS256) verification compatible with backend/src/ProductionJWT.php
// ---------------------------------------------------------------------------
const b64url = (buf) => buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const safeEqual = (a, b) => {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

function verifyAccessToken(token) {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    if (header.alg !== 'HS256') return null;
    const expected = b64url(crypto.createHmac('sha256', JWT_SECRET).update(`${parts[0]}.${parts[1]}`).digest());
    if (!safeEqual(expected, parts[2])) return null;
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    if (payload.type !== 'access' || !payload.uid) return null;
    if (typeof payload.exp !== 'number' || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch (_) {
    return null;
  }
}

// ---------------------------------------------------------------------------
// App / sockets
// ---------------------------------------------------------------------------
const app = express();
app.use(express.json({ limit: '100kb' }));
app.use(cors({ origin: corsOrigin }));

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: corsOrigin },
  maxHttpBufferSize: 1e5,
});

// userId -> Set(socketId)
const userSockets = new Map();

// Every socket must present a valid access token; identity comes from the token, never from the client.
io.use((socket, next) => {
  const token = socket.handshake.auth && socket.handshake.auth.token;
  const payload = verifyAccessToken(token);
  if (!payload) return next(new Error('unauthorized'));
  socket.data.userId = String(payload.uid);
  socket.data.role = payload.role || 'user';
  next();
});

io.on('connection', (socket) => {
  const userId = socket.data.userId;
  socket.join(`user:${userId}`);
  if (ADMIN_ROLES.has(socket.data.role)) socket.join('admins');

  const set = userSockets.get(userId) || new Set();
  const wasOffline = set.size === 0;
  set.add(socket.id);
  userSockets.set(userId, set);
  if (wasOffline) {
    io.emit('presence:update', { user_id: Number(userId), status: 'online', updated_at: new Date().toISOString() });
  }

  // Legacy client event: identity is already established from the token, so ignore the payload.
  socket.on('register', () => {});

  socket.on('disconnect', () => {
    const s = userSockets.get(userId);
    if (!s) return;
    s.delete(socket.id);
    if (s.size === 0) {
      userSockets.delete(userId);
      io.emit('presence:update', { user_id: Number(userId), status: 'offline', updated_at: new Date().toISOString() });
    }
  });
});

// ---------------------------------------------------------------------------
// Internal endpoints (called by the PHP backend only; protected by shared secret)
// ---------------------------------------------------------------------------
function requireInternal(req, res, next) {
  if (!safeEqual(req.get('x-internal-secret') || '', INTERNAL_SECRET)) {
    return res.status(401).json({ error: 'unauthorized' });
  }
  next();
}

app.post('/admin-notify', requireInternal, (req, res) => {
  const { action, userId, adminId, data } = req.body || {};
  const timestamp = new Date().toISOString();
  io.to('admins').emit('admin:action', { action, userId, adminId, data, timestamp });
  if (userId) io.to(`user:${userId}`).emit('user:updated', { action, data, timestamp });
  res.json({ success: true });
});

app.post('/notify', requireInternal, (req, res) => {
  const message = (req.body && (req.body.message || req.body)) || null;
  if (!message || !message.to_user || !message.from_user) {
    return res.status(400).json({ error: 'Missing message payload' });
  }
  io.to(`user:${message.to_user}`).to(`user:${message.from_user}`).emit('message', message);
  res.json({ ok: true });
});

app.post('/repost-notify', requireInternal, (req, res) => {
  const repost = (req.body && (req.body.repost || req.body)) || null;
  if (!repost || !repost.original_post_id) return res.status(400).json({ error: 'Missing repost payload' });
  io.emit('repost', {
    original_post_id: repost.original_post_id,
    reposted_by_user_id: repost.reposted_by_user_id,
    reposted_by_name: repost.reposted_by_name,
    action: repost.action,
    created_at: repost.created_at,
    timestamp: new Date().toISOString(),
  });
  res.json({ ok: true });
});

app.get('/health', (_req, res) => res.json({ ok: true }));

const PORT = Number(env('REALTIME_PORT', env('PORT', '3000')));
server.listen(PORT, env('REALTIME_HOST', '0.0.0.0'), () => {
  console.log(`Realtime server listening on :${PORT}`);
});
