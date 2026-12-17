import { useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import Button from './ui/Button'
import BottomSheet from './ui/BottomSheet'
import {
  DateInput,
  DigitsInput,
  FieldBlock,
  SelectInput,
  TextArea,
  TextInput,
} from './ui/FormFields'
import type { AscentType, Climb, ClimbStyle } from '../types'
import type { Crag } from '../utils/crags'
import { COLOR, RADIUS, SHADOW } from '../styles/tokens'
import { TONES } from '../styles/tones'
import { useLogbookStore } from '../store/useLogbookStore'
import { toLocalISODate } from '../utils/dateUtils'
import {
  ASCENT_OPTIONS,
  FRENCH_GRADES,
  STYLE_OPTIONS,
  frenchGrade,
  newMaxAfterSave,
} from '../utils/climbGrades'
import type { Celebration } from './NewMaxCelebration'
import { useHoldUpdates } from '../store/useUpdateHoldStore'
import { cragKey, cragOfDay, recentCrags } from '../utils/crags'

interface Props {
  initial?: Climb
  onClose: () => void
  /** Called once the sheet has closed, when the save beat the max */
  onNewMax?: (celebration: Celebration) => void
}

export default function AddClimbModal({ initial, onClose, onNewMax }: Props) {
  // A half-filled climb would be lost if an app update reloaded the page
  useHoldUpdates()
  const addClimb = useLogbookStore((s) => s.addClimb)
  const updateClimb = useLogbookStore((s) => s.updateClimb)
  const deleteClimb = useLogbookStore((s) => s.deleteClimb)
  const celebration = useRef<Celebration | null>(null)
  const climbs = useLogbookStore((s) => s.climbs)
  const crags = useMemo(() => recentCrags(climbs), [climbs])

  const today = toLocalISODate()
  const [name, setName] = useState(initial?.name ?? '')
  const [grade, setGrade] = useState<string>(initial ? frenchGrade(initial.grade) : '6a')
  const [style, setStyle] = useState<ClimbStyle>(initial?.style ?? 'sport')
  const [ascentType, setAscentType] = useState<AscentType>(
    initial?.ascentType ?? 'flash',
  )
  const [attempts, setAttempts] = useState<string>(String(initial?.attempts ?? 2))
  // A new climb starts at the crag of today's last climb: same day, same crag
  const [location, setLocation] = useState(
    () => initial?.location ?? cragOfDay(climbs, today),
  )
  const [date, setDate] = useState(initial?.date ?? today)
  const [rating, setRating] = useState<1 | 2 | 3 | 4 | 5>(initial?.rating ?? 4)
  const [notes, setNotes] = useState(initial?.notes ?? '')
  const [pinned, setPinned] = useState(initial?.pinned === true)

  // An off-scale grade from old data stays selectable instead of being replaced
  const grades: readonly string[] = (FRENCH_GRADES as readonly string[]).includes(grade)
    ? FRENCH_GRADES
    : [grade, ...FRENCH_GRADES]

  const canSave = name.trim() !== '' && location.trim() !== ''
  const needsAttempts = ascentType === 'redpoint' || ascentType === 'project'

  const handleSave = (dismiss: () => void) => {
    if (!canSave) return
    const payload: Climb = {
      id: initial?.id ?? crypto.randomUUID(),
      date,
      name: name.trim(),
      grade,
      style,
      ascentType,
      attempts: needsAttempts ? Math.max(1, parseInt(attempts, 10) || 1) : undefined,
      location: location.trim(),
      rating,
      notes: notes.trim() === '' ? undefined : notes.trim(),
      // Only a project can be followed; turning it into a send drops the pin
      pinned: ascentType === 'project' && pinned ? true : undefined,
    }
    const newMax = newMaxAfterSave(useLogbookStore.getState().climbs, payload)
    if (newMax) celebration.current = { ...newMax, climb: payload }
    if (initial) updateClimb(initial.id, payload)
    else addClimb(payload)
    dismiss()
  }

  const handleDelete = (dismiss: () => void) => {
    if (!initial) return
    deleteClimb(initial.id)
    dismiss()
  }

  return (
    <BottomSheet
      onClose={() => {
        onClose()
        if (celebration.current) onNewMax?.(celebration.current)
      }}
    >
      {(dismiss) => (
          <div className="px-5 pb-8">
            <h2
              className="text-lg font-bold text-ink text-center mb-1"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {initial ? 'Modifica scalata' : 'Aggiungi scalata'}
            </h2>
            <p className="text-xs text-brown text-center mb-5">
              Segna una via nel logbook
            </p>

            <FieldBlock label="Nome via" tone="primary">
              <TextInput
                tone="primary"
                value={name}
                onChange={setName}
                placeholder="es. Luna Nascente"
              />
            </FieldBlock>

            <div className="grid grid-cols-2 gap-3">
              <FieldBlock label="Grado" tone="accent">
                <SelectInput
                  tone="accent"
                  value={grade}
                  onChange={(v) => setGrade(v)}
                  options={grades.map((g) => ({ value: g, label: g }))}
                />
              </FieldBlock>
              <FieldBlock label="Stile" tone="secondary">
                <SelectInput
                  tone="secondary"
                  value={style}
                  onChange={(v) => setStyle(v as ClimbStyle)}
                  options={STYLE_OPTIONS}
                />
              </FieldBlock>
            </div>

            <FieldBlock label="Tipo di salita" tone="violet">
              <div className="grid grid-cols-4 gap-2">
                {ASCENT_OPTIONS.map((opt) => {
                  const active = ascentType === opt.value
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setAscentType(opt.value)}
                      className="border-[2px] border-line px-2 py-2 text-xs font-bold cursor-pointer"
                      style={{
                        backgroundColor: active ? TONES.violet.ring : TONES.violet.soft,
                        color: active ? COLOR.onAccent : TONES.violet.label,
                        borderRadius: RADIUS.btnSm,
                        boxShadow: active ? SHADOW.pressed : SHADOW.xs,
                      }}
                    >
                      {opt.label}
                    </button>
                  )
                })}
              </div>
            </FieldBlock>

            {needsAttempts && (
              <FieldBlock label="Tentativi" tone="coral">
                <DigitsInput
                  tone="coral"
                  value={attempts}
                  onChange={setAttempts}
                  onBlur={() =>
                    setAttempts((a) => String(Math.max(1, parseInt(a, 10) || 1)))
                  }
                />
              </FieldBlock>
            )}

            {ascentType === 'project' && (
              <PinToggle enabled={pinned} onToggle={() => setPinned((p) => !p)} />
            )}

            <FieldBlock label="Luogo" tone="green">
              <TextInput
                tone="green"
                value={location}
                onChange={setLocation}
                placeholder="es. Finale Ligure · Rocca di Corno"
              />
            </FieldBlock>
            {crags.length > 0 && (
              <CragChips
                crags={crags}
                activeKey={cragKey(location)}
                onPick={setLocation}
              />
            )}

            <FieldBlock label="Data" tone="secondary">
              <DateInput
                tone="secondary"
                value={date}
                onChange={setDate}
              />
            </FieldBlock>

            <FieldBlock label="Rating" tone="accent">
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((n) => {
                  const active = n <= rating
                  return (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setRating(n as 1 | 2 | 3 | 4 | 5)}
                      className="w-10 h-10 flex items-center justify-center border-[2px] border-line cursor-pointer"
                      style={{
                        backgroundColor: active ? TONES.accent.ring : TONES.accent.soft,
                        borderRadius: RADIUS.btnSm,
                        boxShadow: SHADOW.xs,
                      }}
                    >
                      <svg width="18" height="18" viewBox="0 0 24 24" fill={active ? COLOR.ink : 'none'} stroke={COLOR.line} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                      </svg>
                    </button>
                  )
                })}
              </div>
            </FieldBlock>

            <FieldBlock label="Note" tone="violet">
              <TextArea
                tone="violet"
                value={notes}
                onChange={setNotes}
              />
            </FieldBlock>

            <div className="flex flex-col gap-2 mt-4">
              <Button
                variant="primary"
                size="lg"
                fullWidth
                onClick={() => handleSave(dismiss)}
                disabled={!canSave}
              >
                {initial ? 'Salva modifiche' : 'Aggiungi al logbook'}
              </Button>
              {initial && (
                <Button variant="danger" size="md" fullWidth onClick={() => handleDelete(dismiss)}>
                  Elimina
                </Button>
              )}
              <Button variant="ghost" size="md" fullWidth onClick={dismiss}>
                Annulla
              </Button>
            </div>
          </div>
      )}
    </BottomSheet>
  )
}

/** The latest crags, sectors merged: a tap writes the crag in "Luogo" */
function CragChips({
  crags,
  activeKey,
  onPick,
}: {
  crags: Crag[]
  activeKey: string
  onPick: (name: string) => void
}) {
  return (
    <div className="-mt-1 mb-3 flex flex-wrap gap-2" role="group" aria-label="Falesie recenti">
      {crags.map((crag) => {
        const active = crag.key === activeKey
        return (
          <button
            key={crag.key}
            type="button"
            aria-pressed={active}
            onClick={() => onPick(crag.name)}
            className="min-h-[36px] border-[2px] border-line px-3 py-1.5 text-xs font-bold cursor-pointer focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet"
            style={{
              backgroundColor: active ? COLOR.greenInk : TONES.green.soft,
              color: active ? COLOR.onAccent : TONES.green.label,
              borderRadius: RADIUS.btnSm,
              boxShadow: active ? SHADOW.pressed : SHADOW.xs,
            }}
          >
            {crag.name}
          </button>
        )
      })}
    </div>
  )
}

/** Opt-in: the project shows up in "Progetti in corso" at the top of the logbook */
function PinToggle({ enabled, onToggle }: { enabled: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      onClick={onToggle}
      className="w-full flex items-center gap-3 mb-3 border-[2px] border-line px-3 py-2.5 text-left cursor-pointer focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet"
      style={{
        backgroundColor: TONES.primary.soft,
        borderRadius: RADIUS.btnSm,
        boxShadow: SHADOW.xs,
      }}
    >
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-bold text-ink">Segui in Progetti in corso</span>
        <span className="block text-xs text-brown">
          In cima al logbook, con +1 tentativo e Chiusa!
        </span>
      </span>
      <span
        aria-hidden
        className={`relative shrink-0 w-11 h-6 rounded-full border-[2px] border-line ${
          enabled ? 'bg-poster-red' : 'bg-plum-muted'
        }`}
      >
        <motion.span
          className="absolute top-[1px] w-[18px] h-[18px] rounded-full bg-surface border-[1.5px] border-line"
          initial={false}
          animate={{ left: enabled ? 20 : 1 }}
          transition={{ type: 'spring', stiffness: 500, damping: 30 }}
        />
      </span>
    </button>
  )
}
