import { motion } from 'framer-motion'
import BottomSheet from '../ui/BottomSheet'
import Button from '../ui/Button'
import LoadTag from '../ui/LoadTag'
import type { Exercise } from '../../types'
import { formatLoadKg } from '../../utils/benchmarks'
import { describeAdjust, HANG_LOAD_STEPS, hangStepFor } from '../../utils/hangLoad'
import { getLoadTag } from '../../utils/loadTag'
import { useSettingsStore } from '../../store/useSettingsStore'

interface HangLoadSheetProps {
  /** The exercise as hung now (its load already moved by `adjust`) */
  exercise: Exercise
  /** Kilos over the card's load (negative = under) */
  adjust: number
  onChange: (delta: number) => void
  onClose: () => void
}

/**
 * "Il carico di oggi", opened by tapping the hangboard load: "−" / "+" by the
 * step picked in the chips (the plates on the belt: 0,5 · 1 · 1,25 · 2,5 kg,
 * remembered per grip) when what you hang isn't the card's. It counts for
 * the sets to come and is the load the session saves, for "L'ultima volta"
 * and Progressi → Trave.
 */
export default function HangLoadSheet({ exercise, adjust, onChange, onClose }: HangLoadSheetProps) {
  const tag = getLoadTag(exercise)
  const step = useSettingsStore((s) => hangStepFor(s.hangSteps, exercise.name))
  const setHangStep = useSettingsStore((s) => s.setHangStep)
  const stepText = formatLoadKg(step)
  const stepWords = step === 1 ? 'Un chilo' : `${stepText} chili`
  return (
    <BottomSheet onClose={onClose} showCloseButton dragFrom="sheet">
      {(dismiss) => (
        <div className="px-5 pb-safe-[24px] text-ink" data-testid="hang-load-sheet">
          <h2 className="pr-10 font-poster text-[26px] leading-tight">Il carico di oggi</h2>
          <p className="mb-4 text-sm text-brown">
            Appendi più o meno della scheda? Segnalo qui: vale per le prossime serie e resta nella sessione.
          </p>
          <div className="mb-4 flex justify-center" aria-live="polite">
            {tag && <LoadTag tag={tag} size="lg" />}
          </div>
          <div role="group" aria-labelledby="hang-step-label" className="mb-4 flex flex-col items-center gap-2">
            <p
              id="hang-step-label"
              className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-ink-soft"
            >
              Passo · kg
            </p>
            <div className="flex flex-wrap justify-center gap-2" data-testid="hang-step-chips">
              {HANG_LOAD_STEPS.map((s) => (
                <StepChip key={s} pressed={s === step} onClick={() => setHangStep(exercise.name, s)}>
                  {formatLoadKg(s)}
                </StepChip>
              ))}
            </div>
          </div>
          <div className="mb-5 flex items-center justify-center gap-4">
            <StepButton label={`${stepWords} in meno sulla trave`} onClick={() => onChange(-step)}>
              {`−${stepText}`}
            </StepButton>
            <p
              className="min-w-[120px] text-center font-mono text-xs font-bold uppercase tracking-[0.12em] text-ink-soft"
              data-testid="hang-load-adjust"
            >
              {adjust ? describeAdjust(adjust) : 'Come la scheda'}
            </p>
            <StepButton label={`${stepWords} in più sulla trave`} onClick={() => onChange(step)}>
              {`+${stepText}`}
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

/** A plate size: ink-filled and pushed in when picked, so it never rests on colour alone */
function StepChip({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-label={`Passo ${children} chili`}
      onClick={onClick}
      className={`min-h-11 min-w-14 cursor-pointer rounded-full border-2 border-line px-3.5 font-mono text-sm font-bold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet ${
        pressed
          ? 'translate-x-[2px] translate-y-[2px] bg-plum text-cream'
          : 'bg-pastel-butter text-ink shadow-[2px_2px_0_var(--color-shadow)]'
      }`}
    >
      {children}
    </button>
  )
}

function StepButton({ label, onClick, children }: { label: string; onClick: () => void; children: string }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.92 }}
      onClick={onClick}
      aria-label={label}
      // "−1,25" fits the round button at 320px only a size smaller than "+1"
      className={`size-14 shrink-0 cursor-pointer rounded-full border-2 border-line bg-surface font-mono font-bold tracking-tighter text-ink shadow-[3px_3px_0_var(--color-shadow)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet ${
        children.length > 3 ? 'text-[13px]' : 'text-base'
      }`}
    >
      {children}
    </motion.button>
  )
}
