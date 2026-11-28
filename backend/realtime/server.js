const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.use(express.json());
app.use(cors({ origin: true }));

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: true }
});

// In-memory map userId -> Set of socket ids
const userSockets = new Map();

// Admin notification endpoint
app.post('/admin-notify', (req, res) => {
  try {
    const { action, userId, adminId, data } = req.body;
    
    // Broadcast to all connected admin users
    io.emit('admin:action', {
      action,
      userId,
      adminId,
      data,
      timestamp: new Date().toISOString()
    });
    
    // If user is affected, notify them too
    if (userId && userSockets.has(String(userId))) {
      io.to(`user:${userId}`).emit('user:updated', {
        action,
        data,
        timestamp: new Date().toISOString()
      });
    }
    
    res.json({ success: true });
  } catch (error) {
    console.error('Admin notification error:', error);
    res.status(500).json({ error: 'Failed to send notification' });
  }
});

function addSocketForUser(userId, socketId) {
  const set = userSockets.get(userId) || new Set();
  set.add(socketId);
  userSockets.set(userId, set);
}

function removeSocketForUser(userId, socketId) {
  const set = userSockets.get(userId);
  if (!set) return;
  set.delete(socketId);
  if (set.size === 0) userSockets.delete(userId);
}

io.on('connection', (socket) => {
  console.log('Socket connected', socket.id);

  socket.on('register', (payload) => {
    try {
      const userId = String(payload?.userId || payload?.id || payload);
      if (!userId) return;
      socket.join(`user:${userId}`);
      addSocketForUser(userId, socket.id);
      console.log(`Socket ${socket.id} registered for user ${userId}`);
      // broadcast presence online
      io.emit('presence:update', { user_id: Number(userId), status: 'online', updated_at: new Date().toISOString() });
    } catch (e) { }
  });

  socket.on('disconnect', () => {
    console.log('Socket disconnected', socket.id);
    // remove socket from any user sets
    for (const [userId, set] of userSockets.entries()) {
      if (set.has(socket.id)) {
        removeSocketForUser(userId, socket.id);
        // if user has no sockets left, broadcast offline
        if (!userSockets.has(userId)) {
          io.emit('presence:update', { user_id: Number(userId), status: 'offline', updated_at: new Date().toISOString() });
        }
        break;
      }
    }
  });
});

// POST /notify - receive message notifications from PHP and broadcast
app.post('/notify', (req, res) => {
  const payload = req.body || {};
  // expected payload: { message: { id, from_user, to_user, content, is_read, created_at, ... } }
  const message = payload.message || payload;
  if (!message) return res.status(400).json({ error: 'Missing message payload' });

  try {
    // Emit to recipient
    const toRoom = `user:${message.to_user}`;
    const fromRoom = `user:${message.from_user}`;
    io.to(toRoom).emit('message', message);
    io.to(fromRoom).emit('message', message);
    console.log(`Broadcasted message ${message.id} from ${message.from_user} to ${message.to_user}`);
    return res.json({ ok: true });
  } catch (e) {
    console.error('Notify error', e);
    return res.status(500).json({ error: 'server error' });
  }
});

// POST /repost-notify - receive repost notifications from PHP and broadcast
app.post('/repost-notify', (req, res) => {
  const payload = req.body || {};
  // expected payload: { repost: { original_post_id, reposted_by_user_id, reposted_by_name, action, created_at } }
  const repost = payload.repost || payload;
  if (!repost) return res.status(400).json({ error: 'Missing repost payload' });

  try {
    // Broadcast repost event to all connected clients
    io.emit('repost', {
      original_post_id: repost.original_post_id,
      reposted_by_user_id: repost.reposted_by_user_id,
      reposted_by_name: repost.reposted_by_name,
      action: repost.action, // 'created' or 'deleted'
      created_at: repost.created_at,
      timestamp: new Date().toISOString()
    });
    console.log(`Broadcasted repost ${repost.action} for post ${repost.original_post_id} by user ${repost.reposted_by_name}`);
    return res.json({ ok: true });
  } catch (e) {
    console.error('Repost notify error', e);
    return res.status(500).json({ error: 'server error' });
  }
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Realtime server listening on port ${PORT}`);
});
