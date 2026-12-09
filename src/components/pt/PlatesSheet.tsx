import BottomSheet from '../ui/BottomSheet'
import Button from '../ui/Button'
import { useSettingsStore } from '../../store/useSettingsStore'
import { formatPlates, kgText, platesPerSide } from '../../utils/plates'
import { COLOR } from '../../styles/tokens'

/** Plate colours, heaviest to lightest, from the poster palette */
const PLATE_FILL: Record<string, string> = {
  '25': COLOR.posterRed,
  '20': COLOR.teal,
  '15': COLOR.mustard,
  '10': COLOR.green,
  '5': COLOR.paper,
  '2.5': COLOR.pastelLavender,
  '2': COLOR.pastelPeach,
  '1.25': COLOR.pastelMint,
  '1': COLOR.pastelSage,
  '0.5': COLOR.sand,
}

/** One side of the bar: the plates from the collar out, as tall as they are heavy */
function BarSide({ plates }: { plates: number[] }) {
  const height = (kg: number) => Math.round(36 + Math.min(kg, 25) * 3.4)
  return (
    <div className="flex h-[124px] items-center" aria-hidden="true">
      {/* Sleeve end of the bar */}
      <div className="h-4 w-10 shrink-0 rounded-l-md border-2 border-r-0 border-plum bg-sand" />
      <div className="h-7 w-3 shrink-0 rounded-sm border-2 border-plum bg-plum-muted" />
      {plates.map((kg, i) => (
        <div
          key={i}
          className="-ml-[2px] flex shrink-0 items-center justify-center rounded-[6px] border-2 border-plum shadow-[2px_2px_0_var(--color-plum)]"
          style={{ height: height(kg), width: kg >= 5 ? 22 : 15, backgroundColor: PLATE_FILL[String(kg)] ?? COLOR.paper }}
        />
      ))}
      <div className="-ml-[2px] h-4 w-6 shrink-0 rounded-r-md border-2 border-l-0 border-plum bg-sand" />
    </div>
  )
}

/**
 * "Dischi": the plates for each side of the bar at the kilos in the set log,
 * with the bar and the plate sizes set in Impostazioni.
 */
export default function PlatesSheet({ kg, onClose }: { kg: number; onClose: () => void }) {
  const barKg = useSettingsStore((s) => s.barKg)
  const plates = useSettingsStore((s) => s.plates)
  const load = platesPerSide(kg, barKg, plates)
  const belowBar = kg < barKg

  return (
    <BottomSheet onClose={onClose} showCloseButton>
      {(dismiss) => (
        <div className="px-5 pb-[max(24px,calc(env(safe-area-inset-bottom,0px)-12px))] text-plum" data-testid="plates-sheet">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-plum-soft">Dischi per lato</p>
          <h2 className="font-poster text-[34px] leading-tight">{kgText(kg)} kg</h2>
          <p className="text-sm text-brown">Bilanciere {kgText(barKg)} kg</p>

          <div className="mt-3 flex justify-center overflow-hidden rounded-[22px] border-2 border-plum bg-paper px-3 shadow-[3px_3px_0_var(--color-plum)]">
            <BarSide plates={load.perSide} />
          </div>

          <p className="mt-4 text-center font-poster text-[26px] leading-tight" data-testid="plates-per-side">
            {belowBar ? 'Solo bilanciere' : formatPlates(load.perSide)}
          </p>
          <p className="text-center text-sm font-bold text-plum-soft">
            {belowBar
              ? `Il bilanciere da solo pesa già ${kgText(barKg)} kg`
              : load.perSide.length > 0
                ? 'su ogni lato del bilanciere'
                : 'Il bilanciere scarico'}
          </p>
          {load.missingKg > 0 && !belowBar && (
            <p className="mt-3 rounded-[16px] border-2 border-dashed border-plum bg-pastel-butter px-3 py-2 text-center text-sm font-semibold">
              Con i tuoi dischi arrivi a {kgText(load.loadedKg)} kg: mancano {kgText(load.missingKg)} kg
            </p>
          )}
          <p className="mt-4 text-center text-xs text-brown">Bilanciere e dischi si cambiano in Impostazioni.</p>
          <Button variant="ghost" fullWidth className="mt-4" onClick={dismiss}>
            Chiudi
          </Button>
        </div>
      )}
    </BottomSheet>
  )
}
