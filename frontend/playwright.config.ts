import { defineConfig, devices } from '@playwright/test'

// Solo para las capturas de pantalla (npm run capturas). Ver e2e/capturas.spec.ts.
const PUERTO = 5179

export default defineConfig({
  testDir: './e2e',
  outputDir: './test-results',
  fullyParallel: true,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PUERTO}`,
    locale: 'es-CO',
    timezoneId: 'America/Bogota',
    ...devices['Desktop Chrome'],
  },
  projects: [{ name: 'chromium' }],
  webServer: {
    // Puerto propio para no chocar con `npm run dev`. La API va al mismo origen y la intercepta page.route.
    command: `npx vite --port ${PUERTO} --strictPort`,
    url: `http://localhost:${PUERTO}`,
    reuseExistingServer: false,
    env: { VITE_API_URL: '/api/v1' },
    timeout: 120_000,
  },
})
