import { Link } from '@tanstack/react-router'
import { cn } from '@/shared/lib/cn'

/** Marca KURIO: monograma K à esquerda do wordmark em Roboto Mono Bold. */
export function Logo({ className }: { className?: string }) {
  return (
    <Link
      to="/"
      className={cn('inline-flex w-fit items-center gap-2 text-sm font-bold tracking-[0.1em] text-foreground', className)}
      aria-label="Kurio — página inicial"
    >
      <img src="/favicon.svg" alt="" aria-hidden="true" width={24} height={24} className="size-6 shrink-0" />
      <span>KURIO</span>
    </Link>
  )
}
