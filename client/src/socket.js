import { io } from 'socket.io-client';

// Single shared socket instance for the entire app
const socket = io('/', {
  path: '/socket.io',
  transports: ['websocket', 'polling'],
});

export default socket;
