import { readFileSync } from 'node:fs'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// Exercise Cloudflare's global /* response headers in preview and Playwright.
const globalRule = readFileSync(new URL('./public/_headers', import.meta.url), 'utf8').split(
  /\n(?=\S)/,
)[0]
const headers = Object.fromEntries(
  Array.from(globalRule.matchAll(/^ +([\w-]+): (.+)$/gm), ([, key, value]) => [key, value]),
)

export default defineConfig({
  preview: { headers },
  base: './',
  plugins: [react()],
  test: { include: ['src/**/*.test.ts'] },
})
