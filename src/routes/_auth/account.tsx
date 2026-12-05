import { createFileRoute } from '@tanstack/react-router'
import { AccountLayout } from '@/features/account/account-layout'

export const Route = createFileRoute('/_auth/account')({ component: AccountLayout })
