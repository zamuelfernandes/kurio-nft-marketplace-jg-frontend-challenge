import { test } from '@playwright/test'
import { EMERALD, expect, open } from './support'

const price = (page: import('@playwright/test').Page) => page.locator('main h1 + div p').first()

test.describe('E2E-10 eventos: duplicados, antigos e reconexão', () => {
  test('preço atualiza por evento; duplicata e versão antiga são ignoradas', async ({ page }) => {
    await open(page, '/nfts/emerald-ape-042')
    await expect(price(page)).toHaveText('1,19 ETH')
    await page.waitForFunction(() => window.__kurio.realtime.connectionCount > 0)
    await page.evaluate((id) => window.__kurio.updateNft(id, { priceEth: '1.50' }), EMERALD)
    await expect(price(page)).toHaveText('1,50 ETH')
    await page.evaluate((id) => window.__kurio.updateNft(id, { priceEth: '2.50' }), EMERALD)
    await expect(price(page)).toHaveText('2,50 ETH')
    await page.evaluate((id) => { window.__kurio.realtime.replayLast(); window.__kurio.realtime.emitStale(id) }, EMERALD)
    await page.waitForTimeout(500)
    await expect(price(page)).toHaveText('2,50 ETH') // não regrediu para 1,50
  })

  test('após queda do socket, a tela reconcilia com o REST', async ({ page }) => {
    await open(page, '/nfts/emerald-ape-042')
    await page.waitForFunction(() => window.__kurio.realtime.connectionCount > 0)
    // mudança que o cliente "perdeu" (sem evento) + queda de conexão
    await page.evaluate((id) => { window.__kurio.updateNft(id, { priceEth: '3.33' }, { silent: true }); window.__kurio.realtime.dropAll() }, EMERALD)
    await expect(price(page)).toHaveText('3,33 ETH', { timeout: 15_000 })
  })
})
