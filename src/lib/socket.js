import { io } from 'socket.io-client';

const socketMap = new Map();

export function getSocket(channel = 'default') {
  if (typeof window === 'undefined') {
    throw new Error('Socket.IO client hanya dapat diakses di browser.');
  }
  const key = channel || 'default';
  if (!socketMap.has(key)) {
    const instance = io({
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      autoConnect: true,
    });
    socketMap.set(key, instance);
  }
  return socketMap.get(key);
}
