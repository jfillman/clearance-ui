import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

// The layout harness: the shell on the fake transport, served on its own. Nothing here is part of the shipped shell
// bundle (`yarn app:build` builds app/ only).
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  plugins: [react()],
  server: { port: 4173, strictPort: true, fs: { allow: ['..'] } },
});
