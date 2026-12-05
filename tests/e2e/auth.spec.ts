import { test } from '@playwright/test'
import { expect, login, open, PASSWORD, USERS } from './support'

test.describe('E2E-3 autenticação e sessão', () => {
  test('rota protegida → dialog de login → volta para a rota original @mobile', async ({ page }) => {
    await open(page, '/account/profile')
    await expect(page).toHaveURL(/auth=login.*redirect=%2Faccount%2Fprofile/)
    await expect(page.getByRole('dialog', { name: 'Entrar na Kurio' })).toBeVisible()
    await page.getByLabel('E-mail', { exact: true }).fill(USERS.nova)
    await page.getByLabel('Senha', { exact: true }).fill(PASSWORD)
    await page.getByRole('button', { name: 'Entrar', exact: true }).click()
    await expect(page).toHaveURL(/\/account\/profile(\?|$)/)
    await expect(page.getByLabel('Nome de exibição')).toHaveValue('Nova Sato')
  })

  test('credenciais inválidas mostram erro sem limpar o e-mail', async ({ page }) => {
    await open(page, '/login')
    await page.getByLabel('E-mail', { exact: true }).fill(USERS.nova)
    await page.getByLabel('Senha', { exact: true }).fill('errada123')
    await page.getByRole('button', { name: 'Entrar', exact: true }).click()
    await expect(page.getByRole('alert').filter({ hasText: /incorret|inválid/i })).toBeVisible()
    await expect(page.getByLabel('E-mail', { exact: true })).toHaveValue(USERS.nova)
  })

  test('cadastro valida campos e cria a conta', async ({ page }) => {
    await open(page, '/register')
    await page.getByRole('button', { name: 'Criar conta' }).last().click()
    await expect(page.getByText('Mínimo de 3 caracteres.')).toBeVisible()
    await page.getByLabel('Nome de usuário').fill('novo.colecionador')
    await page.getByLabel('E-mail', { exact: true }).fill('novo@kurio.test')
    await page.getByLabel('Senha', { exact: true }).fill('senha1234')
    await page.getByLabel('Confirmar senha').fill('senha9999')
    await page.getByRole('button', { name: 'Criar conta' }).last().click()
    await expect(page.getByText('As senhas não conferem.')).toBeVisible()
    await page.getByLabel('Confirmar senha').fill('senha1234')
    await page.getByRole('button', { name: 'Criar conta' }).last().click()
    await expect(page.getByRole('button', { name: /Conta de novo.colecionador/ })).toBeVisible()
  })

  test('sessão expirada abre login por cima e mantém a tela', async ({ page }) => {
    await login(page)
    await open(page, '/account/profile', ['fast', 'session-expired'])
    const dialog = page.getByRole('dialog', { name: 'Sua sessão expirou' })
    await expect(dialog).toBeVisible()
    await expect(page).toHaveURL(/\/account\/profile/)
    await dialog.getByLabel('Senha', { exact: true }).fill(PASSWORD)
    await dialog.getByRole('button', { name: 'Entrar', exact: true }).click()
    await expect(dialog).toBeHidden()
    await expect(page.getByLabel('Nome de exibição')).toHaveValue('Nova Sato')
  })

  test('Entrar abre o dialog por cima da página atual; Esc fecha e mantém a página', async ({ page }) => {
    await open(page, '/nfts/emerald-ape-042')
    await page.getByRole('button', { name: 'Entrar', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: 'Entrar na Kurio' })
    await expect(dialog).toBeVisible()
    await expect(page.locator('h1', { hasText: 'Emerald Ape #042' })).toBeAttached() // página continua por baixo
    await dialog.getByRole('button', { name: 'Ir para Criar conta' }).click()
    await expect(page.getByRole('dialog', { name: 'Criar conta na Kurio' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page).toHaveURL(/\/nfts\/emerald-ape-042\?scenario=fast$/)
  })

  test('logout limpa dados privados; outro usuário não vê os dados do anterior', async ({ page }) => {
    await login(page, USERS.nova)
    await open(page, '/account/favorites')
    await expect(page.locator('main article')).toHaveCount(2)
    await page.getByRole('button', { name: 'Sair' }).click()
    await expect(page).toHaveURL(/\/$|\/\?/)
    await expect(page.getByRole('button', { name: 'Entrar', exact: true })).toBeVisible()
    await login(page, USERS.theo, '/account/favorites')
    await expect(page.getByText('Nenhum favorito ainda')).toBeVisible()
  })
})
