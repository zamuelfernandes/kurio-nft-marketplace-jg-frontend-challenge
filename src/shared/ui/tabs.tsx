import { Tabs as T } from 'radix-ui'
import type { ComponentProps } from 'react'
import { cn } from '@/shared/lib/cn'

export const Tabs = T.Root
export const TabsContent = T.Content

export function TabsList({ className, ...props }: ComponentProps<typeof T.List>) {
  return <T.List className={cn('flex gap-5 overflow-x-auto', className)} {...props} />
}

export function TabsTrigger({ className, ...props }: ComponentProps<typeof T.Trigger>) {
  return (
    <T.Trigger
      className={cn('shrink-0 border-b-2 border-transparent pb-1 text-base font-medium whitespace-nowrap text-foreground transition-colors hover:text-accent data-[state=active]:border-primary data-[state=active]:text-accent', className)}
      {...props}
    />
  )
}
