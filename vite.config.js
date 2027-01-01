import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'

const apiTarget = process.env.VITE_API_PROXY || 'http://127.0.0.1:8088'

export default defineConfig({
  base: './',
  plugins: [vue(), tailwindcss()],
  server: {
    proxy: {
      '/api': {
        target: apiTarget,
        // Preserve the browser's same-origin Host on local dev and preview ports.
        changeOrigin: !['localhost', '127.0.0.1', '[::1]'].includes(new URL(apiTarget).hostname)
      }
    }
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true
  }
})
