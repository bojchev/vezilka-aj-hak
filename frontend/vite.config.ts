import { defineConfig } from 'vite'
import clips from './src/constants/voice.json'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'glas-offline',
      enforce: 'post',
      generateBundle(_, bundle) {
        const files = Object.keys(bundle).filter((name) => name.startsWith('assets/'))
        const assets = [
          '/',
          '/index.html',
          ...files.map((name) => '/' + name),
          ...Object.keys(clips).map((key) => '/audio/' + key + '.wav'),
        ]
        const version = 'glas-shell-' + Date.now()
        this.emitFile({
          type: 'asset',
          fileName: 'offline-assets.js',
          source: 'self.version=' + JSON.stringify(version) + ';self.assets=' + JSON.stringify(assets),
        })
      },
    },
  ],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8010',
        changeOrigin: true,
      },
    },
  },
})
