import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react(), tailwindcss()],

  // Tells scripts/prerender.mjs which files each page needs.
  build: { manifest: true },
})
