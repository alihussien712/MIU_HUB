import { io } from 'socket.io-client';
import { getValidToken } from '../api/api';

let socket = null;
const listeners = new Map();

const REALTIME_URL = import.meta.env.VITE_REALTIME_URL || 'http://localhost:3000';

function emitToListeners(event, payload) {
  (listeners.get(event) || []).forEach((cb) => cb(payload));
}

function createSocket() {
  if (socket) return socket;

  socket = io(REALTIME_URL, {
    transports: ['websocket'],
    reconnectionAttempts: Infinity, // never give up: the realtime service may restart
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10000,
    // Evaluated on every (re)connect so an expired access token is refreshed first.
    // The server derives the user identity from this token, never from client-sent ids.
    auth: (cb) => {
      getValidToken().then((token) => cb({ token: token || '' })).catch(() => cb({ token: '' }));
    },
  });

  ['message', 'presence:update', 'repost'].forEach((event) => {
    socket.on(event, (data) => emitToListeners(event, data));
  });

  socket.on('connect_error', (err) => {
    if (import.meta.env.DEV) console.warn('Realtime connect error:', err.message || err);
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
  listeners.set(event, listeners.get(event).filter((f) => f !== cb));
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
