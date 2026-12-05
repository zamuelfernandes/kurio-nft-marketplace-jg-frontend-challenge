import { Checkbox as C, RadioGroup as R } from 'radix-ui'
import { Check } from 'lucide-react'
import type { ComponentProps } from 'react'
import { cn } from '@/shared/lib/cn'

export function Checkbox({ className, ...props }: ComponentProps<typeof C.Root>) {
  return (
    <C.Root className={cn('flex size-4 shrink-0 items-center justify-center rounded-sm border border-primary data-[state=checked]:bg-primary data-[state=checked]:text-ink', className)} {...props}>
      <C.Indicator><Check className="size-3" strokeWidth={3} /></C.Indicator>
    </C.Root>
  )
}

export const RadioGroup = R.Root

/** Radio redondo do Figma: anel primary 1.2px, ponto central quando selecionado. */
export function RadioItem({ className, ...props }: ComponentProps<typeof R.Item>) {
  return (
    <R.Item className={cn('flex size-4 shrink-0 items-center justify-center rounded-full border-[1.5px] border-primary', className)} {...props}>
      <R.Indicator className="size-2 rounded-full bg-primary" />
    </R.Item>
  )
}
