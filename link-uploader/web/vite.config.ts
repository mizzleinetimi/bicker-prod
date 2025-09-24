import { defineConfig } from 'vite';
import { fileURLToPath } from 'url';
import path from 'path';
import react from '@vitejs/plugin-react';
const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: __dirname,
  plugins: [react()],
  server: {
    port: 5180,
    proxy: {
      '/info': 'http://localhost:4000',
      '/download': 'http://localhost:4000',
      '/audio': 'http://localhost:4000',
      '/preview': 'http://localhost:4000'
    }
  },
  build: {
    outDir: 'dist'
  }
});
