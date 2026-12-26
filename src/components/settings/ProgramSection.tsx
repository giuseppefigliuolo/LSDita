import { useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { DEFAULT_PROGRAM, PT_DEFAULT_PROGRAM, useSettingsStore } from '../../store/useSettingsStore'
import { getProgramOptions, prepareProgram, programOptions } from '../../utils/getProgram'
import { allowedProgram, isProgramAllowed, programAccess } from '../../utils/programAccess'
import { useAssignedProgramsStore } from '../../store/useAssignedProgramsStore'
import { validateProgramJson } from '../../utils/validateProgram'
import { readFileAsText } from '../../utils/readFile'
import Card from '../ui/Card'
import Button from '../ui/Button'
import FeedbackBanner, { type Feedback } from './FeedbackBanner'
import { COLOR, RADIUS, SHADOW } from '../../styles/tokens'
import { TONES } from '../../styles/tones'
import type { ProgramId } from '../../types'
import type { ReactNode } from 'react'

function RadioCard({
  selected,
  loading = false,
  onSelect,
  children
}: {
  selected: boolean
  /** Its program is on its way: the current one stays selected until it's here */
  loading?: boolean
  onSelect: () => void
  children: ReactNode
}) {
  return (
    <Card onClick={onSelect} className={selected ? 'ring-2 ring-poster-red bg-poster-red/5' : ''}>
      <div className="flex items-center gap-3" aria-busy={loading || undefined}>
        <div
          className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
            selected ? 'border-poster-red' : 'border-line'
          }`}
        >
          {selected && <div className="w-2.5 h-2.5 rounded-full bg-poster-red" />}
        </div>
        <div className="flex-1 min-w-0">{children}</div>
        {loading && (
          // Late, so a program that loads at once (they're precached) shows nothing
          <motion.span
            className="shrink-0 text-xs font-bold text-brown"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.25 }}
          >
            Carico…
          </motion.span>
        )}
      </div>
    </Card>
  )
}

function UploadIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={COLOR.line} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
      <polyline points="17 8 12 3 7 8" />
      <line x1="12" y1="3" x2="12" y2="15" />
    </svg>
  )
}

/** Built-in programs, the uploaded custom one, and the JSON upload box */
export default function ProgramSection() {
  const selectedProgram = useSettingsStore((s) => s.selectedProgram)
  const ptMode = useSettingsStore((s) => s.ptMode)
  const customProgram = useSettingsStore((s) => s.customProgram)
  const setSelectedProgram = useSettingsStore((s) => s.setSelectedProgram)
  const setCustomProgram = useSettingsStore((s) => s.setCustomProgram)
  const setCurrentWeek = useSettingsStore((s) => s.setCurrentWeek)
  // The account's programs only, when it has some assigned
  const access = programAccess(useAssignedProgramsStore((s) => s.programs))
  const inputRef = useRef<HTMLInputElement>(null)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [loading, setLoading] = useState<ProgramId | null>(null)
  /** The last program tapped: a slower one that arrives later doesn't win */
  const requested = useRef<ProgramId | null>(null)

  /** Each program is its own chunk: switch once it's loaded, so the current one stays on screen meanwhile */
  async function selectProgram(id: ProgramId) {
    requested.current = id
    setLoading(id)
    try {
      await prepareProgram(id)
    } catch {
      if (requested.current !== id) return
      setLoading(null)
      setFeedback({
        kind: 'error',
        title: 'Programma non disponibile',
        message: 'Non riesco a caricarlo: controlla la connessione e riprova.'
      })
      return
    }
    if (requested.current !== id) return
    setLoading(null)
    setSelectedProgram(id)
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    let json: string
    try {
      json = await readFileAsText(file)
    } catch {
      setFeedback({ kind: 'error', title: 'JSON non valido', message: 'Impossibile leggere il file selezionato.' })
      return
    }
    const result = validateProgramJson(json)
    if (!result.ok) {
      setFeedback({ kind: 'error', title: 'JSON non valido', message: result.error })
      return
    }
    // Wins over a built-in program still loading
    requested.current = 'custom'
    setLoading(null)
    setCustomProgram(result.program)
    setSelectedProgram('custom')
    setCurrentWeek(null)
    setFeedback({
      kind: 'success',
      title: 'Programma caricato!',
      message: (
        <>
          <span className="font-semibold">{result.program.name}</span> ·{' '}
          {result.program.durationWeeks} settimane. Ora è il programma attivo.
        </>
      )
    })
  }

  async function handleRemove() {
    // Without the upload the selection falls back to the default program: load it first
    if (selectedProgram === 'custom') {
      const wanted = ptMode ? PT_DEFAULT_PROGRAM : DEFAULT_PROGRAM
      const fallback = allowedProgram(access, wanted, ptMode, programOptions.map((o) => o.id))
      await prepareProgram(fallback).catch(() => {})
      setSelectedProgram(fallback)
    }
    setCustomProgram(null)
    setFeedback(null)
  }

  return (
    <div className="space-y-2">
      {getProgramOptions(ptMode).filter((opt) => isProgramAllowed(access, opt.id)).map((opt) => (
        <RadioCard
          key={opt.id}
          selected={selectedProgram === opt.id}
          loading={loading === opt.id}
          onSelect={() => void selectProgram(opt.id)}
        >
          <p className="text-sm font-medium text-ink">{opt.label}</p>
          <p className="text-xs text-brown">{opt.description}</p>
        </RadioCard>
      ))}

      {customProgram && (
        <RadioCard
          selected={selectedProgram === 'custom'}
          onSelect={() => void selectProgram('custom')}
        >
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-sm font-medium text-ink truncate">{customProgram.name}</p>
            <span
              className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 border-[2px]"
              style={{
                color: COLOR.ink,
                backgroundColor: TONES.violet.soft,
                borderColor: COLOR.line,
                borderRadius: RADIUS.pill,
                boxShadow: SHADOW.xxs
              }}
            >
              Custom
            </span>
          </div>
          <p className="text-xs text-brown">
            {customProgram.durationWeeks} settimane · caricato dal dispositivo
          </p>
        </RadioCard>
      )}

      <motion.div
        className="p-4 border-[3px] border-dashed w-full text-left"
        style={{ borderColor: COLOR.line, borderRadius: RADIUS.blob, backgroundColor: COLOR.surface }}
        initial={false}
      >
        <div className="flex items-start gap-3">
          <div
            className="w-10 h-10 flex items-center justify-center shrink-0 border-[2.5px]"
            style={{
              borderColor: COLOR.line,
              backgroundColor: TONES.secondary.soft,
              borderRadius: RADIUS.blob,
              boxShadow: SHADOW.xs
            }}
            aria-hidden
          >
            <UploadIcon />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-ink">Carica un programma</p>
            <p className="text-xs text-brown mb-3">
              Importa un file JSON dal tuo dispositivo. Verrà validato prima dell'uso.
            </p>
            <div className="flex items-center gap-2 flex-wrap">
              <Button variant="secondary" size="sm" onClick={() => inputRef.current?.click()}>
                {customProgram ? 'Sostituisci JSON' : 'Scegli JSON'}
              </Button>
              {customProgram && (
                <Button variant="ghost" size="sm" onClick={handleRemove}>
                  Rimuovi
                </Button>
              )}
            </div>
          </div>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={handleFileChange}
        />
      </motion.div>

      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
    </div>
  )
}
