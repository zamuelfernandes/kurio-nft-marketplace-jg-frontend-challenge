import type { ComponentProps } from 'react'
import { cn } from '@/shared/lib/cn'

/** Bloco de carregamento com shimmer (respeita prefers-reduced-motion). Sempre com dimensões do conteúdo real (CLS). */
export function Skeleton({ className, ...props }: ComponentProps<'div'>) {
  return <div aria-hidden className={cn('skeleton', className)} {...props} />
}
