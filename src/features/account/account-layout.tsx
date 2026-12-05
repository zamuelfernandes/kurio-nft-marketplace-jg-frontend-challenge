import { Link, Outlet, useNavigate } from '@tanstack/react-router'
import { Download, Heart, History, LifeBuoy, LogOut, Tag, User, Wallet } from 'lucide-react'
import type { ReactNode } from 'react'
import { useLogout } from '@/features/auth/api'
import { outOfScope } from '@/shared/components/out-of-scope'

const linkClass = 'flex items-center gap-3 border-l-[5px] border-transparent px-3 py-3 text-md text-accent hover:bg-surface-raised [&_svg]:size-4'
const activeClass = 'border-primary! font-bold'

/** Área "Meu perfil": menu lateral (vira faixa rolável no mobile) + página filha. */
export function AccountLayout() {
  const logout = useLogout()
  const navigate = useNavigate()
  return (
    <div className="container-page grid gap-8 pt-8 lg:grid-cols-[310px_1fr]">
      <nav aria-label="Meu perfil" className="self-start bg-surface lg:py-2">
        <p className="hidden px-3 pt-3 pb-1 text-lg font-bold lg:block">Meu perfil</p>
        <ul className="flex overflow-x-auto lg:flex-col [&>li]:shrink-0">
          <li><Link to="/account/profile" className={linkClass} activeProps={{ className: activeClass }}><User aria-hidden /> Dados do perfil</Link></li>
          <li><Link to="/account/wallets" className={linkClass} activeProps={{ className: activeClass }}><Wallet aria-hidden /> Carteiras</Link></li>
          <li><Link to="/account/orders" className={linkClass} activeProps={{ className: activeClass }}><History aria-hidden /> Atividade</Link></li>
          <li><Link to="/account/favorites" className={linkClass} activeProps={{ className: activeClass }}><Heart aria-hidden /> Lista de interesse</Link></li>
          <OutOfScope icon={<Tag aria-hidden />} label="Ofertas" />
          <OutOfScope icon={<Download aria-hidden />} label="Arquivos baixados" />
          <OutOfScope icon={<LifeBuoy aria-hidden />} label="Suporte" />
          <li className="lg:border-t lg:border-border">
            <button type="button" className={`${linkClass} w-full font-bold`} onClick={() => logout.mutate(undefined, { onSettled: () => void navigate({ to: '/' }) })}><LogOut aria-hidden /> Sair</button>
          </li>
        </ul>
      </nav>
      <section className="min-w-0"><Outlet /></section>
    </div>
  )
}

function OutOfScope({ icon, label }: { icon: ReactNode; label: string }) {
  return <li><button type="button" className={`${linkClass} w-full`} onClick={outOfScope(label)}>{icon} {label}</button></li>
}
