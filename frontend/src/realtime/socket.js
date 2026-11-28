import { io } from 'socket.io-client';
import useAuthStore from '../store/authStore';

let socket = null;
let listeners = new Map();

function createSocket() {
  if (socket) return socket;
  const auth = useAuthStore.getState();
  const url = (window.__MIU_REALTIME_URL__ || 'http://localhost:3000');
  socket = io(url, { transports: ['websocket'], reconnectionAttempts: 5, reconnectionDelay: 1000 });

  socket.on('connect', () => {
    const user = auth.user;
    if (user && user.id) {
      socket.emit('register', { userId: user.id });
    }
  });

  socket.on('disconnect', () => {
    // no-op
  });

  socket.on('message', (msg) => {
    const cbs = listeners.get('message') || [];
    cbs.forEach(cb => cb(msg));
  });

  socket.on('presence:update', (data) => {
    const cbs = listeners.get('presence:update') || [];
    cbs.forEach(cb => cb(data));
  });

  socket.on('repost', (data) => {
    const cbs = listeners.get('repost') || [];
    cbs.forEach(cb => cb(data));
  });

  socket.on('connect_error', (err) => {
    console.warn('Realtime connect error', err.message || err);
  });

  return socket;
}

export function on(event, cb) {
  if (!listeners.has(event)) listeners.set(event, []);
  listeners.get(event).push(cb);
  createSocket();
}

export function off(event, cb) {
  if (!listeners.has(event)) return;
  const arr = listeners.get(event).filter(f => f !== cb);
  listeners.set(event, arr);
}

export function connect() {
  return createSocket();
}

export function disconnect() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}

export default { connect, disconnect, on, off };
