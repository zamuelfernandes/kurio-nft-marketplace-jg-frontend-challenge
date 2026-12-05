import { test } from '@playwright/test'
import { addToCart, EMERALD, expect, login, open, SAGE } from './support'

test.describe('E2E-5 carrinho', () => {
  test('visitante adiciona pelo detalhe, altera quantidade e o total vem do servidor @mobile', async ({ page }) => {
    await open(page, '/nfts/emerald-ape-042')
    await page.getByRole('radio', { name: /Aberta/i }).click()
    await page.getByRole('button', { name: 'COMPRAR', exact: true }).click()
    await expect(page).toHaveURL(/\/cart$/)
    await expect(page.getByTestId('quote-total')).toHaveText('1,206 ETH') // 1.19 + taxa 0.016
    await page.getByRole('button', { name: 'Aumentar quantidade de emerald ape #042' }).click()
    await expect(page.getByTestId('quote-total')).toHaveText('2,396 ETH')
    await page.reload()
    await expect(page.getByTestId('quote-total')).toHaveText('2,396 ETH') // persistido
  })

  test('quantidade limitada pela disponibilidade da edição', async ({ page }) => {
    await open(page, '/')
    await addToCart(page, [{ nftId: EMERALD, editionId: '1-10', quantity: 3 }]) // edição tem 3
    await open(page, '/cart')
    await expect(page.getByRole('button', { name: 'Aumentar quantidade de emerald ape #042' })).toBeDisabled()
  })

  test('cupom inválido mostra erro no campo; válido aplica desconto e pode ser removido', async ({ page }) => {
    await open(page, '/')
    await addToCart(page, [{ nftId: SAGE, quantity: 2 }])
    await open(page, '/cart')
    const code = page.getByLabel('Código promocional')
    await code.fill('NAOEXISTE')
    await page.getByRole('button', { name: 'Aplicar' }).click()
    await expect(code).toHaveAttribute('aria-invalid', 'true')
    await expect(page.getByRole('alert').filter({ hasText: /inválido/i })).toBeVisible()
    await code.fill('kurio10')
    await page.getByRole('button', { name: 'Aplicar' }).click()
    await expect(page.getByText('KURIO10')).toBeVisible()
    await expect(page.getByTestId('quote-total')).toHaveText('3,058 ETH') // 3.38 − 10% + 0.016
    await page.getByRole('button', { name: 'Remover cupom KURIO10' }).click()
    await expect(page.getByTestId('quote-total')).toHaveText('3,396 ETH')
  })

  test('carrinho do visitante é unido ao da conta no login', async ({ page }) => {
    await open(page, '/')
    await addToCart(page, [{ nftId: EMERALD, quantity: 2 }])
    await open(page, '/login?redirect=/cart')
    await page.getByLabel('E-mail', { exact: true }).fill('theo@kurio.test')
    await page.getByLabel('Senha', { exact: true }).fill('Kurio#2026')
    await page.getByRole('button', { name: 'Entrar', exact: true }).click()
    await expect(page).toHaveURL(/\/cart$/)
    await expect(page.getByRole('region', { name: 'Itens do carrinho' }).getByText('Emerald Ape #042')).toBeVisible()
    await expect(page.getByRole('group', { name: /Quantidade de Emerald Ape #042/ }).locator('output')).toHaveText('2')
  })

  test('remover último item mostra carrinho vazio', async ({ page }) => {
    await login(page)
    await addToCart(page, [{ nftId: EMERALD }])
    await open(page, '/cart')
    await page.getByRole('button', { name: 'Remover Emerald Ape #042 do carrinho' }).click()
    await expect(page.getByText('Seu carrinho está vazio')).toBeVisible()
  })
})

test.describe('E2E-4 favoritos', () => {
  test('favoritar aparece na lista de interesse', async ({ page }) => {
    await login(page)
    await open(page, '/nfts/emerald-ape-042')
    await page.getByRole('button', { name: 'Favoritar', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Favorito', exact: true })).toHaveAttribute('aria-pressed', 'true')
    await open(page, '/account/favorites')
    await expect(page.getByRole('link', { name: 'Emerald Ape #042', exact: true })).toBeVisible()
  })

  test('falha ao favoritar desfaz a atualização otimista', async ({ page }) => {
    await login(page)
    await open(page, '/nfts/emerald-ape-042', ['fast', 'favorite-fail'])
    await page.getByRole('button', { name: 'Favoritar', exact: true }).click()
    await expect(page.getByText('Não foi possível favoritar')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Favoritar', exact: true })).toHaveAttribute('aria-pressed', 'false')
  })

  test('visitante que tenta favoritar vê o login por cima do detalhe', async ({ page }) => {
    await open(page, '/nfts/emerald-ape-042')
    await page.getByRole('button', { name: 'Favoritar', exact: true }).click()
    await expect(page.getByRole('dialog', { name: 'Entrar na Kurio' })).toBeVisible()
    await expect(page).toHaveURL(/\/nfts\/emerald-ape-042/)
  })

  test('visitante no carrinho: "Entrar e finalizar" abre login e segue para o pagamento', async ({ page }) => {
    await open(page, '/')
    await addToCart(page, [{ nftId: EMERALD }])
    await open(page, '/cart')
    await page.getByRole('button', { name: 'Entrar e finalizar' }).click()
    const dialog = page.getByRole('dialog', { name: 'Entrar na Kurio' })
    await dialog.getByLabel('E-mail', { exact: true }).fill('nova@kurio.test')
    await dialog.getByLabel('Senha', { exact: true }).fill('Kurio#2026')
    await dialog.getByRole('button', { name: 'Entrar', exact: true }).click()
    await expect(page).toHaveURL(/\/checkout/)
  })
})
