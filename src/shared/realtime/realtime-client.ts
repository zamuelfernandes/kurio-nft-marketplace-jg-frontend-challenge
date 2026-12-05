import type { Socket } from 'socket.io-client'
import { NftUpdatedEvent, OrderUpdatedEvent, type RealtimeEvent } from '@/shared/contracts'

export type RealtimeStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting'
type EventMap = { 'nft.updated': NftUpdatedEvent; 'order.updated': OrderUpdatedEvent }
type Listener<T> = (event: T) => void

/**
 * Encapsula o socket.io-client (≈ um Service no Flutter):
 * - uma conexão por SESSÃO: trocar de usuário fecha a anterior e limpa o histórico (RT5);
 * - descarta duplicatas (eventId já visto) e eventos antigos (versão ≤ última vista por recurso) (RT3);
 * - avisa reconexões para a camada de dados reconciliar com o REST (RT4).
 */
export class RealtimeClient {
  private socket: Socket | null = null
  private readonly url: string
  private seenIds = new Set<string>()
  private versions = new Map<string, number>()
  private listeners = { 'nft.updated': new Set<Listener<NftUpdatedEvent>>(), 'order.updated': new Set<Listener<OrderUpdatedEvent>>() }
  private reconnectListeners = new Set<() => void>()
  private statusListeners = new Set<(s: RealtimeStatus) => void>()
  private _status: RealtimeStatus = 'idle'
  private hasConnected = false
  private generation = 0

  constructor(url: string) {
    this.url = url
  }

  get status() {
    return this._status
  }

  /** (Re)conecta para a sessão informada. token null = visitante (só eventos públicos). */
  connect(token: string | null) {
    this.disconnect()
    this.setStatus('connecting')
    const generation = this.generation
    // carregado sob demanda: tira ~40 KB gz do caminho crítico da 1ª renderização
    void import('socket.io-client').then(({ io }) => {
      if (generation !== this.generation) return // outro connect/disconnect aconteceu enquanto baixava
      this.open(io, token)
    })
  }

  private open(io: typeof import('socket.io-client').io, token: string | null) {
    const socket = io(this.url, { transports: ['websocket'], query: token ? { token } : {}, reconnectionDelay: 500, reconnectionDelayMax: 4000 })
    socket.on('connect', () => {
      this.setStatus('connected')
      if (this.hasConnected) for (const l of this.reconnectListeners) l()
      this.hasConnected = true
    })
    socket.on('disconnect', () => this.setStatus('reconnecting'))
    socket.on('nft.updated', (raw: unknown) => this.dispatch('nft.updated', NftUpdatedEvent.safeParse(raw)))
    socket.on('order.updated', (raw: unknown) => this.dispatch('order.updated', OrderUpdatedEvent.safeParse(raw)))
    this.socket = socket
  }

  disconnect() {
    this.generation++
    this.socket?.removeAllListeners()
    this.socket?.disconnect()
    this.socket = null
    this.seenIds.clear()
    this.versions.clear()
    this.hasConnected = false
    this.setStatus('idle')
  }

  on<K extends keyof EventMap>(type: K, listener: Listener<EventMap[K]>): () => void {
    const set = this.listeners[type] as Set<Listener<EventMap[K]>>
    set.add(listener)
    return () => set.delete(listener)
  }

  onReconnect(listener: () => void): () => void {
    this.reconnectListeners.add(listener)
    return () => this.reconnectListeners.delete(listener)
  }

  onStatus(listener: (s: RealtimeStatus) => void): () => void {
    this.statusListeners.add(listener)
    return () => this.statusListeners.delete(listener)
  }

  private dispatch<K extends keyof EventMap>(type: K, parsed: { success: boolean; data?: RealtimeEvent }) {
    if (!parsed.success || !parsed.data) return
    const event = parsed.data as EventMap[K]
    const key = `${event.type}:${event.resourceId}`
    if (this.seenIds.has(event.eventId)) return // duplicata
    if ((this.versions.get(key) ?? 0) >= event.version) return // evento antigo
    this.seenIds.add(event.eventId)
    this.versions.set(key, event.version)
    for (const l of this.listeners[type] as Set<Listener<EventMap[K]>>) l(event)
  }

  private setStatus(s: RealtimeStatus) {
    this._status = s
    for (const l of this.statusListeners) l(s)
  }
}

export const realtime = new RealtimeClient(import.meta.env.VITE_SOCKET_URL)
