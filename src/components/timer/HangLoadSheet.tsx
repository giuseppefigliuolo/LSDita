import { motion } from 'framer-motion'
import BottomSheet from '../ui/BottomSheet'
import Button from '../ui/Button'
import LoadTag from '../ui/LoadTag'
import type { Exercise } from '../../types'
import { formatKg } from '../../utils/benchmarks'
import { describeAdjust, HANG_LOAD_STEP } from '../../utils/hangLoad'
import { getLoadTag } from '../../utils/loadTag'

interface HangLoadSheetProps {
  /** The exercise as hung now (its load already moved by `adjust`) */
  exercise: Exercise
  /** Kilos over the card's load (negative = under) */
  adjust: number
  onChange: (delta: number) => void
  onClose: () => void
}

/**
 * "Il carico di oggi", opened by tapping the hangboard load: "−1 / +1 kg"
 * when what you hang isn't the card's. It counts for the sets to come and
 * is the load the session saves, for "L'ultima volta" and Progressi → Trave.
 */
export default function HangLoadSheet({ exercise, adjust, onChange, onClose }: HangLoadSheetProps) {
  const tag = getLoadTag(exercise)
  const step = formatKg(HANG_LOAD_STEP)
  return (
    <BottomSheet onClose={onClose} showCloseButton dragFrom="sheet">
      {(dismiss) => (
        <div className="px-5 pb-safe-[24px] text-plum" data-testid="hang-load-sheet">
          <h2 className="pr-10 font-poster text-[26px] leading-tight">Il carico di oggi</h2>
          <p className="mb-4 text-sm text-brown">
            Appendi più o meno della scheda? Segnalo qui: vale per le prossime serie e resta nella sessione.
          </p>
          <div className="mb-4 flex justify-center" aria-live="polite">
            {tag && <LoadTag tag={tag} size="lg" />}
          </div>
          <div className="mb-5 flex items-center justify-center gap-4">
            <StepButton label="Un chilo in meno sulla trave" onClick={() => onChange(-HANG_LOAD_STEP)}>
              {`−${step}`}
            </StepButton>
            <p
              className="min-w-[120px] text-center font-mono text-xs font-bold uppercase tracking-[0.12em] text-plum-soft"
              data-testid="hang-load-adjust"
            >
              {adjust ? describeAdjust(adjust) : 'Come la scheda'}
            </p>
            <StepButton label="Un chilo in più sulla trave" onClick={() => onChange(HANG_LOAD_STEP)}>
              {`+${step}`}
            </StepButton>
          </div>
          <div className="flex flex-col gap-3">
            <Button size="lg" fullWidth onClick={dismiss}>
              Fatto
            </Button>
            {adjust !== 0 && (
              <Button variant="ghost" fullWidth onClick={() => onChange(-adjust)}>
                Torna alla scheda
              </Button>
            )}
          </div>
        </div>
      )}
    </BottomSheet>
  )
}

function StepButton({ label, onClick, children }: { label: string; onClick: () => void; children: string }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.92 }}
      onClick={onClick}
      aria-label={label}
      className="size-14 shrink-0 cursor-pointer rounded-full border-2 border-plum bg-paper font-mono text-base font-bold text-plum shadow-[3px_3px_0_var(--color-plum)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet"
    >
      {children}
    </motion.button>
  )
}
