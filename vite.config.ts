import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { localForms } from './server/local'

const previewHost = process.env.CODEX_PREVIEW_HOST

export default defineConfig({
  plugins: [react(), localForms()],
  server: { allowedHosts: previewHost ? [previewHost] : [] },
  preview: { allowedHosts: previewHost ? [previewHost] : [] },
})
