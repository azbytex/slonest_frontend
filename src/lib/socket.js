import { io } from 'socket.io-client';
let socketInstance = null;
export function getSocket() {
    if (typeof window === 'undefined') {
        throw new Error('Socket.IO client hanya dapat diakses di browser.');
    }
    if (!socketInstance) {
        socketInstance = io({
            path: '/socket.io',
            transports: ['websocket', 'polling'],
            autoConnect: true,
        });
    }
    return socketInstance;
}
