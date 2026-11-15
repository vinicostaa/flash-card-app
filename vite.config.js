import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { localJsonDbPlugin } from './server/localDbPlugin';

// Custom Vite dev-server middleware plugin configured for /api/data (GET & POST)
// reading from and writing atomically to data/flashcards-db.json on disk (supports theme persistence).
export default defineConfig({
  plugins: [react(), localJsonDbPlugin()],
  server: {
    port: 5173,
    strictPort: true,
    watch: {
      ignored: ['**/data/**'],
    },
  },
});
