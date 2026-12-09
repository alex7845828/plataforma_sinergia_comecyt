import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'url'
import { PORTADAS_MODULOS } from './src/curso/portadasModulos.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const apiProxy = Object.fromEntries(
  ["/api", "/avatars", "/certificados"].map(route => [route, "http://localhost:4000"])
)
function repasoSinConexion() {
  return {
    name: 'agora-repaso-sin-conexion',
    apply: 'build',
    generateBundle: { order: 'post', handler(_, bundle) {
      const recursos = Object.keys(bundle).filter(nombre => /\.(js|css|woff2?)$/.test(nombre)).sort();
      const fotos = Object.values(PORTADAS_MODULOS).map(foto => foto.src);
      const huellasFotos = fotos.map(src => `${src}:${createHash('sha256').update(readFileSync(path.join(__dirname, 'public', src.slice(1)))).digest('hex')}`);
      const revision = createHash('sha256').update([...recursos, ...huellasFotos].join('\n')).digest('hex').slice(0, 16);
      this.emitFile({
        type: 'asset',
        fileName: 'repaso-sw.js',
        source: `
          const cacheName = 'agora-repaso-${revision}';
          const assets = ${JSON.stringify([...recursos.map(nombre => '/' + nombre), ...fotos])};
          self.addEventListener('install', event => {
            event.waitUntil(caches.open(cacheName).then(async cache => {
              try {
                await cache.addAll(['/repaso', '/login', ...assets]);
              } catch (error) {
                await caches.delete(cacheName);
                throw error;
              }
              await self.skipWaiting();
            }));
          });
          self.addEventListener('activate', event => {
            event.waitUntil(caches.keys().then(async keys => {
              await Promise.all(keys.filter(key => key.startsWith('agora-repaso-') && key !== cacheName).map(key => caches.delete(key)));
              await self.clients.claim();
            }));
          });
          self.addEventListener('fetch', event => {
            const url = new URL(event.request.url);
            if (url.origin !== self.location.origin || event.request.method !== 'GET') return;
            if (event.request.mode === 'navigate' && ['/repaso', '/login'].includes(url.pathname)) {
              event.respondWith(fetch(event.request).catch(async () => (await caches.open(cacheName)).match(url.pathname)));
            } else if (assets.includes(url.pathname)) {
              event.respondWith(caches.open(cacheName).then(async cache => (await cache.match(url.pathname)) || fetch(event.request)));
            }
          });
        `
      });
    } }
  };
}

export default defineConfig({
  plugins: [react(), repasoSinConexion()],
  server: {
    host: 'localhost',
    port: 5173,
    strictPort: false,
    open: '/login',
    proxy: apiProxy,
  },
  preview: { proxy: apiProxy },
  resolve: {
    dedupe: ['react', 'react-dom'], // 👈 Evita duplicar React
    alias: {
      '@': path.resolve(__dirname, './src'), // 👈 Agrega esta línea
    },
  }
})
