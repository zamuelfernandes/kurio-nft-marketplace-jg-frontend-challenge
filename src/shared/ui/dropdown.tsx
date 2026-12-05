import { DropdownMenu as M } from 'radix-ui'
import type { ComponentProps } from 'react'
import { cn } from '@/shared/lib/cn'

export const DropdownMenu = M.Root
export const DropdownMenuTrigger = M.Trigger

export function DropdownMenuContent({ className, ...props }: ComponentProps<typeof M.Content>) {
  return (
    <M.Portal>
      <M.Content sideOffset={8} align="end" className={cn('z-50 min-w-48 rounded-md border border-border bg-surface p-1 shadow-xl', className)} {...props} />
    </M.Portal>
  )
}

export function DropdownMenuItem({ className, ...props }: ComponentProps<typeof M.Item>) {
  return <M.Item className={cn('flex cursor-pointer items-center gap-2 rounded-sm px-3 py-2 text-sm outline-none data-[highlighted]:bg-surface-raised data-[highlighted]:text-accent', className)} {...props} />
}

export const DropdownMenuSeparator = () => <M.Separator className="my-1 h-px bg-border" />
