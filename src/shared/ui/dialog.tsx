import { Dialog as D } from 'radix-ui'
import { X } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'

export const Dialog = D.Root
export const DialogTrigger = D.Trigger
export const DialogClose = D.Close

type ContentProps = ComponentProps<typeof D.Content> & { title: ReactNode; description?: ReactNode; hideTitle?: boolean }

/** Modal com foco preso, Esc fecha e retorno de foco ao gatilho (A2). Barra inferior primary do Figma. */
export function DialogContent({ className, children, title, description, hideTitle, ...props }: ContentProps) {
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-50 bg-ink/80 backdrop-blur-[2px]" />
      <D.Content
        className={cn('fixed top-1/2 left-1/2 z-50 max-h-[92dvh] w-[calc(100%-2rem)] max-w-[500px] -translate-x-1/2 -translate-y-1/2 overflow-y-auto border-b-[10px] border-primary bg-surface p-6 shadow-2xl focus:outline-none sm:p-10', className)}
        {...props}
      >
        <D.Title className={cn('text-center text-xl font-bold', hideTitle && 'sr-only')}>{title}</D.Title>
        {description ? <D.Description className="mt-3 text-center text-sm text-secondary">{description}</D.Description> : <D.Description className="sr-only">{title}</D.Description>}
        {children}
        <D.Close className="absolute top-4 right-4 rounded-sm p-1 text-accent hover:text-primary-light" aria-label="Fechar">
          <X className="size-5" />
        </D.Close>
      </D.Content>
    </D.Portal>
  )
}

/** Painel lateral (drawer) — filtros no mobile. */
export function SheetContent({ className, children, title, ...props }: ComponentProps<typeof D.Content> & { title: string }) {
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-50 bg-ink/80" />
      <D.Content className={cn('fixed inset-y-0 right-0 z-50 flex w-[88%] max-w-sm flex-col overflow-y-auto bg-surface p-5 shadow-2xl focus:outline-none', className)} {...props}>
        <div className="mb-4 flex items-center justify-between">
          <D.Title className="text-lg font-bold">{title}</D.Title>
          <D.Close className="rounded-sm p-1 text-accent" aria-label="Fechar"><X className="size-5" /></D.Close>
        </div>
        <D.Description className="sr-only">{title}</D.Description>
        {children}
      </D.Content>
    </D.Portal>
  )
}
