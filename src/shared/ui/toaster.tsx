import { Toaster as Sonner } from 'sonner'

/** Toasts (aria-live) para feedback de mutations e eventos em tempo real (A6). */
export function Toaster() {
  return (
    <Sonner
      position="bottom-right"
      theme="dark"
      toastOptions={{
        classNames: {
          toast: '!bg-surface !border !border-border !text-foreground !font-mono !rounded-md',
          description: '!text-secondary',
          actionButton: '!bg-primary !text-ink',
          error: '!border-danger',
          success: '!border-success',
        },
      }}
    />
  )
}
