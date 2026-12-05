import { defineConfig, devices } from '@playwright/test'

/**
 * E2E contra o build de produção (vite preview) com os mocks ligados: mesmo artefato que vai para o deploy.
 * Cada teste roda num contexto novo → localStorage/sessionStorage vazios → banco simulado volta às fixtures (estado isolado).
 */
const PORT = 4173
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 45_000,
  expect: { timeout: 8_000, toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: 'disabled' } },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    channel: 'chrome', // Chrome do sistema (sem download de browsers)
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], channel: 'chrome', viewport: { width: 1440, height: 900 } } },
    // mobile: fluxos marcados com @mobile + regressão visual
    { name: 'mobile', use: { ...devices['Pixel 7'], channel: 'chrome', viewport: { width: 390, height: 844 } }, grep: /@mobile|@visual/ }, // 390 px: largura pedida no README do desafio
  ],
  webServer: {
    command: `pnpm exec vite build && pnpm exec vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
})
