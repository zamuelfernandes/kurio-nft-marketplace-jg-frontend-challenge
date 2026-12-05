import { Link } from '@tanstack/react-router'
import { AlertTriangle, SearchX } from 'lucide-react'
import type { ReactNode } from 'react'
import { ApiError } from '@/shared/api/api-error'
import { Button } from '@/shared/ui/button'

export function ErrorState({ error, onRetry, title = 'Não foi possível carregar' }: { error: unknown; onRetry?: () => void; title?: string }) {
  const e = ApiError.from(error)
  return (
    <div role="alert" className="flex flex-col items-center gap-4 rounded-md border border-border bg-surface px-6 py-12 text-center">
      <AlertTriangle aria-hidden className="size-8 text-accent" />
      <div>
        <p className="text-lg font-bold">{title}</p>
        <p className="mt-1 text-sm text-secondary">{e.message}</p>
      </div>
      {onRetry && <Button onClick={onRetry}>Tentar novamente</Button>}
    </div>
  )
}

export function EmptyState({ title, description, action }: { title: string; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-md border border-dashed border-border px-6 py-12 text-center">
      <SearchX aria-hidden className="size-8 text-accent" />
      <div>
        <p className="text-lg font-bold">{title}</p>
        {description && <p className="mt-1 text-sm text-secondary">{description}</p>}
      </div>
      {action}
    </div>
  )
}

export function NotFound({ title = 'Página não encontrada', description = 'O endereço acessado não existe ou foi removido.' }: { title?: string; description?: string }) {
  return (
    <section className="container-page flex flex-col items-center gap-6 py-24 text-center">
      <p className="text-display font-bold text-primary">404</p>
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="max-w-md text-secondary">{description}</p>
      <Button asChild><Link to="/">Voltar ao início</Link></Button>
    </section>
  )
}
