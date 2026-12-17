import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { guides } from './geo/build/plugin.mjs'
import { identity } from './geo/identity.mjs'

export default defineConfig({
  appType: 'mpa',
  plugins: [react(), guides()],
  define: {
    __E5_NOTICE__: JSON.stringify({ text: identity.dataNotice, privacyUrl: identity.privacyUrl }),
  },
  server: { proxy: { '/api': 'http://127.0.0.1:8000' } },
})
