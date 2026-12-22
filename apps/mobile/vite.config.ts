import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig(({ mode }) => ({
  build: { outDir: mode === 'native' ? 'dist-native' : 'dist' },
  plugins: [react(), mode !== 'native' && VitePWA({
    manifest: {
      name: 'animOS',
      short_name: 'animOS',
      display: 'standalone',
      start_url: '/',
      background_color: '#0a0a0a',
      theme_color: '#0a0a0a',
      icons: [192, 512].map(size => ({
        src: `/icon-${size}.png`, sizes: `${size}x${size}`, type: 'image/png',
      })),
    },
    workbox: { globPatterns: ['**/*.{html,css,js,woff2,png,svg}'] },
  })],
}))
