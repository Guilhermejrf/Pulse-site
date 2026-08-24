import { Brand, StatusIndicator } from './ui'
import type { PublicPulseCard } from '../types'

export function DonorCard({ pulse, compact = false }: { pulse: PublicPulseCard; compact?: boolean }) {
  const donor = pulse.donor
  const name = donor?.name ?? donor?.firstName
  return <article className={`donor-card${compact ? ' donor-card--compact' : ''}`}>
    <div className="donor-card__top"><Brand inverse /><span>CARTEIRINHA DIGITAL</span></div>
    <div className="donor-card__identity">
      {name && <h2>{name}</h2>}
      {donor?.bloodType && <><span className="donor-card__blood-label">TIPO SANGUÍNEO</span><strong>{donor.bloodType}</strong></>}
      <p>{pulse.level ?? donor?.level ?? 'DOADOR PULSE'}</p>
    </div>
    <div className="donor-card__details">
      <div className="donor-card__detail">
        <span>CÓDIGO DO DOADOR:</span>
        <strong>{donor?.donorCode ?? pulse.identifier}</strong>
      </div>
      {typeof (pulse.donations ?? donor?.donationCount) === 'number' && <div className="donor-card__detail donor-card__donations">
        <span>DOAÇÕES:</span>
        <span className="donor-card__donation-value">
          <strong>{pulse.donations ?? donor?.donationCount}</strong>
          <small aria-label="marco de doações">★ ★ ★ ★ ★</small>
        </span>
      </div>}
    </div>
    <footer><span>{pulse.identifier}</span><StatusIndicator status={pulse.status} /></footer>
  </article>
}
