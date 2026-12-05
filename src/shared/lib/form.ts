import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'
import { ApiError } from '@/shared/api/api-error'

/** Injeta os erros de campo devolvidos pela API (422/409) no formulário; devolve a mensagem geral, se houver. */
export function applyApiErrors<T extends FieldValues>(error: unknown, setError: UseFormSetError<T>, fields: readonly Path<T>[]): string | null {
  const e = ApiError.from(error)
  let mapped = false
  for (const [name, message] of Object.entries(e.fieldErrors)) {
    if ((fields as readonly string[]).includes(name)) {
      setError(name as Path<T>, { type: 'server', message })
      mapped = true
    }
  }
  return mapped ? null : e.message
}
