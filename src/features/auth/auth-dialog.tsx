import { useNavigate, useSearch } from '@tanstack/react-router'
import { cn } from '@/shared/lib/cn'
import { Dialog, DialogContent } from '@/shared/ui/dialog'
import { LoginForm, RegisterForm } from './auth-forms'
import type { AuthMode } from './auth-search'

const COPY: Record<AuthMode, { title: string; description: string }> = {
  login: { title: 'Entrar na Kurio', description: 'Entre para gerenciar sua carteira, coleção e perfil de criador.' },
  register: { title: 'Criar conta na Kurio', description: 'Crie seu perfil de colecionador e conecte uma carteira quando quiser.' },
}

/** Dialog de login/cadastro (montado uma vez no layout raiz; aberto por ?auth=… — ver auth-search.ts). */
export function AuthDialog() {
  const search = useSearch({ strict: false }) as { auth?: AuthMode; redirect?: string }
  const navigate = useNavigate()
  const mode = search.auth
  const setSearch = (patch: Record<string, unknown>) =>
    navigate({ to: '.', search: ((prev: Record<string, unknown>) => ({ ...prev, ...patch })) as never, replace: true })
  const close = () => void setSearch({ auth: undefined, redirect: undefined })
  const done = () => {
    const target = search.redirect
    if (target?.startsWith('/')) void navigate({ href: target, replace: true })
    else close()
  }
  const tab = (m: AuthMode) => cn('text-xl font-bold', m === mode ? 'text-accent' : 'text-foreground hover:text-accent')

  return (
    <>
    {/* aberto só pela URL: a sessão nova não fecha o dialog antes do onSuccess (que faz o redirect) */}
    <Dialog open={!!mode} onOpenChange={(open) => !open && close()}>
      {mode && (
        <DialogContent title={COPY[mode].title} hideTitle>
          <div className="flex items-center justify-center gap-3" role="group" aria-label="Escolher entre entrar e criar conta">
            <button type="button" className={tab('login')} aria-label="Ir para Entrar" aria-pressed={mode === 'login'} onClick={() => void setSearch({ auth: 'login' })}>Entrar</button>
            <span aria-hidden className="h-6 w-px bg-primary" />
            <button type="button" className={tab('register')} aria-label="Ir para Criar conta" aria-pressed={mode === 'register'} onClick={() => void setSearch({ auth: 'register' })}>Criar conta</button>
          </div>
          <p className="mt-6 mb-8 text-center text-sm text-secondary">{COPY[mode].description}</p>
          {mode === 'login' ? <LoginForm onSuccess={done} /> : <RegisterForm onSuccess={done} />}
        </DialogContent>
      )}
    </Dialog>
    </>
  )
}
