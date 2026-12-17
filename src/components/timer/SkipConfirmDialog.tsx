import { motion, AnimatePresence } from 'framer-motion'
import { RADIUS, SHADOW } from '../../styles/tokens'

interface SkipChoice {
  label: string
  onClick: () => void
}

interface SkipConfirmDialogProps {
  open: boolean
  onConfirm: () => void
  onCancel: () => void
  title?: string
  message?: string
  confirmLabel?: string
  /** danger: red confirm (skipping); positive: teal confirm (finishing) */
  tone?: 'danger' | 'positive'
  /**
   * A second, narrower way out ("Solo questa serie"): shown above the confirm,
   * the buttons then stack. Several: narrowest first
   */
  secondary?: SkipChoice | SkipChoice[]
}

export default function SkipConfirmDialog({
  open,
  onConfirm,
  onCancel,
  title = 'Saltare esercizio?',
  message = "L'esercizio verrà segnato come saltato.",
  confirmLabel = 'Salta',
  tone = 'danger',
  secondary,
}: SkipConfirmDialogProps) {
  const btn = 'h-11 border-[2.5px] border-line text-sm font-medium active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all'
  const btnStyle = { borderRadius: RADIUS.btnSm, boxShadow: SHADOW.sm }
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-plum/60 px-6"
          onClick={onCancel}
        >
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 400, damping: 30 }}
            className="bg-surface border-[3px] border-line p-5 w-full max-w-xs text-center"
            style={{ borderRadius: RADIUS.card, boxShadow: SHADOW.lg }}
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-ink font-semibold mb-1">{title}</p>
            <p className="text-sm text-ink-muted mb-5">{message}</p>
            {secondary ? (
              <div className="flex flex-col gap-3">
                {[secondary].flat().map((choice) => (
                  <button key={choice.label} onClick={choice.onClick} className={`${btn} bg-page text-ink font-bold`} style={btnStyle}>
                    {choice.label}
                  </button>
                ))}
                <button onClick={onConfirm} className={`${btn} bg-danger/15 text-danger`} style={btnStyle}>
                  {confirmLabel}
                </button>
                <button onClick={onCancel} className={`${btn} bg-surface text-ink-muted`} style={btnStyle}>
                  Annulla
                </button>
              </div>
            ) : (
              <div className="flex gap-3">
                <button onClick={onCancel} className={`flex-1 ${btn} bg-page text-ink`} style={btnStyle}>
                  Annulla
                </button>
                <button
                  onClick={onConfirm}
                  className={`flex-1 ${btn} ${tone === 'danger' ? 'bg-danger/15 text-danger' : 'bg-teal text-ink font-bold'}`}
                  style={btnStyle}
                >
                  {confirmLabel}
                </button>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
