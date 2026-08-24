import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const environment = loadEnv(mode, process.cwd(), '')
  if (mode === 'production') {
    if (!environment.VITE_API_URL) throw new Error('VITE_API_URL é obrigatória no build de produção.')
    const apiUrl = new URL(environment.VITE_API_URL)
    const localHost = apiUrl.hostname === 'localhost' || apiUrl.hostname === '127.0.0.1'
    if (apiUrl.protocol !== 'https:' && !localHost) {
      throw new Error('VITE_API_URL precisa usar HTTPS fora do ambiente local.')
    }
  }

  return {
    plugins: [react()],
    server: {
      host: '127.0.0.1',
      port: 4173,
    },
    preview: {
      host: '127.0.0.1',
      port: 4173,
    },
  }
})
