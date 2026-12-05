import { useEffect } from 'react';
import { io } from 'socket.io-client';

// The API server runs on the same host as the REST API, without the /api prefix.
const SOCKET_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000/api').replace(
  /\/api\/?$/,
  '',
);

// One shared connection for the whole app, reused by every component.
let socket = null;
let socketToken = null;

function getSocket(token) {
  if (!socket || socketToken !== token) {
    socket?.disconnect();
    socket = io(SOCKET_URL, { auth: { token }, transports: ['websocket'] });
    socketToken = token;
  }

  return socket;
}

// Sends an event from the browser to the server over the shared connection.
export function emitRealtime(eventName, payload) {
  const token = localStorage.getItem('token');
  if (!token) return;

  getSocket(token).emit(eventName, payload);
}

// Calls `handler` when the server pushes `eventName` to the signed-in user.
// `handler` should be stable (wrap it in useCallback).
export function useRealtimeEvent(eventName, handler, enabled = true) {
  useEffect(() => {
    if (!enabled) return undefined;

    const token = localStorage.getItem('token');
    if (!token) return undefined;

    const current = getSocket(token);
    current.on(eventName, handler);

    return () => {
      current.off(eventName, handler);
    };
  }, [eventName, handler, enabled]);
}
