import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'

/**
 * GitHub Pages project sites live under /<repo>/ while Cloudflare Pages and
 * custom domains live at /. The CI workflow sets VITE_BASE_PATH, so the same
 * build works for both targets.
 */
function normalizeBase(value: string | undefined): string {
  const raw = (value ?? '').trim()
  if (!raw || raw === '/') return '/'
  const withLeading = raw.startsWith('/') ? raw : `/${raw}`
  return withLeading.endsWith('/') ? withLeading : `${withLeading}/`
}

const page = (path: string) => fileURLToPath(new URL(path, import.meta.url))

export default defineConfig({
  base: normalizeBase(process.env.VITE_BASE_PATH),
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    rollupOptions: {
      input: {
        home: page('./index.html'),
        howItWorks: page('./how-it-works/index.html'),
        privacy: page('./privacy/index.html'),
        credits: page('./credits/index.html'),
        notFound: page('./404.html'),
      },
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
})
