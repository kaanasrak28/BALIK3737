import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// base './' sayesinde uygulama hangi adreste yayınlanırsa yayınlansın çalışır
// (ör. kullanici.github.io/balikci-defteri/).
export default defineConfig({
  base: './',
  define: {
    __BUILD__: JSON.stringify(new Date().toLocaleString('sv-SE', { timeZone: 'Europe/Istanbul' }).slice(0, 16)),
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'Balıkçım',
        short_name: 'Balıkçım',
        description: 'Denizde hava durumu, tekneler, dükkan, stok ve masraf takibi',
        lang: 'tr',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#f1f4f6',
        theme_color: '#0b4f6c',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,jpg,webmanifest}'],
        navigateFallback: 'index.html',
        // Harita resmi ve veri dosyaları açılırken uygulama sayfası yerine kendileri gelsin
        navigateFallbackDenylist: [/\/mgm\//, /\.(png|jpg|json)$/],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        cleanupOutdatedCaches: true,
      },
    }),
  ],
});
