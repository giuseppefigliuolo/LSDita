import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { COLOR } from '../../styles/tokens'
import IconButton from './IconButton'

interface PageHeaderProps {
  title: string
  subtitle?: string
  backButton?: boolean
  rightAction?: ReactNode
}

export default function PageHeader({ title, subtitle, backButton, rightAction }: PageHeaderProps) {
  const navigate = useNavigate()

  return (
    <motion.header
      // Sticks under the status bar, not behind its cover (index.css body::before)
      className="sticky top-[env(safe-area-inset-top,0px)] z-40 border-b-[3px] border-line ios-app:pt-5"
      style={{
        backgroundColor: `color-mix(in srgb, ${COLOR.page} 92%, transparent)`,
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
      }}
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.3 }}
    >
      {/* Same row as the session page's header: back blob, centred Shrikhand title */}
      <div className="flex items-center gap-3 h-16 px-5 max-w-lg mx-auto">
        {backButton ? (
          <IconButton size="sm" onClick={() => navigate(-1)} aria-label="Indietro">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </IconButton>
        ) : (
          <span className="size-11 shrink-0" aria-hidden="true" />
        )}
        <div className="min-w-0 flex-1 text-center">
          <h1 className="truncate font-poster text-[20px] leading-[1.15] text-ink">{title}</h1>
          {subtitle && <p className="truncate text-[12px] font-semibold text-ink-muted">{subtitle}</p>}
        </div>
        {rightAction ?? <span className="size-11 shrink-0" aria-hidden="true" />}
      </div>
    </motion.header>
  )
}
