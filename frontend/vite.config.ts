/// <reference types="vitest/config" />
import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import { playwright } from '@vitest/browser-playwright'

const target =
  process.env.RISKCASE_API_URL ??
  process.env.services__webapi__https__0 ??
  process.env.services__webapi__http__0 ??
  'http://localhost:5250'
const api = { target, secure: false, changeOrigin: true }
const proxy = { '/api': api, '/openapi': api, '/scalar': api }

export default defineConfig({
  plugins: [
    tanstackRouter({ target: 'react', autoCodeSplitting: true }),
    react(),
    tailwindcss(),
  ],
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
  server: { port: Number(process.env.PORT ?? 5173), strictPort: true, proxy },
  preview: { proxy },
  test: {
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    silent: 'passed-only',
    unstubEnvs: true,
    browser: {
      enabled: true,
      provider: playwright(),
      instances: [{ browser: 'chromium' }],
    },
    coverage: {
      exclude: [
        'src/components/ui/**',
        'src/routeTree.gen.ts',
        'src/test-utils/**',
        'src/routes/**',
      ],
    },
  },
})
