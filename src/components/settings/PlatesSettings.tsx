import { useSettingsStore } from '../../store/useSettingsStore'
import { BAR_CHOICES, PLATE_CHOICES } from '../../utils/plates'
import { kgText } from '../../utils/plates'
import Card from '../ui/Card'

function Chip({ on, onClick, children, label }: { on: boolean; onClick: () => void; children: string; label: string }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={on}
      aria-label={label}
      onClick={onClick}
      className={`min-w-[52px] cursor-pointer rounded-full border-2 border-line px-3 py-1.5 font-mono text-sm font-bold transition-[translate,box-shadow] duration-100 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet ${
        on ? '-translate-y-px bg-mustard shadow-[2px_2px_0_var(--color-shadow)]' : 'bg-surface text-ink-muted line-through decoration-2'
      }`}
    >
      {children}
    </button>
  )
}

/** "Bilanciere e dischi": what the plate calculator ("Dischi" in the set log) can use */
export default function PlatesSettings() {
  const barKg = useSettingsStore((s) => s.barKg)
  const plates = useSettingsStore((s) => s.plates)
  const setBarKg = useSettingsStore((s) => s.setBarKg)
  const togglePlate = useSettingsStore((s) => s.togglePlate)

  return (
    <Card>
      <div data-testid="plates-settings">
        <p className="text-sm font-medium text-ink">Bilanciere</p>
        <p className="mb-2 text-xs text-brown">Il peso del bilanciere scarico</p>
        <div role="radiogroup" aria-label="Bilanciere" className="mb-4 flex flex-wrap gap-2">
          {BAR_CHOICES.map((kg) => (
            <button
              key={kg}
              type="button"
              role="radio"
              aria-checked={barKg === kg}
              onClick={() => setBarKg(kg)}
              className={`min-w-[64px] cursor-pointer rounded-full border-2 border-line px-3 py-1.5 font-mono text-sm font-bold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet ${
                barKg === kg ? 'bg-poster-red text-on-accent shadow-[2px_2px_0_var(--color-shadow)]' : 'bg-surface'
              }`}
            >
              {kg} kg
            </button>
          ))}
        </div>
        <p className="text-sm font-medium text-ink">Dischi della palestra</p>
        <p className="mb-2 text-xs text-brown">Tocca per togliere quelli che non ci sono</p>
        <div className="flex flex-wrap gap-2">
          {PLATE_CHOICES.map((kg) => (
            <Chip key={kg} on={plates.includes(kg)} onClick={() => togglePlate(kg)} label={`Disco da ${kgText(kg)} kg`}>
              {kgText(kg)}
            </Chip>
          ))}
        </div>
      </div>
    </Card>
  )
}
