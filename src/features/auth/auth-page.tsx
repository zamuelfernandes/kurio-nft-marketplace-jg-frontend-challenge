import { Link, useNavigate } from '@tanstack/react-router'
import { cn } from '@/shared/lib/cn'
import { LoginForm, RegisterForm } from './auth-forms'

/**
 * Login/Cadastro: no desktop, cartão no estilo do modal do Figma sobre fundo escurecido;
 * no mobile, página cheia. É rota (não modal puro) para permitir deep-link e retorno ao fluxo (?redirect=).
 */
export function AuthPage({ mode, redirect }: { mode: 'login' | 'register'; redirect?: string }) {
  const navigate = useNavigate()
  const done = () => void navigate({ to: redirect && redirect.startsWith('/') ? redirect : '/', replace: true })
  const tab = (active: boolean) => cn('text-xl font-bold', active ? 'text-accent' : 'text-foreground hover:text-accent')
  return (
    <section className="flex justify-center px-4 py-10 md:py-16">
      <div className="w-full max-w-[500px] border-primary md:border-b-[10px] md:bg-surface md:p-10">
        <p className="mb-10 text-center text-3xl font-bold tracking-[0.1em] md:hidden">KURIO</p>
        <div className="flex items-center justify-center gap-3">
          <Link to="/login" search={{ redirect }} className={tab(mode === 'login')} aria-current={mode === 'login' ? 'page' : undefined}>Entrar</Link>
          <span aria-hidden className="h-6 w-px bg-primary" />
          <Link to="/register" search={{ redirect }} className={tab(mode === 'register')} aria-current={mode === 'register' ? 'page' : undefined}>Criar conta</Link>
        </div>
        <h1 className="sr-only">{mode === 'login' ? 'Entrar na Kurio' : 'Criar conta na Kurio'}</h1>
        <p className="mt-6 mb-8 text-center text-sm text-secondary">
          {mode === 'login' ? 'Entre para gerenciar sua carteira, coleção e perfil de criador.' : 'Crie seu perfil de colecionador e conecte uma carteira quando quiser.'}
        </p>
        {mode === 'login' ? <LoginForm onSuccess={done} /> : <RegisterForm onSuccess={done} />}
      </div>
    </section>
  )
}
