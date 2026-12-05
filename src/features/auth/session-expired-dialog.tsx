import { lazy, Suspense, useEffect, useState } from 'react'
import { sessionStore } from '@/shared/api/session-store'
import { Dialog, DialogContent } from '@/shared/ui/dialog'
import { Skeleton } from '@/shared/ui/skeleton'

// o formulário (react-hook-form + zod resolver) só é baixado se a sessão expirar de fato
const LoginForm = lazy(() => import('./auth-forms').then((m) => ({ default: m.LoginForm })))

/**
 * Sessão expirou durante a navegação ou o checkout (S4): abre o login POR CIMA da tela atual.
 * Nada é desmontado — formulário do checkout, filtros e carrinho continuam onde estavam; ao entrar, a tela segue.
 */
export function SessionExpiredDialog() {
  const [email, setEmail] = useState<string | null>(null)
  useEffect(() => {
    let last = sessionStore.current?.user.email ?? null
    return sessionStore.subscribe((session, reason) => {
      if (reason === 'expired') setEmail(last ?? '')
      last = session?.user.email ?? null
    })
  }, [])
  return (
    <Dialog open={email !== null} onOpenChange={(open) => !open && setEmail(null)}>
      <DialogContent title="Sua sessão expirou" description="Entre novamente para continuar de onde parou. Seus dados preenchidos foram mantidos.">
        <div className="mt-6"><Suspense fallback={<Skeleton className="h-64" />}><LoginForm defaultEmail={email ?? ''} onSuccess={() => setEmail(null)} /></Suspense></div>
      </DialogContent>
    </Dialog>
  )
}
