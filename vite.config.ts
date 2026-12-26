import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Friday's local preview forwards browser traffic through port 4031.
// This is development-only; production builds do not use the HMR server.
export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    hmr: {
      clientPort: 4031,
    },
  },
})
