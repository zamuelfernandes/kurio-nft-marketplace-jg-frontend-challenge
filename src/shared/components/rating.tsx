import { Star } from 'lucide-react'

export function Rating({ value, count }: { value: number; count: number }) {
  const full = Math.round(value)
  return (
    <div role="img" className="flex items-center gap-1.5" aria-label={`Avaliação ${value.toLocaleString()} de 5, ${count} avaliações de colecionadores`}>
      <span aria-hidden className="flex gap-0.5 text-accent">
        {Array.from({ length: 5 }, (_, i) => <Star key={i} className="size-4" fill={i < full ? 'currentColor' : 'none'} />)}
      </span>
      <span aria-hidden className="text-sm">{count} avaliações de colecionadores</span>
    </div>
  )
}
