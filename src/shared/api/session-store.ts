import type { Session } from '@/shared/contracts'

const KEY = 'kurio.session'
type Listener = (session: Session | null, reason: 'login' | 'logout' | 'expired' | 'update') => void

/**
 * Guarda a sessão (token + usuário) e avisa interessados quando ela muda.
 * localStorage: sobrevive a refresh (S3). Trade-off documentado: em produção real usaríamos cookie httpOnly.
 * O carrinho de visitante tem seu próprio id (guestCartId) para o merge após login (K2).
 */
class SessionStore {
  private session: Session | null = read()
  private listeners = new Set<Listener>()

  get current(): Session | null {
    return this.session
  }

  get token(): string | null {
    return this.session?.token ?? null
  }

  set(session: Session, reason: 'login' | 'update' = 'login') {
    this.session = session
    localStorage.setItem(KEY, JSON.stringify(session))
    this.emit(reason)
  }

  clear(reason: 'logout' | 'expired') {
    if (!this.session) return
    this.session = null
    localStorage.removeItem(KEY)
    this.emit(reason)
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  /** Id estável do carrinho do visitante (antes do login). */
  get guestCartId(): string {
    let id = localStorage.getItem('kurio.guestCartId')
    if (!id) {
      id = `guest_${crypto.randomUUID()}`
      localStorage.setItem('kurio.guestCartId', id)
    }
    return id
  }

  resetGuestCart() {
    localStorage.removeItem('kurio.guestCartId')
  }

  private emit(reason: Parameters<Listener>[1]) {
    for (const l of this.listeners) l(this.session, reason)
  }
}

function read(): Session | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as Session) : null
  } catch {
    return null
  }
}

export const sessionStore = new SessionStore()
