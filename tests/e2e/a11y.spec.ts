import { test } from '@playwright/test'
import { expect, open, PASSWORD, USERS } from './support'

test.describe('E2E-11 teclado, foco e formulários', () => {
  test('primeiro Tab foca o "Pular para o conteúdo"', async ({ page }) => {
    await open(page, '/')
    await page.keyboard.press('Tab')
    await expect(page.getByRole('link', { name: 'Pular para o conteúdo' })).toBeFocused()
  })

  test('login só com teclado', async ({ page }) => {
    await open(page, '/login')
    await page.getByLabel('E-mail', { exact: true }).focus()
    await page.keyboard.type(USERS.nova)
    await page.keyboard.press('Tab')
    await page.keyboard.type(PASSWORD)
    await page.keyboard.press('Enter')
    await expect(page.getByRole('button', { name: 'Conta de Nova Sato' })).toBeVisible()
  })

  test('erros de formulário ficam associados aos campos', async ({ page }) => {
    await open(page, '/login')
    await page.getByRole('button', { name: 'Entrar', exact: true }).click()
    const email = page.getByLabel('E-mail', { exact: true })
    await expect(email).toHaveAttribute('aria-invalid', 'true')
    await expect(email).toHaveAccessibleDescription('Informe um e-mail válido.')
  })

  test('modal prende o foco, Esc fecha e o foco volta ao gatilho', async ({ page }) => {
    await open(page, '/')
    const trigger = page.getByRole('button', { name: 'Buscar', exact: true })
    await trigger.focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('dialog', { name: 'Buscar NFTs' })).toBeVisible()
    await expect(page.getByRole('searchbox', { name: 'Buscar NFTs' }).last()).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(trigger).toBeFocused()
  })
})
