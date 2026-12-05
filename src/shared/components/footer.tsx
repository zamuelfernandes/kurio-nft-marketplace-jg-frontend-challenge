import { Link } from '@tanstack/react-router'
import { Facebook, Instagram, Linkedin, Twitter, Youtube } from './brand-icons'
import type { FormEvent } from 'react'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { outOfScope } from './out-of-scope'

const features = [
  ['W', 'Segurança da carteira', 'Proteja sua carteira e colecione arte digital verificada com confiança.'],
  ['C', 'Criadores em destaque', 'Conheça artistas, estúdios e comunidades que moldam a cultura digital na rede.'],
  ['D', 'Alertas de lançamentos', 'Receba calendários de cunhagem, novidades de listas de acesso e análises do mercado.'],
] as const

const help = ['Central de ajuda', 'Como comprar NFTs', 'Carteira e segurança', 'Política do mercado', 'Denunciar item']
const collections = [['digital-art', 'Arte digital'], ['photography', 'Fotografia'], ['music', 'Música'], ['3d-art', 'Arte 3D'], ['utility', 'Utilidade']] as const
const socials = [[Facebook, 'Facebook'], [Instagram, 'Instagram'], [Twitter, 'X (Twitter)'], [Linkedin, 'LinkedIn'], [Youtube, 'YouTube']] as const

const linkCls = 'text-sm text-foreground hover:text-accent text-left'

export function Footer() {
  const subscribe = (e: FormEvent) => { e.preventDefault(); outOfScope('A inscrição em novidades')() }
  return (
    <footer className="container-page mt-24 pb-28 md:pb-6">
      <div className="bg-surface">
        <div className="grid gap-8 p-8 md:grid-cols-2 lg:grid-cols-4 lg:gap-0">
          {features.map(([mark, title, text]) => (
            <div key={title} className="flex flex-col gap-3 lg:border-r lg:border-primary lg:px-4 lg:first:pl-4">
              <span aria-hidden className="flex size-[74px] items-center justify-center rounded-full bg-primary text-2xl font-bold text-ink">{mark}</span>
              <h2 className="text-lg font-bold">{title}</h2>
              <p className="max-w-56 text-sm leading-6 text-secondary">{text}</p>
            </div>
          ))}
          <div className="flex flex-col gap-3 lg:pl-4">
            <h2 className="text-lg leading-5 font-bold">Antecipe-se ao próximo lançamento</h2>
            <form onSubmit={subscribe} className="flex">
              <label htmlFor="newsletter" className="sr-only">Seu e-mail</label>
              <Input id="newsletter" type="email" placeholder="digite seu e-mail..." className="rounded-r-none border-0 bg-surface-dark" />
              <Button type="submit" className="rounded-l-none text-lg">Enviar</Button>
            </form>
            <p className="text-xs leading-5 text-secondary">Receba lançamentos selecionados, histórias de criadores e novidades do mercado.</p>
          </div>
        </div>
        <div className="grid gap-4 bg-surface-dark px-8 py-6 text-sm sm:grid-cols-2 lg:grid-cols-4 lg:items-center">
          <span className="font-bold tracking-[0.1em]">KURIO</span>
          <span className="leading-6">Feito para colecionadores,<br />criadores e cultura</span>
          <span>contato@email.com</span>
          <span>+55 11 4002 8922</span>
        </div>
        <div className="grid gap-8 px-8 py-8 sm:grid-cols-2 lg:grid-cols-4">
          <nav aria-label="Meu perfil" className="flex flex-col gap-2">
            <h2 className="mb-1 text-lg font-bold">Meu perfil</h2>
            <Link to="/account/profile" className={linkCls}>Meu perfil</Link>
            <button type="button" className={linkCls} onClick={outOfScope('Minha coleção')}>Minha coleção</button>
            <button type="button" className={linkCls} onClick={outOfScope('Atividade')}>Atividade</button>
            <button type="button" className={linkCls} onClick={outOfScope('Estúdio do criador')}>Estúdio do criador</button>
            <Link to="/account/favorites" className={linkCls}>Lista de interesse</Link>
          </nav>
          <nav aria-label="Central de ajuda" className="flex flex-col gap-2">
            <h2 className="mb-1 text-lg font-bold">Central de ajuda</h2>
            {help.map((h) => <button key={h} type="button" className={linkCls} onClick={outOfScope(h)}>{h}</button>)}
          </nav>
          <nav aria-label="Coleções" className="flex flex-col gap-2">
            <h2 className="mb-1 text-lg font-bold">Coleções</h2>
            {collections.map(([id, label]) => <Link key={id} to="/" search={{ category: [id] }} hash="catalogo" className={linkCls}>{label}</Link>)}
          </nav>
          <div className="flex flex-col gap-3">
            <h2 className="text-lg font-bold">Redes sociais</h2>
            <div className="flex gap-2">
              {socials.map(([Icon, label]) => (
                <button key={label} type="button" onClick={outOfScope(`O perfil no ${label}`)} aria-label={label} className="flex size-8 items-center justify-center rounded-sm border border-primary text-accent hover:bg-primary/10"><Icon className="size-4" /></button>
              ))}
            </div>
            <h2 className="mt-3 text-lg font-bold">Carteiras compatíveis</h2>
            <p className="w-fit rounded-sm border border-border-soft bg-surface-dark px-3 py-1 text-2xs font-bold text-accent">METAMASK • WALLETCONNECT • COINBASE</p>
          </div>
        </div>
      </div>
      <p className="mt-4 text-center text-xs text-foreground">© 2026 Kurio. Propriedade digital para todos.</p>
    </footer>
  )
}
