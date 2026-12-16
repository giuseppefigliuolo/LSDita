import type { LoggedSet } from '../../types'
import BottomSheet from '../ui/BottomSheet'
import Button from '../ui/Button'
import SetLogger from './SetLogger'

/**
 * "Correggi la serie" during the rest: the set just logged, kilos and reps
 * to fix a slip of the −/+ before the next set starts from it. The rest
 * keeps running underneath; the numbers being changed (`value`) belong to
 * the runner, which keeps them if the rest runs out with the sheet open.
 */
export default function LastSetSheet({
  setNumber,
  value,
  onChange,
  kgStep,
  onSave,
  onClose,
}: {
  setNumber: number
  value: LoggedSet
  onChange: (set: LoggedSet) => void
  kgStep: number
  onSave: (set: LoggedSet) => void
  onClose: () => void
}) {
  return (
    <BottomSheet onClose={onClose} showCloseButton>
      {(dismiss) => (
        <div className="px-5 pb-safe-[24px] text-plum" data-testid="last-set-sheet">
          <h2 className="pr-10 font-poster text-[26px] leading-tight">Correggi la serie {setNumber}</h2>
          <p className="mb-4 text-sm text-brown">Il recupero continua: la prossima serie parte da questi numeri.</p>
          <SetLogger value={value} onChange={onChange} kgStep={kgStep} />
          <Button
            className="mt-4 w-full"
            onClick={() => {
              onSave(value)
              dismiss()
            }}
          >
            Salva
          </Button>
        </div>
      )}
    </BottomSheet>
  )
}
