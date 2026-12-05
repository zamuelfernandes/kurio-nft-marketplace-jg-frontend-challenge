import { zodResolver } from '@hookform/resolvers/zod'
import { Eye, EyeOff } from 'lucide-react'
import { useState, type ComponentProps } from 'react'
import { useForm } from 'react-hook-form'
import { LoginInput, RegisterInput } from '@/shared/contracts'
import { applyApiErrors } from '@/shared/lib/form'
import { Button } from '@/shared/ui/button'
import { Field } from '@/shared/ui/field'
import { Input } from '@/shared/ui/input'
import { outOfScope } from '@/shared/components/out-of-scope'
import facebookLogo from '@/assets/brands/facebook.svg'
import googleLogo from '@/assets/brands/google.svg'
import { useLogin, useRegister } from './api'

export function PasswordInput(props: ComponentProps<'input'>) {
  const [visible, setVisible] = useState(false)
  return (
    <div className="relative">
      <Input type={visible ? 'text' : 'password'} className="pr-11" {...props} />
      <button type="button" onClick={() => setVisible((v) => !v)} aria-label={visible ? 'Ocultar senha' : 'Mostrar senha'} className="absolute top-1/2 right-3 -translate-y-1/2 text-secondary hover:text-accent">
        {visible ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
      </button>
    </div>
  )
}

function FormError({ message }: { message: string | null }) {
  return message ? <p role="alert" className="rounded-sm border border-danger px-3 py-2 text-sm text-danger">{message}</p> : null
}

// logos oficiais exportados do Figma; texto em tom de destaque e peso normal, como no design
const social = 'gap-3 font-normal text-accent'

function SocialButtons() {
  return (
    <div className="flex flex-col gap-3">
      <p className="relative text-center text-sm before:absolute before:top-1/2 before:left-0 before:h-px before:w-full before:bg-border"><span className="relative bg-surface px-3">Ou continue com</span></p>
      <Button type="button" variant="subtle" className={social} onClick={outOfScope('O login com Google')}><img src={googleLogo} alt="" width={20} height={20} /> Continuar com Google</Button>
      <Button type="button" variant="subtle" className={social} onClick={outOfScope('O login com Facebook')}><img src={facebookLogo} alt="" width={20} height={20} /> Continuar com Facebook</Button>
    </div>
  )
}

export function LoginForm({ onSuccess, defaultEmail }: { onSuccess: () => void; defaultEmail?: string }) {
  const login = useLogin()
  const [formError, setFormError] = useState<string | null>(null)
  const form = useForm<LoginInput>({ resolver: zodResolver(LoginInput), defaultValues: { email: defaultEmail ?? '', password: '' } })
  const submit = form.handleSubmit((values) => {
    setFormError(null)
    login.mutate(values, { onSuccess, onError: (e) => setFormError(applyApiErrors(e, form.setError, ['email', 'password'])) })
  })
  const { errors } = form.formState
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <FormError message={formError} />
      <Field label="E-mail" error={errors.email?.message}><Input type="email" autoComplete="email" placeholder="contato@email.com" {...form.register('email')} /></Field>
      <Field label="Senha" error={errors.password?.message}><PasswordInput autoComplete="current-password" {...form.register('password')} /></Field>
      <button type="button" className="self-end text-sm text-accent hover:underline" onClick={outOfScope('A recuperação de senha')}>Esqueceu a senha?</button>
      <Button type="submit" size="lg" loading={login.isPending}>Entrar</Button>
      <SocialButtons />
    </form>
  )
}

export function RegisterForm({ onSuccess }: { onSuccess: () => void }) {
  const register = useRegister()
  const [formError, setFormError] = useState<string | null>(null)
  const form = useForm<RegisterInput>({ resolver: zodResolver(RegisterInput), defaultValues: { username: '', email: '', password: '', confirmPassword: '' } })
  const submit = form.handleSubmit((values) => {
    setFormError(null)
    register.mutate(values, { onSuccess, onError: (e) => setFormError(applyApiErrors(e, form.setError, ['username', 'email', 'password', 'confirmPassword'])) })
  })
  const { errors } = form.formState
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <FormError message={formError} />
      <Field label="Nome de usuário" error={errors.username?.message}><Input autoComplete="username" {...form.register('username')} /></Field>
      <Field label="E-mail" error={errors.email?.message}><Input type="email" autoComplete="email" placeholder="Digite seu e-mail" {...form.register('email')} /></Field>
      <Field label="Senha" error={errors.password?.message} hint="Mínimo de 8 caracteres, com letras e números."><PasswordInput autoComplete="new-password" {...form.register('password')} /></Field>
      <Field label="Confirmar senha" error={errors.confirmPassword?.message}><PasswordInput autoComplete="new-password" {...form.register('confirmPassword')} /></Field>
      <Button type="submit" size="lg" loading={register.isPending}>Criar conta</Button>
      <SocialButtons />
    </form>
  )
}
