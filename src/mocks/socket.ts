/**
 * Servidor Socket.IO simulado (M7): MSW intercepta o WebSocket e @mswjs/socket.io-binding fala o protocolo Socket.IO,
 * então a app usa o socket.io-client REAL. Os eventos nascem no MockDatabase (mesma mudança reflete em REST e evento — M9).
 *
 * Limitações documentadas: só transporte websocket (sem long-polling); sem rooms/namespaces no binding —
 * o roteamento por usuário é feito aqui, filtrando conexões pelo token enviado na query do handshake.
 */
import { toSocketIo } from '@mswjs/socket.io-binding'
import { ws } from 'msw'
import type { RealtimeEvent } from '@/shared/contracts'
import type { MockDatabase } from './db/mock-database'

type Conn = { token: string | null; io: ReturnType<typeof toSocketIo>; close: () => void }

export function createRealtimeServer(db: MockDatabase, url: string) {
  const link = ws.link(`${url}/*`)
  const connections = new Set<Conn>()
  const history: RealtimeEvent[] = []

  const deliver = (event: RealtimeEvent) => {
    const owner = event.type === 'order.updated' ? db.orderOwner(event.resourceId) : null
    for (const c of connections) {
      if (owner) {
        // evento privado: só para conexões cuja sessão ATUAL pertence ao dono (RT5)
        const user = db.resolveSession(c.token)
        if (!user || user === 'expired' || user.id !== owner) continue
      }
      c.io.client.emit(event.type, event)
    }
  }

  db.events.on((event) => {
    history.push(event)
    if (history.length > 50) history.shift()
    deliver(event)
  })

  const handler = link.addEventListener('connection', (connection) => {
    const token = new URL(connection.client.url).searchParams.get('token')
    const conn: Conn = { token, io: toSocketIo(connection), close: () => connection.client.close() }
    connections.add(conn)
    connection.client.addEventListener('close', () => connections.delete(conn))
  })

  return {
    handler,
    /** Derruba todas as conexões (o socket.io-client reconecta sozinho) — testa RT4/RT7. */
    dropAll: () => { for (const c of [...connections]) c.close() },
    /** Reenvia o último evento (duplicata) — testa RT3. */
    replayLast: () => { const last = history.at(-1); if (last) deliver(last) },
    /** Envia uma versão ANTIGA do último nft.updated de um NFT — testa RT3. */
    emitStale: (nftId: string) => {
      const last = [...history].reverse().find((e) => e.type === 'nft.updated' && e.resourceId === nftId)
      if (last) deliver({ ...last, eventId: `${last.eventId}-stale`, version: last.version - 1 })
    },
    get connectionCount() { return connections.size },
  }
}
