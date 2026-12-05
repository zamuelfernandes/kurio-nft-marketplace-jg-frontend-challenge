import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { useSession } from '@/features/auth/session'
import { checkoutApi } from '@/features/checkout/api'
import { qk } from '@/shared/api/query-keys'
import { EmptyState, ErrorState } from '@/shared/components/states'
import type { OrderStatus } from '@/shared/contracts'
import { cn } from '@/shared/lib/cn'
import { formatDateTime, formatEth } from '@/shared/lib/format'
import { Button } from '@/shared/ui/button'
import { Skeleton } from '@/shared/ui/skeleton'

const STATUS: Record<OrderStatus, { label: string; className: string }> = {
  pending: { label: 'Processando', className: 'border-primary text-accent' },
  confirmed: { label: 'Confirmado', className: 'border-success text-success' },
  rejected: { label: 'Recusado', className: 'border-danger text-danger' },
}

/** "Atividade": histórico de pedidos do usuário. */
export function OrdersPage() {
  const session = useSession()
  const orders = useQuery({ queryKey: qk.private.orders(session?.user.id ?? '-'), queryFn: ({ signal }) => checkoutApi.orders(signal), enabled: !!session })
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-lg font-bold">Atividade</h1>
      {orders.isError && !orders.data ? <ErrorState error={orders.error} onRetry={() => void orders.refetch()} />
        : orders.data?.length === 0 ? <EmptyState title="Nenhuma compra ainda" action={<Button asChild><Link to="/marketplace">Explorar o mercado</Link></Button>} />
        : (
          <ul className="flex flex-col gap-3">
            {orders.data ? orders.data.map((o) => (
              <li key={o.id}>
                <Link to="/orders/$orderId" params={{ orderId: o.id }} className="flex flex-wrap items-center gap-4 bg-surface p-4 hover:bg-surface-raised">
                  <div className="flex -space-x-3">{o.lines.slice(0, 3).map((l) => <img key={l.nftId + l.editionId} src={l.image.thumb} alt="" width={160} height={160} className="size-10 rounded-sm border-2 border-surface object-cover" />)}</div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold">{o.lines.map((l) => l.name).join(', ')}</p>
                    <p className="text-sm text-secondary">{formatDateTime(o.createdAt)} · {o.id}</p>
                  </div>
                  <span className={cn('rounded-full border px-3 py-0.5 text-xs', STATUS[o.status].className)}>{STATUS[o.status].label}</span>
                  <span className="font-bold text-accent">{formatEth(o.totalEth)}</span>
                </Link>
              </li>
            )) : Array.from({ length: 3 }, (_, i) => <li key={i}><Skeleton className="h-[72px]" /></li>)}
          </ul>
        )}
    </div>
  )
}
