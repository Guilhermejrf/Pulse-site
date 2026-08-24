import type { ButtonHTMLAttributes, InputHTMLAttributes, PropsWithChildren, ReactNode } from 'react'

export function Brand({ inverse = false }: { inverse?: boolean }) {
  return <span className={`brand${inverse ? ' brand--inverse' : ''}`}>PULSE<span className="brand__dot" aria-hidden="true" /></span>
}

export function Button({ children, className = '', ...props }: PropsWithChildren<ButtonHTMLAttributes<HTMLButtonElement>>) {
  return <button className={`button ${className}`} {...props}>{children}</button>
}

export function Input({ label, id, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return <label className="field" htmlFor={id}><span>{label}</span><input id={id} {...props} /></label>
}

export function Card({ children, className = '' }: PropsWithChildren<{ className?: string }>) {
  return <section className={`card ${className}`}>{children}</section>
}

export function StatusIndicator({ status }: { status: string }) {
  const normalized = status.toUpperCase()
  const label = normalized === 'ACTIVE' ? 'Pulseira ativa' : normalized === 'INACTIVE' ? 'Pulseira inativa' : normalized === 'BLOCKED' ? 'Pulseira indisponível' : status
  const tone = normalized === 'ACTIVE' ? 'success' : normalized === 'BLOCKED' ? 'danger' : 'muted'
  return <span className={`status status--${tone}`}><i aria-hidden="true" />{label}</span>
}

export function LoadingState({ label = 'Carregando informações' }: { label?: string }) {
  return <main className="state"><span className="loader" aria-hidden="true" /><p>{label}</p></main>
}

export function EmptyState({ title, description }: { title: string; description: string }) {
  return <section className="empty"><span aria-hidden="true">—</span><h2>{title}</h2><p>{description}</p></section>
}

export function ErrorState({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return <main className="state"><span className="state__icon" aria-hidden="true">!</span><h1>{title}</h1><p>{description}</p>{action}</main>
}
