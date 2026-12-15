import { motion } from 'framer-motion'

/** On/off switch: poster red when on, plum when off */
export default function Switch({
  checked,
  onChange,
  label,
  className = '',
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  /** What it turns on, for screen readers */
  label: string
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={`relative h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet ${
        checked ? 'bg-poster-red' : 'bg-plum'
      } ${className}`}
    >
      <motion.div
        className="absolute top-0.5 h-5 w-5 rounded-full bg-paper shadow"
        animate={{ left: checked ? '22px' : '2px' }}
        transition={{ type: 'spring', stiffness: 500, damping: 30 }}
      />
    </button>
  )
}
