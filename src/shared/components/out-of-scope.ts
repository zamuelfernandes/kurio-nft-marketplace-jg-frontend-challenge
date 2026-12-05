import { toast } from 'sonner'

/** Ações fora do escopo do desafio: comportamento coerente, sem simular sucesso (T-OUT). */
export const outOfScope = (feature: string) => () =>
  toast.info(`${feature} não está disponível nesta demonstração.`, { id: `oos-${feature}` })
