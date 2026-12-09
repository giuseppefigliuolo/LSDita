import { useState } from 'react'
import Button from '../ui/Button'
import ShareWeekSheet from './ShareWeekSheet'

/** "Condividi settimana": opens the week's poster image, ready to send to the coach */
export default function ShareWeekButton({
  sessionsPlanned,
  variant = 'accent',
  className = '',
}: {
  sessionsPlanned: number
  variant?: 'accent' | 'primary'
  className?: string
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      {/* Paper on poster-red reads only large */}
      <Button variant={variant} size={variant === 'primary' ? 'lg' : 'md'} fullWidth onClick={() => setOpen(true)} className={className}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 12v7a2 2 0 002 2h12a2 2 0 002-2v-7" />
          <polyline points="16 6 12 2 8 6" />
          <line x1="12" y1="2" x2="12" y2="15" />
        </svg>
        Condividi settimana
      </Button>
      {open && <ShareWeekSheet sessionsPlanned={sessionsPlanned} onClose={() => setOpen(false)} />}
    </>
  )
}
