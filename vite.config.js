import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { prescreenDraftPlugin } from './server/prescreenDraft.js'

export default defineConfig({
  plugins: [vue(), prescreenDraftPlugin()],
  server: { port: 5175 },
  build: {
    rollupOptions: {
      input: {
        app: fileURLToPath(new URL('./index.html', import.meta.url)),
        styleguide: fileURLToPath(new URL('./styleguide.html', import.meta.url))
      }
    }
  }
})
