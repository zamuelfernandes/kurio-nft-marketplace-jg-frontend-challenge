import { test } from '@playwright/test'
import { expect, open } from './support'

const cards = (page: import('@playwright/test').Page) => page.locator('#catalogo article h3')

test.describe('E2E-1 catálogo: busca, filtros, histórico', () => {
  test('busca + filtro refletem na URL e sobrevivem a voltar/recarregar @mobile', async ({ page, isMobile }) => {
    await open(page, '/')
    await page.getByRole('button', { name: 'Buscar', exact: true }).click()
    await page.getByRole('searchbox', { name: 'Buscar NFTs' }).last().fill('Nomad')
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/q=Nomad/)
    await expect(cards(page).first()).toBeVisible()
    // a busca também casa coleção/criador, então basta que o resultado seja um subconjunto que inclua "Nomad"
    expect((await cards(page).allTextContents()).some((n) => n.includes('Nomad'))).toBe(true)
    await expect(page.getByText(/\d+ NFTs encontrados/)).not.toHaveText(/^60 /)

    if (isMobile) await page.getByRole('button', { name: 'Abrir filtros' }).click()
    await page.getByRole('checkbox', { name: /Colecionáveis/ }).first().click()
    await expect(page).toHaveURL(/category=.*collectibles/)
    if (isMobile) await page.keyboard.press('Escape')
    await expect(page.getByText(/NFTs encontrados/)).toHaveText(/^1\b|^\d+ NFTs/)

    await page.goBack()
    await expect(page).not.toHaveURL(/category=/)
    await expect(page).toHaveURL(/q=Nomad/)
    await page.reload()
    await expect(page.getByText('“Nomad”')).toBeVisible()
  })

  test('respostas fora de ordem (jitter) não sobrescrevem o filtro atual', async ({ page }) => {
    await open(page, '/', ['jitter'])
    const tabs = page.getByRole('group', { name: 'Seleção do catálogo' })
    await tabs.getByRole('button', { name: 'Novos lançamentos' }).click()
    await tabs.getByRole('button', { name: 'Em alta' }).click()
    await tabs.getByRole('button', { name: 'Novos lançamentos' }).click()
    await expect(page).toHaveURL(/tab=new/)
    await expect(page.locator('#catalogo [aria-busy="true"]')).toHaveCount(0, { timeout: 10_000 })
    // a grade final deve ser a da aba selecionada (mesmo resultado de uma carga direta)
    const shown = await cards(page).allTextContents()
    const expected = await page.evaluate(async () => (await (await fetch('/api/nfts?tab=new&pageSize=9')).json()).items.map((n: { name: string }) => n.name))
    expect(shown).toEqual(expected)
  })

  test('falha transitória é recuperada por retry automático (flaky)', async ({ page }) => {
    await open(page, '/', ['flaky'])
    await expect(cards(page)).toHaveCount(9)
    await expect(page.getByText('Não foi possível carregar o catálogo')).toHaveCount(0)
  })
})

test.describe('E2E-12 estados de carregamento, vazio e erro', () => {
  test('skeleton durante carga lenta', async ({ page }) => {
    await open(page, '/', ['slow'])
    await expect(page.getByLabel('Carregando NFTs')).toBeVisible()
    await expect(cards(page)).toHaveCount(9, { timeout: 10_000 })
  })

  test('erro de servidor mostra estado de erro e "Tentar novamente" recupera', async ({ page }) => {
    await open(page, '/', ['server-error'])
    await expect(page.getByText('Não foi possível carregar o catálogo')).toBeVisible({ timeout: 15_000 })
    await page.evaluate(() => window.__kurio.setScenarios(['fast']))
    await page.getByRole('button', { name: 'Tentar novamente' }).click()
    await expect(cards(page)).toHaveCount(9)
  })

  test('catálogo vazio', async ({ page }) => {
    await open(page, '/', ['empty'])
    await expect(page.getByText('Nenhum NFT encontrado')).toBeVisible()
  })
})

test.describe('E2E-2 detalhe', () => {
  test('acesso direto e refresh no detalhe @mobile', async ({ page }) => {
    await open(page, '/nfts/emerald-ape-042')
    await expect(page.getByRole('heading', { level: 1, name: 'Emerald Ape #042' })).toBeVisible()
    await page.reload()
    await expect(page.getByRole('heading', { level: 1, name: 'Emerald Ape #042' })).toBeVisible()
    await expect(page.getByRole('radio', { name: /^1\/1 \(esgotada\)/ })).toBeDisabled() // edição esgotada
  })

  test('NFT inexistente e rota inexistente mostram 404', async ({ page }) => {
    await open(page, '/nfts/nao-existe')
    await expect(page.getByRole('heading', { name: 'NFT não encontrado' })).toBeVisible()
    await open(page, '/rota/qualquer')
    await expect(page.getByRole('heading', { name: 'Página não encontrada' })).toBeVisible()
  })
})
