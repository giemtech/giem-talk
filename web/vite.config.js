import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'fs'
const { version } = JSON.parse(readFileSync('./package.json', 'utf8'))
export default defineConfig({
  plugins: [react(), {
    name: 'version-file',
    generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version }) }) },
  }],
  base: './',
  define: { __APP_VERSION__: JSON.stringify(version) },
})
