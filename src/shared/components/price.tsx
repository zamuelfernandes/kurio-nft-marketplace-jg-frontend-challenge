import { cn } from '@/shared/lib/cn'
import { formatEth } from '@/shared/lib/format'

export function Price({ amount, compareAt, className }: { amount: string; compareAt?: string | null; className?: string }) {
  return (
    <p className={cn('font-bold text-accent', className)}>
      <span>{formatEth(amount)}</span>
      {compareAt && (
        <>
          {' '}
          <s className="font-normal text-placeholder"><span className="sr-only">Preço anterior: </span>{formatEth(compareAt)}</s>
        </>
      )}
    </p>
  )
}
