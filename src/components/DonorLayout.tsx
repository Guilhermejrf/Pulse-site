import type { PropsWithChildren } from 'react'
import { Brand } from './ui'

const links = [
  ['/app', 'Visão geral'],
  ['/app/carteirinha', 'Carteirinha'],
  ['/app/doacoes', 'Doações'],
  ['/app/conquistas', 'Conquistas'],
  ['/app/campanhas', 'Campanhas'],
]

export function DonorLayout({ children, active }: PropsWithChildren<{ active: string }>) {
  return <div className="app-shell">
    <header className="app-header"><a href="/app" aria-label="PULSE, área do doador"><Brand /></a><span>Área do doador</span><a href="/login" className="signout" onClick={() => localStorage.removeItem('pulse_session')}>Sair</a></header>
    <nav className="app-nav" aria-label="Navegação do doador">{links.map(([href, label]) => <a href={href} className={active === href ? 'is-active' : ''} key={href}>{label}</a>)}</nav>
    <main className="app-content">{children}</main>
  </div>
}
