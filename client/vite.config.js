import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // Forward Socket.IO handshake + websocket traffic to the Node server
      '/socket.io': {
        target: 'http://localhost:3001',
        ws: true,          // upgrade to WebSocket
        changeOrigin: true,
      },
    },
  },
});
