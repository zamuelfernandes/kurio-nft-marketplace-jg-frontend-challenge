import type { ComponentProps } from 'react'
import { cn } from '@/shared/lib/cn'

export const inputClass =
  'h-10 w-full rounded-sm border border-border bg-transparent px-3 text-sm text-foreground placeholder:text-placeholder transition-colors hover:border-border-soft focus-visible:border-primary focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary aria-invalid:border-danger disabled:opacity-50'

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(inputClass, className)} {...props} />
}

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return <textarea className={cn(inputClass, 'h-auto min-h-28 py-2', className)} {...props} />
}

/** Select nativo estilizado: acessível por padrão e ótimo no mobile. */
export function NativeSelect({ className, children, ...props }: ComponentProps<'select'>) {
  return (
    <div className="relative">
      <select className={cn(inputClass, 'appearance-none pr-9', className)} {...props}>
        {children}
      </select>
      <svg aria-hidden viewBox="0 0 20 20" className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-secondary" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="m5 8 5 5 5-5" /></svg>
    </div>
  )
}
