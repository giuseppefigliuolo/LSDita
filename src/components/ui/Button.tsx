import type { ReactNode } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { COLOR, gloss, tint, RADIUS, SHADOW } from '../../styles/tokens'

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
  primary:   { bg: COLOR.posterRed, text: COLOR.onAccent,  shadow: `4px 4px 0px ${COLOR.shadow}` },
  secondary: { bg: COLOR.teal, text: COLOR.onFill,  shadow: `4px 4px 0px ${COLOR.shadow}` },
  accent:    { bg: COLOR.mustard, text: COLOR.onFill,  shadow: `4px 4px 0px ${COLOR.shadow}` },
  ghost:     { bg: COLOR.page, text: COLOR.ink,  shadow: `4px 4px 0px ${COLOR.shadow}` },
  danger:    { bg: tint(COLOR.pastelPeach, 35), text: COLOR.danger,  shadow: `4px 4px 0px ${COLOR.danger}` },
}

const FILLED = new Set<keyof typeof variants>(['primary', 'secondary', 'accent'])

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
      className={`inline-flex items-center justify-center gap-2 font-bold ${pill ? 'border-2' : 'border-[3px]'} border-line transition-colors cursor-pointer focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-violet
        ${s.padding}
        ${fullWidth ? 'w-full' : ''}
        ${disabled ? 'opacity-40 pointer-events-none' : ''}
        ${className}`}
      style={{
        backgroundColor: v.bg,
        color: v.text,
        // A filled button's border melts into its fill at night (--night 1); by day it's the line
        ...(FILLED.has(variant) && {
          borderColor: `color-mix(in srgb, ${v.bg} calc(100% * var(--night, 0)), ${COLOR.line})`,
        }),
        borderRadius: pill ? 9999 : s.radius,
        boxShadow: disabled ? 'none' : pill ? v.shadow : `${v.shadow}, inset 0 2px 0 ${gloss(40)}`,
      }}
      whileTap={disabled ? {} : {
        x: 4,
        y: 4,
        boxShadow: pill ? `0px 0px 0px ${COLOR.shadow}` : SHADOW.pressed,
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
