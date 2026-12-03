import type { ReactNode } from 'react'
import { COLOR, RADIUS, SHADOW } from '../../styles/tokens'

interface BadgeProps {
  children: ReactNode
  variant?: 'primary' | 'secondary' | 'accent' | 'violet' | 'success' | 'danger'
  className?: string
}

// All text contrast ratios verified ≥ 4.5:1
const variants: Record<string, { bg: string; text: string }> = {
  primary: { bg: COLOR.posterRed, text: COLOR.paper },
  secondary: { bg: COLOR.teal, text: COLOR.plum },
  accent: { bg: COLOR.mustard, text: COLOR.plum },
  violet: { bg: COLOR.violet, text: COLOR.paper },
  success: { bg: COLOR.green, text: COLOR.paper },
  danger: { bg: COLOR.danger, text: COLOR.paper }
}

export default function Badge({
  children,
  variant = 'primary',
  className = ''
}: BadgeProps) {
  const v = variants[variant] ?? variants.primary
  return (
    <span
      className={`inline-flex items-center gap-1 px-3 py-1 text-xs font-bold uppercase tracking-wider border-2 border-plum ${className}`}
      style={{
        backgroundColor: v.bg,
        color: v.text,
        borderRadius: RADIUS.pill,
        boxShadow: SHADOW.xs
      }}
    >
      {children}
    </span>
  )
}
