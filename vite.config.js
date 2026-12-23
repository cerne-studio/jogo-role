import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import basicSsl from '@vitejs/plugin-basic-ssl'

// `npm run dev:celular` serve em HTTPS na rede local: o sensor de inclinação do celular só funciona em HTTPS.
export default defineConfig(({ mode }) => ({
  base: '/jogo-role/',
  plugins: [react(), mode === 'celular' && basicSsl()],
  server: {
    host: true,
    port: 5188,
    strictPort: true,
  },
}))
