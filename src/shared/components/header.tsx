import { Link, useNavigate, useRouterState } from '@tanstack/react-router'
import { Heart, Home, LogIn, LogOut, Search, ShoppingCart, User, Wallet } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { useLogout } from '@/features/auth/api'
import { useOpenAuth } from '@/features/auth/auth-search'
import { useSession } from '@/features/auth/session'
import { useCart } from '@/features/cart/api'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogContent, DialogTrigger } from '@/shared/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/shared/ui/dropdown'
import { Input } from '@/shared/ui/input'
import { Logo } from './logo'
import { outOfScope } from './out-of-scope'

export function useCartCount() {
  const { data } = useCart()
  // decisão B2: badge = total de unidades
  return data?.items.reduce((sum, i) => sum + i.quantity, 0) ?? 0
}

function NavItem({ to, active, children, onClick }: { to?: '/' | '/marketplace'; active?: boolean; children: string; onClick?: () => void }) {
  const cls = cn('relative pb-3 text-md transition-colors hover:text-accent', active ? 'font-bold text-accent after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:bg-primary' : 'text-foreground')
  return to ? <Link to={to} className={cls} aria-current={active ? 'page' : undefined}>{children}</Link> : <button type="button" className={cls} onClick={onClick}>{children}</button>
}

export function SearchForm({ autoFocus, onDone, className }: { autoFocus?: boolean; onDone?: () => void; className?: string }) {
  const navigate = useNavigate()
  const [value, setValue] = useState('')
  const id = useId() // o formulário aparece 2× (página e modal): ids únicos mantêm o rótulo associado
  const submit = (e: FormEvent) => {
    e.preventDefault()
    void navigate({ to: '/', search: (prev) => ({ ...prev, q: value.trim() || undefined, page: undefined }), hash: 'catalogo' })
    onDone?.()
  }
  return (
    <form role="search" onSubmit={submit} className={cn('relative', className)}>
      <label htmlFor={id} className="sr-only">Buscar NFTs</label>
      <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-secondary" />
      <Input id={id} type="search" autoFocus={autoFocus} value={value} onChange={(e) => setValue(e.target.value)} placeholder="Explorar coleções" className="h-11 rounded-md bg-surface pl-10" />
    </form>
  )
}

function UserMenu() {
  const session = useSession()!
  const logout = useLogout()
  const navigate = useNavigate()
  const initials = session.user.displayName.slice(0, 1).toUpperCase()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex items-center gap-2 rounded-md border border-primary px-2 py-1 text-sm text-accent" aria-label={`Conta de ${session.user.displayName}`}>
        {session.user.avatarUrl ? <img src={session.user.avatarUrl} alt="" className="size-7 rounded-full object-cover" /> : <span aria-hidden className="flex size-7 items-center justify-center rounded-full bg-primary font-bold text-ink">{initials}</span>}
        <span className="hidden max-w-28 truncate lg:inline">{session.user.displayName}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem onSelect={() => void navigate({ to: '/account/profile' })}><User className="size-4" /> Meu perfil</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void navigate({ to: '/account/wallets' })}><Wallet className="size-4" /> Carteiras</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void navigate({ to: '/account/favorites' })}><Heart className="size-4" /> Lista de interesse</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => logout.mutate(undefined, { onSettled: () => void navigate({ to: '/' }) })}><LogOut className="size-4" /> Sair</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function Header() {
  const session = useSession()
  const count = useCartCount()
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const [searchOpen, setSearchOpen] = useState(false)
  const openAuth = useOpenAuth()
  const marketActive = pathname.startsWith('/nfts') || pathname.startsWith('/cart') || pathname.startsWith('/checkout') || pathname.startsWith('/marketplace')
  return (
    <header className="container-page">
      <div className="flex items-start justify-between border-b-[0.5px] border-primary pt-6">
        <div className="w-40 pb-3"><Logo /></div>
        <nav aria-label="Principal" className="hidden gap-10 md:flex">
          <NavItem to="/" active={pathname === '/'}>Início</NavItem>
          <NavItem to="/marketplace" active={marketActive}>Mercado</NavItem>
          <NavItem onClick={outOfScope('A seção Criadores')}>Criadores</NavItem>
          <NavItem onClick={outOfScope('A seção Aprenda')}>Aprenda</NavItem>
        </nav>
        <div className="flex items-center gap-5 pb-2 md:gap-7">
          <Dialog open={searchOpen} onOpenChange={setSearchOpen}>
            <DialogTrigger className="text-foreground hover:text-accent" aria-label="Buscar"><Search className="size-6" /></DialogTrigger>
            <DialogContent title="Buscar NFTs" className="border-b-0">
              <SearchForm autoFocus className="mt-6" onDone={() => setSearchOpen(false)} />
            </DialogContent>
          </Dialog>
          <Link to="/cart" className="relative text-foreground hover:text-accent" aria-label={`Carrinho, ${count} ${count === 1 ? 'item' : 'itens'}`}>
            <ShoppingCart className="size-6" />
            {count > 0 && <span aria-hidden className="absolute -top-2 -right-2 flex h-4 min-w-4 items-center justify-center rounded-full border-2 border-ink bg-primary px-0.5 text-[9px] font-bold text-ink">{count > 99 ? '99+' : count}</span>}
          </Link>
          {session ? <UserMenu /> : (
            <Button size="sm" className="h-9 rounded-md px-3 text-md" onClick={() => openAuth('login')}><LogIn className="size-5" /> Entrar</Button>
          )}
        </div>
      </div>
    </header>
  )
}

/** Tab bar fixa do mobile (Figma: Início, Favoritos, botão central, Carrinho, Perfil). */
export function MobileTabBar() {
  const session = useSession()
  const openAuth = useOpenAuth()
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const count = useCartCount()
  const item = (active: boolean) => cn('flex size-11 flex-col items-center justify-center rounded-full', active ? 'text-primary' : 'text-foreground')
  return (
    <nav aria-label="Navegação inferior" className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t border-border bg-surface/95 px-4 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur md:hidden">
      <Link to="/" className={item(pathname === '/')} aria-label="Início"><Home className="size-6" /></Link>
      {/* visitante: abre o login por cima da página e segue para o destino depois */}
      {session ? <Link to="/account/favorites" className={item(pathname.startsWith('/account/favorites'))} aria-label="Favoritos"><Heart className="size-6" /></Link>
        : <button type="button" className={item(false)} aria-label="Favoritos" onClick={() => openAuth('login', '/account/favorites')}><Heart className="size-6" /></button>}
      <Link to="/marketplace" className="-mt-8 flex size-14 items-center justify-center rounded-full border-4 border-ink bg-primary text-ink shadow-lg" aria-label="Explorar mercado"><Search className="size-6" /></Link>
      <Link to="/cart" className={cn(item(pathname.startsWith('/cart')), 'relative')} aria-label={`Carrinho, ${count} itens`}>
        <ShoppingCart className="size-6" />
        {count > 0 && <span aria-hidden className="absolute top-0 right-0 rounded-full bg-primary px-1 text-[9px] font-bold text-ink">{count}</span>}
      </Link>
      {session ? <Link to="/account/profile" className={item(pathname.startsWith('/account'))} aria-label="Perfil"><User className="size-6" /></Link>
        : <button type="button" className={item(false)} aria-label="Perfil" onClick={() => openAuth('login', '/account/profile')}><User className="size-6" /></button>}
    </nav>
  )
}
