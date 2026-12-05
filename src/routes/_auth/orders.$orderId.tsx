import { createFileRoute } from '@tanstack/react-router'
import { OrderPage } from '@/features/checkout/order-page'

export const Route = createFileRoute('/_auth/orders/$orderId')({ component: OrderRoute })

function OrderRoute() {
  return <OrderPage orderId={Route.useParams().orderId} />
}
