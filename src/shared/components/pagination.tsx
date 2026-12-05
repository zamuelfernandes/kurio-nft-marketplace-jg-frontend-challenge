import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/shared/lib/cn'

type Props = { page: number; totalPages: number; onPage: (p: number) => void }

/** Paginação do Figma (quadrados 35px). Janela de até 5 páginas. */
export function Pagination({ page, totalPages, onPage }: Props) {
  if (totalPages <= 1) return null
  const start = Math.max(1, Math.min(page - 2, totalPages - 4))
  const pages = Array.from({ length: Math.min(5, totalPages) }, (_, i) => start + i)
  const box = 'flex size-[35px] items-center justify-center rounded-[4px] border border-border text-md hover:border-primary disabled:opacity-40'
  return (
    <nav aria-label="Paginação" className="flex items-center gap-2">
      <button type="button" className={box} onClick={() => onPage(page - 1)} disabled={page <= 1} aria-label="Página anterior"><ChevronLeft className="size-4" /></button>
      {pages.map((p) => (
        <button key={p} type="button" onClick={() => onPage(p)} aria-current={p === page ? 'page' : undefined} aria-label={`Página ${p}`}
          className={cn(box, p === page && 'border-primary bg-primary font-bold text-ink')}>{p}</button>
      ))}
      <button type="button" className={box} onClick={() => onPage(page + 1)} disabled={page >= totalPages} aria-label="Próxima página"><ChevronRight className="size-4" /></button>
    </nav>
  )
}
