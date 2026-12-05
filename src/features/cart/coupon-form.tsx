import { X } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { ApiError } from '@/shared/api/api-error'
import type { Quote } from '@/shared/contracts'
import { Button } from '@/shared/ui/button'
import { useApplyCoupon, useRemoveCoupon } from './api'

/** Cupom (K5): validado pelo servidor; erro fica junto ao campo; cupom aplicado vira "chip" removível. */
export function CouponForm({ coupon }: { coupon: Quote['coupon'] }) {
  const apply = useApplyCoupon()
  const remove = useRemoveCoupon()
  const [code, setCode] = useState('')
  const id = useId()
  const error = apply.error ? ApiError.from(apply.error).message : null

  if (coupon) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-sm border border-success/60 px-3 py-2 text-sm">
        <span><strong className="text-success">{coupon.code}</strong> — {coupon.label}</span>
        <button type="button" onClick={() => remove.mutate()} disabled={remove.isPending} aria-label={`Remover cupom ${coupon.code}`} className="text-accent hover:text-primary-light"><X className="size-4" /></button>
      </div>
    )
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (code.trim()) apply.mutate(code.trim().toUpperCase(), { onSuccess: () => setCode('') })
  }
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-bold">Código promocional</label>
      <div className="flex">
        <input id={id} value={code} onChange={(e) => { setCode(e.target.value); apply.reset() }} placeholder="Digite o código promocional..." autoComplete="off"
          aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined}
          className="h-10 min-w-0 flex-1 rounded-l-sm border border-r-0 border-border-soft bg-transparent px-2 text-xs placeholder:text-placeholder focus-visible:border-primary focus-visible:outline-none aria-invalid:border-danger" />
        <Button type="submit" className="h-10 rounded-l-none px-5" loading={apply.isPending}>Aplicar</Button>
      </div>
      {error && <p id={`${id}-error`} role="alert" className="text-xs text-danger">{error}</p>}
    </form>
  )
}
