import {fileURLToPath} from 'node:url'
import {validatePublicGoygoyAssets} from '../../packages/game-goygoy/src/validate-public-assets'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwind(), {
    name:'bimasa-public-goygoy-assets',
    buildStart:() => validatePublicGoygoyAssets(fileURLToPath(new URL('./public', import.meta.url))),
  }],
  build: {
    // The server's font-src policy only permits same-origin URLs.
    assetsInlineLimit: (path) => path.endsWith('.woff2') ? false : undefined,
    rollupOptions: {
      output: {
        // Keep the stable UI runtime cacheable across BiMasa releases.
        manualChunks: id => /\/node_modules\/(react|react-dom|scheduler)\//.test(id) ? 'react-runtime' : undefined,
      },
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': 'http://localhost:3001',
      '/socket.io': { target: 'http://localhost:3001', ws: true },
    },
  },
})
