import { createFileRoute } from '@tanstack/react-router'
import { OrdersPage } from '@/features/account/orders-page'

export const Route = createFileRoute('/_auth/account/orders')({ component: OrdersPage })
