import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { configDefaults } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, 'VITE_')
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'prompt', // avisa antes de actualizar: ver components/VersionNueva.tsx
        manifest: {
          id: '/',
          name: env.VITE_NOMBRE_NEGOCIO?.trim() || 'PetSpa',
          short_name: env.VITE_NOMBRE_CORTO?.trim() || 'PetSpa', // va bajo el ícono: 12 letras como máximo
          description: 'Agenda las citas de peluquería de tu mascota.',
          lang: 'es-CO',
          start_url: '/',
          scope: '/',
          display: 'standalone',
          // Tokens primario-600 y fondo de src/index.css: el manifest no puede leer variables CSS.
          theme_color: '#d3136e',
          background_color: '#f8f7fb',
          icons: [
            { src: '/icono-192.png', sizes: '192x192', type: 'image/png' },
            { src: '/icono-512.png', sizes: '512x512', type: 'image/png' },
            { src: '/icono-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          // Solo se guardan las pantallas. Las respuestas de la API no se guardan nunca en el dispositivo: llevan
          // datos personales y alertas internas (Ley 1581). No agregar runtimeCaching para la API.
          globPatterns: ['**/*.{html,js,css,svg,png,woff2}'],
          globIgnores: ['**/*-{cyrillic,cyrillic-ext,greek,greek-ext,vietnamese}-*.woff2'],
          cleanupOutdatedCaches: true,
        },
      }),
    ],
    server: { port: 5173 },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      // e2e/ es de Playwright (npm run capturas), no de vitest.
      exclude: [...configDefaults.exclude, 'e2e/**'],
    },
  }
})
