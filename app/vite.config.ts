import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { resolve } from 'path'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Firebase config lives in .env.local at the repo root (gitignored).
  envDir: resolve(__dirname, '..'),
  // Expose the unprefixed FIREBASE_* / APP_CHECK_* names fixed by the brief.
  envPrefix: ['VITE_', 'FIREBASE_', 'APP_CHECK_'],
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        probe: resolve(__dirname, 'probe.html'),
        gate: resolve(__dirname, 'gate.html'),
      },
    },
  },
})
