import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { resolve } from 'path'
import { readFileSync, writeFileSync } from 'fs'

function rootPwaManifest(base) {
  const prefix = base.endsWith('/') ? base : `${base}/`
  return {
    name: 'root-pwa-manifest',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        return html.replace(
          /<link rel="manifest" href="[^"]+"\s*\/?>/,
          `<link rel="manifest" href="${prefix}manifest.webmanifest" />`,
        )
      },
    },
    closeBundle() {
      const manifestPath = resolve(__dirname, 'dist/manifest.webmanifest')
      const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
      manifest.id = prefix
      manifest.start_url = `${prefix}#/month`
      manifest.scope = prefix
      manifest.icons = (manifest.icons || []).map((icon) => ({
        ...icon,
        src: `${prefix}icons/${String(icon.src).split('/').pop()}`,
      }))
      writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)
    },
  }
}

export default defineConfig(({ mode }) => {
  const base = mode === 'production' ? '/Overtime-v2/' : '/'
  return {
    base,
    plugins: [
      tailwindcss(),
      rootPwaManifest(base),
      VitePWA({
        registerType: 'prompt',
        includeAssets: ['icons/*.svg', 'icons/*.png', 'offline.html'],
        manifest: false,
        workbox: {
          skipWaiting: false,
          clientsClaim: true,
          navigateFallback: 'index.html',
          navigateFallbackDenylist: [/\/data\//],
          runtimeCaching: [
            {
              urlPattern: ({ request }) => request.destination === 'font',
              handler: 'CacheFirst',
              options: {
                cacheName: 'ow-fonts',
                expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
        },
      }),
    ],
    build: {
      outDir: 'dist',
      minify: 'esbuild',
      rollupOptions: {
        input: {
          main: resolve(__dirname, 'index.html'),
          uikit: resolve(__dirname, 'uikit.html'),
          offline: resolve(__dirname, 'offline.html'),
        },
      },
    },
    server: {
      port: 3000,
      open: true,
    },
    publicDir: 'public',
  }
})
