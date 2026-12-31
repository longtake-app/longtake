import react from '@vitejs/plugin-react'
import { readFile } from 'node:fs/promises'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

const DEVELOPMENT_PORT = 18210

/** Panels ask the program for the host script; here in the browser this answers instead. */
function extensionHost(): Plugin {
  const kinds: Record<string, string> = { js: 'text/javascript', css: 'text/css' }
  return {
    name: 'extension-host',
    configureServer(server) {
      server.middlewares.use('/host', async ({ url = '' }, response) => {
        const file = url.slice(1)
        response.setHeader('Content-Type', kinds[file.split('.').at(-1) ?? ''] ?? 'text/plain')
        response.setHeader('Access-Control-Allow-Origin', '*')
        response.end(await readFile(`${import.meta.dirname}/extension-host/${file}`))
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), extensionHost()],
  server: {
    host: '127.0.0.1',
    port: DEVELOPMENT_PORT,
    strictPort: true,
    watch: {
      ignored: [`${import.meta.dirname}/src-tauri/**`, `${import.meta.dirname}/testing/**`],
    },
  },
  build: {
    // 267 flags inside the script would be read at every start; as files only the shown ones are.
    assetsInlineLimit: (file) => (file.endsWith('.svg') ? false : undefined),
    rollupOptions: {
      output: { manualChunks: { react: ['react', 'react-dom'], motion: ['motion/react'] } },
    },
    target: 'chrome120',
  },
  test: {
    include: ['tests/**/*.test.{ts,tsx}'],
    environment: 'jsdom',
    setupFiles: ['tests/support/browser.ts'],
  },
})
