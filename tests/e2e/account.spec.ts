import { test } from '@playwright/test'
import { expect, login, open, PASSWORD, USERS } from './support'

test.describe('E2E-8 perfil, avatar, senha e carteiras', () => {
  test('editar perfil atualiza o cabeçalho e persiste', async ({ page }) => {
    await login(page)
    await open(page, '/account/profile')
    await page.getByLabel('Nome de exibição').fill('Nova S.')
    await page.getByRole('button', { name: 'Salvar perfil' }).click()
    await expect(page.getByRole('button', { name: 'Conta de Nova S.' })).toBeVisible()
    await page.reload()
    await expect(page.getByLabel('Nome de exibição')).toHaveValue('Nova S.')
  })

  test('avatar: enviar e remover', async ({ page }) => {
    await login(page)
    await open(page, '/account/profile')
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')
    await page.locator('input[type=file]').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: png })
    await expect(page.getByRole('img', { name: 'Seu avatar' })).toBeVisible()
    await page.getByRole('button', { name: 'Remover' }).click()
    await expect(page.getByText('Sem avatar')).toBeAttached()
  })

  test('alterar senha: senha atual errada falha; correta permite novo login', async ({ page }) => {
    await login(page)
    await open(page, '/account/profile')
    await page.getByLabel('Senha atual').fill('errada000')
    await page.getByLabel('Nova senha', { exact: true }).fill('NovaSenha123')
    await page.getByLabel('Confirmar nova senha').fill('NovaSenha123')
    await page.getByRole('button', { name: 'Alterar senha' }).click()
    await expect(page.getByLabel('Senha atual')).toHaveAttribute('aria-invalid', 'true')
    await page.getByLabel('Senha atual').fill(PASSWORD)
    await page.getByRole('button', { name: 'Alterar senha' }).click()
    await expect(page.getByText('Senha alterada.')).toBeVisible()
    const status = await page.evaluate(async (email) => (await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: 'NovaSenha123' }) })).status, USERS.nova)
    expect(status).toBe(200)
  })

  test('carteira: validação de endereço e cadastro da principal', async ({ page }) => {
    await login(page, USERS.lia)
    await open(page, '/account/wallets')
    const form = page.locator('form').first()
    await form.getByLabel('Nome de exibição').fill('Lia')
    await form.getByLabel('Apelido da carteira').fill('Minha')
    await form.getByLabel('Nome do perfil').fill('lia')
    await form.getByLabel('Endereço da carteira').fill('0x123')
    await form.getByLabel('Código de indicação').fill('KURIO-LIA')
    await page.getByRole('button', { name: 'Salvar carteira' }).click()
    await expect(page.getByText('Endereço deve ter 0x + 40 caracteres hexadecimais.')).toBeVisible()
    await form.getByLabel('Endereço da carteira').fill('0x' + 'ab'.repeat(20))
    await page.getByRole('button', { name: 'Salvar carteira' }).click()
    await expect(page.getByText('Carteira salva.')).toBeVisible()
    await page.reload()
    await expect(page.locator('form').first().getByLabel('Apelido da carteira')).toHaveValue('Minha')
  })
})
