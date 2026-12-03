import Card from './Card'
import { COLOR } from '../../styles/tokens'

export default function LinkCard({
  eyebrow,
  title,
  subtitle,
  onClick,
  variant = 'default'
}: {
  eyebrow?: string
  title: string
  subtitle?: string
  onClick: () => void
  variant?: 'default' | 'primary' | 'secondary' | 'violet'
}) {
  return (
    <Card onClick={onClick} variant={variant} className="!p-3.5">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          {eyebrow && (
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-plum-muted">
              {eyebrow}
            </p>
          )}
          <p className="text-sm font-bold text-plum">{title}</p>
          {subtitle && (
            // Brown is 4.4:1 on the peach fill: pastel cards use plum-soft (as on Home)
            <p className={`text-xs mt-0.5 ${variant === 'default' ? 'text-brown' : 'text-plum-soft'}`}>{subtitle}</p>
          )}
        </div>
        <svg
          className="shrink-0"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke={COLOR.plumMuted}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="9 18 15 12 9 6" />
        </svg>
      </div>
    </Card>
  )
}
