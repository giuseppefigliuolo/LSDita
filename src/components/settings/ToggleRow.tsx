import type { ReactNode } from 'react'
import { motion } from 'framer-motion'
import Card from '../ui/Card'

export default function ToggleRow({
  label,
  description,
  enabled,
  onToggle,
  children,
}: {
  label: string
  description: string
  enabled: boolean
  onToggle: () => void
  /** Extra small print under the description */
  children?: ReactNode
}) {
  return (
    <Card>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-plum">{label}</p>
          <p className="text-xs text-brown">{description}</p>
          {children}
        </div>
        <button
          onClick={onToggle}
          role="switch"
          aria-checked={enabled}
          aria-label={label}
          className={`relative w-11 h-6 shrink-0 rounded-full transition-colors ${
            enabled ? 'bg-poster-red' : 'bg-plum'
          }`}
        >
          <motion.div
            className="absolute top-0.5 w-5 h-5 rounded-full bg-paper shadow"
            animate={{ left: enabled ? '22px' : '2px' }}
            transition={{ type: 'spring', stiffness: 500, damping: 30 }}
          />
        </button>
      </div>
    </Card>
  )
}
