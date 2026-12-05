import { Link } from '@tanstack/react-router'
import { Fragment } from 'react'

export function Breadcrumb({ items }: { items: { label: string; to?: '/' | '/marketplace' | '/cart' }[] }) {
  return (
    <nav aria-label="Trilha de navegação" className="text-md font-bold">
      <ol className="flex flex-wrap gap-2">
        {items.map((item, i) => (
          <Fragment key={item.label}>
            {i > 0 && <li aria-hidden>/</li>}
            <li>{item.to ? <Link to={item.to} className="hover:text-accent">{item.label}</Link> : <span aria-current="page">{item.label}</span>}</li>
          </Fragment>
        ))}
      </ol>
    </nav>
  )
}
