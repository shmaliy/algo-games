import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { VitePWA } from 'vite-plugin-pwa';
import { fileURLToPath } from 'node:url';

const content = fileURLToPath(new URL('../../content', import.meta.url));

export default defineConfig({
  base: './',
  resolve: { alias: { '@content': content } },
  server: { fs: { allow: ['../..'] } },
  build: { target: 'es2022', reportCompressedSize: true },
  plugins: [
    svelte(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      manifest: {
        name: 'Algorithmic games',
        short_name: 'Algo games',
        lang: 'en',
        start_url: './',
        display: 'standalone',
        background_color: '#efe7d8',
        theme_color: '#2a241d',
        icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,json}', '**/*-{latin,latin-ext,cyrillic}-*.woff2'],
        navigateFallback: 'index.html',
      },
    }),
  ],
});
