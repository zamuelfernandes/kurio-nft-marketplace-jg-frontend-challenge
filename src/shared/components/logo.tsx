import { Link } from '@tanstack/react-router'
import { cn } from '@/shared/lib/cn'

/** Wordmark KURIO — no Figma é texto em Roboto Mono Bold com tracking. */
export function Logo({ className }: { className?: string }) {
  return (
    <Link to="/" className={cn('text-sm font-bold tracking-[0.1em] text-foreground', className)} aria-label="Kurio — página inicial">
      KURIO
    </Link>
  )
}
