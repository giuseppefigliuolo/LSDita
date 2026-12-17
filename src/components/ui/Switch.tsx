import { motion } from 'framer-motion'

/** On/off switch in the app's poster look: plum outline and hard shadow, red when on, cream when off (mint and grey at night) */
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
      className={`relative h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-line shadow-[2px_2px_0_var(--color-shadow)] transition-[background-color,box-shadow,translate] active:translate-x-[1px] active:translate-y-[1px] active:shadow-[1px_1px_0_var(--color-shadow)] focus-visible:outline-(length:--focus-ring) focus-visible:outline-offset-2 focus-visible:outline-focus ${
        checked ? 'bg-switch-on' : 'bg-switch-off'
      } ${className}`}
    >
      <motion.div
        className={`absolute top-[2px] h-[20px] w-[20px] rounded-full border-2 border-line ${checked ? 'bg-knob-on' : 'bg-knob-off'}`}
        animate={{ left: checked ? '22px' : '2px' }}
        transition={{ type: 'spring', stiffness: 500, damping: 30 }}
      />
    </button>
  )
}
