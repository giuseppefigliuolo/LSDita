import { motion, AnimatePresence } from 'framer-motion'
import { RADIUS, SHADOW } from '../../styles/tokens'

interface SkipConfirmDialogProps {
  open: boolean
  onConfirm: () => void
  onCancel: () => void
  title?: string
  message?: string
  confirmLabel?: string
  /** danger: red confirm (skipping); positive: teal confirm (finishing) */
  tone?: 'danger' | 'positive'
}

export default function SkipConfirmDialog({
  open,
  onConfirm,
  onCancel,
  title = 'Saltare esercizio?',
  message = "L'esercizio verrà segnato come saltato.",
  confirmLabel = 'Salta',
  tone = 'danger',
}: SkipConfirmDialogProps) {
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
            className="bg-paper border-[3px] border-plum p-5 w-full max-w-xs text-center"
            style={{ borderRadius: RADIUS.card, boxShadow: SHADOW.lg }}
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-plum font-semibold mb-1">{title}</p>
            <p className="text-sm text-plum-muted mb-5">{message}</p>
            <div className="flex gap-3">
              <button
                onClick={onCancel}
                className="flex-1 h-11 bg-cream border-[2.5px] border-plum text-sm font-medium text-plum active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
                style={{ borderRadius: RADIUS.btnSm, boxShadow: SHADOW.sm }}
              >
                Annulla
              </button>
              <button
                onClick={onConfirm}
                className={`flex-1 h-11 border-[2.5px] border-plum text-sm font-medium active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all ${
                  tone === 'danger' ? 'bg-danger/15 text-danger' : 'bg-teal text-plum font-bold'
                }`}
                style={{ borderRadius: RADIUS.btnSm, boxShadow: SHADOW.sm }}
              >
                {confirmLabel}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
