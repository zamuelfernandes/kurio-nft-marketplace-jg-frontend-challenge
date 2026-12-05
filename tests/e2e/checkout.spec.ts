import { test, type Page } from '@playwright/test'
import { addToCart, EMERALD, expect, login, open, SAGE, USERS } from './support'

async function readyCheckout(page: Page, scenarios: string[] = ['fast'], email: string = USERS.nova) {
  await login(page, email)
  await addToCart(page, [{ nftId: EMERALD, quantity: 2 }, { nftId: SAGE }])
  await open(page, '/checkout', scenarios)
  await expect(page.getByTestId('quote-total')).toHaveText('4,086 ETH') // 2×1.19 + 1.69 + 0.016
}
const confirm = (page: Page) => page.getByRole('button', { name: 'Confirmar compra' })
const ordersCount = (page: Page) => page.evaluate(async () => {
  const { token } = JSON.parse(localStorage.getItem('kurio.session')!)
  return (await (await fetch('/api/orders', { headers: { Authorization: `Bearer ${token}` } })).json()).length as number
})

test.describe('E2E-6 compra completa', () => {
  test('pagamento → pendente → confirmado em tempo real; carrinho esvazia @mobile', async ({ page }) => {
    await readyCheckout(page)
    await expect(page.getByLabel('Nome de exibição')).toHaveValue('Nova Sato') // pré-preenchido do perfil
    await confirm(page).click()
    await expect(page).toHaveURL(/\/orders\/ord_/)
    await expect(page.getByRole('heading', { name: 'Seus NFTs agora estão na sua carteira' })).toBeVisible({ timeout: 10_000 })
    await expect(page.getByRole('link', { name: /Ver no Etherscan/ })).toHaveAttribute('href', /etherscan\.io\/tx\/0x/)
    await expect(page.getByRole('link', { name: 'Carrinho, 0 itens' }).first()).toBeAttached()
    await page.reload() // recibo tem URL própria
    await expect(page.getByRole('heading', { name: 'Seus NFTs agora estão na sua carteira' })).toBeVisible()
  })

  test('usuário sem carteira é orientado a cadastrar uma', async ({ page }) => {
    await login(page, USERS.lia)
    await addToCart(page, [{ nftId: EMERALD }])
    await open(page, '/checkout')
    await expect(page.getByText('Cadastre uma carteira para continuar')).toBeVisible()
  })
})

test.describe('E2E-7 falhas no pagamento', () => {
  test('pagamento recusado mantém os itens no carrinho', async ({ page }) => {
    await readyCheckout(page, ['fast', 'payment-rejected'])
    await confirm(page).click()
    await expect(page.getByRole('heading', { name: 'Pagamento recusado' })).toBeVisible({ timeout: 10_000 })
    await page.getByRole('link', { name: 'Voltar ao carrinho' }).click()
    await expect(page.getByRole('region', { name: 'Itens do carrinho' }).getByText('Emerald Ape #042')).toBeVisible()
  })

  test('duplo clique cria um único pedido', async ({ page }) => {
    await readyCheckout(page)
    const before = await ordersCount(page)
    await confirm(page).dblclick()
    await expect(page).toHaveURL(/\/orders\/ord_/)
    expect(await ordersCount(page)).toBe(before + 1)
  })

  test('timeout na criação do pedido é recuperado pela mesma chave de idempotência', async ({ page }) => {
    test.setTimeout(60_000)
    await readyCheckout(page, ['fast', 'order-timeout'])
    const before = await ordersCount(page)
    await confirm(page).click()
    await expect(page).toHaveURL(/\/orders\/ord_/, { timeout: 30_000 })
    expect(await ordersCount(page)).toBe(before + 1)
  })

  test('carteira recusa a conexão: erro claro e nenhuma compra', async ({ page }) => {
    await readyCheckout(page, ['fast', 'wallet-refuse'])
    const before = await ordersCount(page)
    await confirm(page).click()
    await expect(page.getByRole('alert').filter({ hasText: 'A carteira recusou a conexão' })).toBeVisible()
    await expect(page).toHaveURL(/\/checkout(\?|$)/)
    expect(await ordersCount(page)).toBe(before)
  })

  test('preço mudou no servidor (evento perdido): pede reconfirmação com o novo total', async ({ page }) => {
    await readyCheckout(page)
    await page.evaluate((id) => window.__kurio.updateNft(id, { priceEth: '2.00' }, { silent: true }), SAGE)
    await confirm(page).click()
    const dialog = page.getByRole('dialog', { name: 'Os valores do pedido mudaram' })
    await expect(dialog).toBeVisible()
    await expect(dialog.getByTestId('new-total')).toHaveText('4,396 ETH')
    await dialog.getByRole('button', { name: /Confirmar com 4,396 ETH/ }).click()
    await expect(page).toHaveURL(/\/orders\/ord_/)
    await expect(page.getByText('4,396 ETH').first()).toBeVisible()
  })
})

test.describe('E2E-9 tempo real no checkout', () => {
  test('mudança de preço por socket atualiza o total e avisa', async ({ page }) => {
    await readyCheckout(page, ['fast', 'price-change'])
    await expect(page.getByText(/O preço de .* mudou/)).toBeVisible({ timeout: 8_000 })
    await expect(page.getByTestId('quote-total')).toHaveText('4,286 ETH') // 1º item +0.10 × 2
  })

  test('edição esgotada por socket bloqueia a compra', async ({ page }) => {
    await readyCheckout(page, ['fast', 'sold-out'])
    await expect(page.getByRole('alert').filter({ hasText: /esgot|Disponível/i })).toBeVisible({ timeout: 8_000 })
    await expect(confirm(page)).toBeDisabled()
  })
})
