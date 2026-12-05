import { Slider as S } from 'radix-ui'
import type { ComponentProps } from 'react'
import { cn } from '@/shared/lib/cn'

/** Slider de faixa (2 pontos) do filtro de preço. Teclado: setas/PageUp/Home/End (Radix). */
export function RangeSlider({ className, thumbLabels, ...props }: ComponentProps<typeof S.Root> & { thumbLabels: [string, string] }) {
  return (
    <S.Root className={cn('relative flex h-5 w-full touch-none items-center select-none', className)} {...props}>
      <S.Track className="relative h-[3px] grow rounded-full bg-border-soft">
        <S.Range className="absolute h-full rounded-full bg-primary" />
      </S.Track>
      {thumbLabels.map((label) => (
        <S.Thumb key={label} aria-label={label} className="block size-4 rounded-full border-2 border-primary bg-ink focus-visible:outline-2 focus-visible:outline-accent" />
      ))}
    </S.Root>
  )
}
