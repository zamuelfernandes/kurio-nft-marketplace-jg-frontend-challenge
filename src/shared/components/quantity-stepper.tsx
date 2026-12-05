import { Minus, Plus } from 'lucide-react'
import { cn } from '@/shared/lib/cn'

type Props = { value: number; min?: number; max: number; onChange: (v: number) => void; label: string; disabled?: boolean; size?: 'sm' | 'lg' }

/** Stepper −/+ do Figma (pílulas primary). Limitado pela disponibilidade; leitores de tela ouvem o valor (aria-live). */
export function QuantityStepper({ value, min = 1, max, onChange, label, disabled, size = 'sm' }: Props) {
  const btn = cn('flex items-center justify-center rounded-full bg-primary text-ink shadow-md disabled:opacity-40', size === 'lg' ? 'h-12 w-8' : 'h-7 w-5')
  return (
    <div role="group" aria-label={label} className="flex items-center gap-3">
      <button type="button" className={btn} onClick={() => onChange(value - 1)} disabled={disabled || value <= min} aria-label={`Diminuir ${label.toLowerCase()}`}>
        <Minus className="size-4" strokeWidth={3} />
      </button>
      <output aria-live="polite" className="min-w-4 text-center text-md">{value}</output>
      <button type="button" className={btn} onClick={() => onChange(value + 1)} disabled={disabled || value >= max} aria-label={`Aumentar ${label.toLowerCase()}`}>
        <Plus className="size-4" strokeWidth={3} />
      </button>
    </div>
  )
}
