import { motion } from 'framer-motion'
import { COLOR, RADIUS, SHADOW } from '../../styles/tokens'

/**
 * "+30″" sticker: one tap, thirty more seconds. The same blob, border and
 * press as the bar buttons. Used beside the rest seconds and beside the
 * "Inizia tra" countdown between exercises; the caller sets size and place.
 */
export default function PlusThirtyButton({
  onClick,
  'aria-label': ariaLabel,
  className = '',
}: {
  onClick: () => void
  'aria-label': string
  className?: string
}) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      className={`flex shrink-0 cursor-pointer items-center justify-center whitespace-nowrap border-[2.5px] bg-surface px-2.5 font-poster text-lg leading-none text-ink focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-violet ${className}`}
      style={{ borderColor: COLOR.line, borderRadius: RADIUS.blob, boxShadow: SHADOW.sm }}
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      whileTap={{ x: 3, y: 3, boxShadow: SHADOW.pressed }}
      transition={{ type: 'spring', stiffness: 500, damping: 30 }}
    >
      +30″
    </motion.button>
  )
}
