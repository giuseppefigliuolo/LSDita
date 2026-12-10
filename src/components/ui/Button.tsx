import type { ReactNode } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { COLOR, tint, RADIUS, SHADOW } from '../../styles/tokens'

interface ButtonProps {
  children: ReactNode
  onClick?: (e: React.MouseEvent) => void
  variant?: 'primary' | 'secondary' | 'accent' | 'ghost' | 'danger'
  size?: 'sm' | 'md' | 'lg'
  fullWidth?: boolean
  disabled?: boolean
  className?: string
  'aria-label'?: string
  /** Not tappable yet, but looking as usual (a button just shown, see PrimaryBarButton) */
  holding?: boolean
  /**
   * The flat pill of the poster screens (the coach's Home): round ends, a 2px
   * border, no highlight, and a quick press, 120ms (none with reduced motion)
   */
  pill?: boolean
}

// Text contrast: plum, and danger on its fill, are ≥4.5:1. Paper on poster-red
// is 3.4:1, so primary only comes large: lg is 19px bold (WCAG large text, ≥3:1).
const variants = {
  primary:   { bg: COLOR.posterRed, text: COLOR.paper,  shadow: `4px 4px 0px ${COLOR.plum}` },
  secondary: { bg: COLOR.teal, text: COLOR.plum,  shadow: `4px 4px 0px ${COLOR.plum}` },
  accent:    { bg: COLOR.mustard, text: COLOR.plum,  shadow: `4px 4px 0px ${COLOR.plum}` },
  ghost:     { bg: COLOR.cream, text: COLOR.plum,  shadow: `4px 4px 0px ${COLOR.plum}` },
  danger:    { bg: tint(COLOR.pastelPeach, 35), text: COLOR.danger,  shadow: `4px 4px 0px ${COLOR.danger}` },
}

// Organic wavy border-radius — different per size for more personality
const sizes = {
  sm: { padding: 'px-3 py-1.5 text-sm', radius: RADIUS.btnSm },
  md: { padding: 'px-5 py-2.5 text-base', radius: RADIUS.btnMd },
  lg: { padding: 'px-6 py-3.5 text-[19px]', radius: RADIUS.btnLg },
}

export default function Button({
  children,
  onClick,
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  disabled = false,
  className = '',
  holding = false,
  pill = false,
  ...rest
}: ButtonProps) {
  const v = variants[variant]
  const s = sizes[size]
  const reduceMotion = useReducedMotion()

  return (
    <motion.button
      type="button"
      onClick={onClick}
      disabled={disabled || holding}
      aria-label={rest['aria-label']}
      className={`inline-flex items-center justify-center gap-2 font-bold ${pill ? 'border-2' : 'border-[3px]'} border-plum transition-colors cursor-pointer focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-violet
        ${s.padding}
        ${fullWidth ? 'w-full' : ''}
        ${disabled ? 'opacity-40 pointer-events-none' : ''}
        ${className}`}
      style={{
        backgroundColor: v.bg,
        color: v.text,
        borderRadius: pill ? 9999 : s.radius,
        boxShadow: disabled ? 'none' : pill ? v.shadow : `${v.shadow}, inset 0 2px 0 rgba(255,255,255,0.4)`,
      }}
      whileTap={disabled ? {} : {
        x: 4,
        y: 4,
        boxShadow: pill ? `0px 0px 0px ${COLOR.plum}` : SHADOW.pressed,
      }}
      transition={
        pill
          ? { duration: reduceMotion ? 0 : 0.12, ease: 'easeOut' }
          : { type: 'spring', stiffness: 500, damping: 30 }
      }
    >
      {children}
    </motion.button>
  )
}
