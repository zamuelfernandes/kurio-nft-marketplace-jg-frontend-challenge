import { test } from '@playwright/test'
import { addToCart, EMERALD, expect, login, open, SAGE } from './support'

/** Regressão visual das telas principais (baselines versionadas em visual.spec.ts-snapshots/). */
test.describe('regressão visual @visual', () => {
  const settle = async (page: import('@playwright/test').Page) => {
    await page.evaluate(() => document.fonts.ready)
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0)
    await page.waitForLoadState('networkidle')
  }

  test('início', async ({ page }) => {
    await open(page, '/')
    await settle(page)
    await expect(page).toHaveScreenshot('inicio.png')
  })

  test('detalhe', async ({ page }) => {
    await open(page, '/nfts/emerald-ape-042')
    await settle(page)
    await expect(page).toHaveScreenshot('detalhe.png')
  })

  test('carrinho', async ({ page }) => {
    await open(page, '/')
    await addToCart(page, [{ nftId: EMERALD, quantity: 2 }, { nftId: SAGE }])
    await open(page, '/cart')
    await settle(page)
    await expect(page).toHaveScreenshot('carrinho.png')
  })

  test('pagamento', async ({ page }) => {
    await login(page)
    await addToCart(page, [{ nftId: EMERALD, quantity: 2 }, { nftId: SAGE }])
    await open(page, '/checkout')
    await settle(page)
    await expect(page).toHaveScreenshot('pagamento.png')
  })
})
