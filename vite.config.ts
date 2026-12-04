import { defineConfig } from 'vite'
import { readFileSync } from 'node:fs'

const rawBase = process.env.VITE_BASE_PATH || '/'
const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`
const androidGradle = readFileSync(new URL('./android/app/build.gradle', import.meta.url), 'utf8')
const versionCode = androidGradle.match(/^\s*versionCode\s+(\d+)\s*$/m)?.[1]
if (!versionCode) throw new Error('Missing Android versionCode')

export default defineConfig({
  base,
  define: { __LUMINA_VERSION_CODE__: versionCode },
  build: {
    outDir: process.env.VITE_OUT_DIR || 'dist',
  },
})
