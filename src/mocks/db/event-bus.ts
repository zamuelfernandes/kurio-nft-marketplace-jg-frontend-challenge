/** Publicação/assinatura mínima, usada para ligar o banco simulado ao servidor Socket.IO simulado. */
export class EventBus<T> {
  private listeners = new Set<(event: T) => void>()

  on(listener: (event: T) => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  emit(event: T) {
    for (const l of this.listeners) l(event)
  }
}
