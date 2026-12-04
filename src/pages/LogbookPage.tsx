import { useMemo, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useLogbookStore } from '../store/useLogbookStore'
import AddClimbModal from '../components/AddClimbModal'
import NewMaxCelebration, { type Celebration } from '../components/NewMaxCelebration'
import ProjectsInProgress from '../components/ProjectsInProgress'
import { addAttempt, closeProjectInLogbook, pinnedProjects } from '../utils/projects'
import { toLocalISODate } from '../utils/dateUtils'
import type { AscentType, Climb, ClimbStyle } from '../types'
import { COLOR, posterOutline, RADIUS, SHADOW } from '../styles/tokens'
import {
  ASCENT_TONES,
  STYLE_LABELS,
  STYLE_OPTIONS,
  formatAscent,
  frenchGrade,
  gradeTone,
  maxGrade,
} from '../utils/climbGrades'

type StyleFilter = 'all' | ClimbStyle
type AscentFilter = 'all' | AscentType

const MONTH_NAMES = [
  'gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno',
  'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre',
]

export default function LogbookPage() {
  const climbs = useLogbookStore((s) => s.climbs)
  const updateClimb = useLogbookStore((s) => s.updateClimb)
  const reduceMotion = useReducedMotion()
  const [styleFilter, setStyleFilter] = useState<StyleFilter>('all')
  const [ascentFilter, setAscentFilter] = useState<AscentFilter>('all')
  const [showAdd, setShowAdd] = useState(false)
  const [editing, setEditing] = useState<Climb | null>(null)
  const [celebration, setCelebration] = useState<Celebration | null>(null)

  const sorted = useMemo(
    () => [...climbs].sort((a, b) => b.date.localeCompare(a.date)),
    [climbs],
  )

  const filtered = useMemo(
    () =>
      sorted.filter(
        (c) =>
          (styleFilter === 'all' || c.style === styleFilter) &&
          (ascentFilter === 'all' || c.ascentType === ascentFilter),
      ),
    [sorted, styleFilter, ascentFilter],
  )

  const stats = useMemo(() => {
    const now = new Date()
    const monthCount = climbs.filter((c) => {
      const d = new Date(c.date)
      return (
        d.getMonth() === now.getMonth() &&
        d.getFullYear() === now.getFullYear()
      )
    }).length
    const best = maxGrade(climbs) ?? '—'
    const flashCount = climbs.filter((c) => c.ascentType === 'flash').length
    const avg =
      climbs.length === 0
        ? 0
        : climbs.reduce((s, c) => s + c.rating, 0) / climbs.length
    return {
      monthLabel: MONTH_NAMES[now.getMonth()].toUpperCase(),
      monthCount,
      best,
      flashCount,
      avg: avg.toFixed(1),
    }
  }, [climbs])

  const groups = useMemo(() => groupByDate(filtered), [filtered])
  const projects = useMemo(() => pinnedProjects(climbs), [climbs])

  const handleAttempt = (climb: Climb) => updateClimb(climb.id, addAttempt(climb))
  const handleCloseProject = (climb: Climb) => {
    const result = closeProjectInLogbook(useLogbookStore.getState().climbs, climb.id, toLocalISODate())
    if (!result) return
    updateClimb(climb.id, result.closed)
    if (result.newMax) setCelebration({ ...result.newMax, climb: result.closed })
  }

  return (
    <motion.div
      className="px-4 pt-6 pb-6 max-w-lg mx-auto"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      <div className="flex items-end justify-between mb-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-plum-muted">
            Il tuo logbook
          </p>
          <h1
            className="text-3xl flex items-baseline gap-2"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Climbs
            <span className="text-base text-poster-red-ink">·{climbs.length}</span>
          </h1>
        </div>
        <button
          onClick={() => setShowAdd(true)}
          className="inline-flex items-center gap-1 font-bold border-[3px] border-plum px-4 py-2 text-sm cursor-pointer"
          style={{
            backgroundColor: COLOR.posterRed,
            color: COLOR.paper,
            // Small label: paper on poster-red is 3.4:1, the plum outline carries it
            textShadow: posterOutline(1, 1.5),
            borderRadius: RADIUS.btnMd,
            boxShadow: `4px 4px 0px ${COLOR.plum}, inset 0 2px 0 rgba(255,255,255,0.4)`,
          }}
        >
          + Aggiungi
        </button>
      </div>

      <div
        data-testid="logbook-stats"
        className="grid grid-cols-4 gap-0 border-[3px] border-plum p-3 mb-4"
        style={{
          backgroundColor: COLOR.paper,
          borderRadius: RADIUS.card,
          boxShadow: SHADOW.md,
        }}
      >
        <StatCell value={String(stats.monthCount)} label={stats.monthLabel} color={COLOR.posterRed} />
        <StatCell value={stats.best} label="MAX" color={COLOR.violet} testId="logbook-max" />
        <StatCell value={String(stats.flashCount)} label="FLASH" color={COLOR.tealInk} />
        <StatCell value={climbs.length === 0 ? '—' : stats.avg} label="★ AVG" color={COLOR.mustard} outlined />
      </div>

      <AnimatePresence initial={false}>
        {projects.length > 0 && (
          <motion.div
            key="projects"
            exit={{ opacity: 0, transition: { duration: reduceMotion ? 0 : 0.2 } }}
          >
            <ProjectsInProgress
              projects={projects}
              onAttempt={handleAttempt}
              onClose={handleCloseProject}
              onOpen={setEditing}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex gap-2 mb-3 overflow-x-auto no-scrollbar">
        <FilterChip
          label="Tutto"
          active={styleFilter === 'all'}
          onClick={() => setStyleFilter('all')}
          activeBg={COLOR.plum}
          activeText={COLOR.paper}
        />
        {STYLE_OPTIONS.map((opt) => (
          <FilterChip
            key={opt.value}
            label={STYLE_LABELS[opt.value]}
            active={styleFilter === opt.value}
            onClick={() => setStyleFilter(opt.value)}
            activeBg={COLOR.plum}
            activeText={COLOR.paper}
          />
        ))}
      </div>

      <div className="flex gap-2 mb-5 overflow-x-auto no-scrollbar">
        <FilterChip
          label="Tutti gli stili"
          active={ascentFilter === 'all'}
          onClick={() => setAscentFilter('all')}
          activeBg={COLOR.plum}
          activeText={COLOR.paper}
        />
        {(Object.keys(ASCENT_TONES) as AscentType[]).map((t) => {
          const tone = ASCENT_TONES[t]
          return (
            <FilterChip
              key={t}
              label={formatAscent(t)}
              active={ascentFilter === t}
              onClick={() => setAscentFilter(t)}
              activeBg={tone.border}
              activeText={COLOR.paper}
              inactiveBorder={tone.border}
              inactiveText={tone.text}
            />
          )
        })}
      </div>

      {groups.length === 0 && (
        <div className="text-center py-12">
          <MountainIcon size={40} />
          <p className="text-brown mt-2">Nessuna scalata registrata</p>
          <p className="text-xs text-plum-muted mt-1">
            Aggiungi la tua prima via dal pulsante in alto
          </p>
        </div>
      )}

      <div className="space-y-6">
        {groups.map((g) => (
          <div key={g.date}>
            <div className="flex items-center gap-3 mb-2 px-1">
              <p className="text-sm font-bold text-plum">
                {formatDateHeader(g.date)}
              </p>
              <div className="flex-1 border-t-2 border-dashed border-plum/30" />
              <p className="text-xs text-plum-muted">
                {g.climbs[0].location.split('·')[0].trim()}
              </p>
            </div>
            <div className="space-y-3">
              {g.climbs.map((c) => (
                <ClimbCard key={c.id} climb={c} onClick={() => setEditing(c)} />
              ))}
            </div>
          </div>
        ))}
      </div>

      {showAdd && (
        <AddClimbModal onClose={() => setShowAdd(false)} onNewMax={setCelebration} />
      )}
      {editing && (
        <AddClimbModal
          initial={editing}
          onClose={() => setEditing(null)}
          onNewMax={setCelebration}
        />
      )}
      <AnimatePresence>
        {celebration && (
          <NewMaxCelebration
            key={celebration.climb.id}
            celebration={celebration}
            onClose={() => setCelebration(null)}
          />
        )}
      </AnimatePresence>
    </motion.div>
  )
}

function ClimbCard({ climb, onClick }: { climb: Climb; onClick: () => void }) {
  const g = gradeTone(climb.grade)
  const a = ASCENT_TONES[climb.ascentType]
  return (
    <button
      onClick={onClick}
      className="w-full flex items-stretch border-[3px] border-plum overflow-hidden cursor-pointer text-left"
      style={{
        backgroundColor: COLOR.paper,
        borderRadius: RADIUS.card,
        boxShadow: SHADOW.md,
      }}
    >
      <div
        className="flex items-center justify-center w-16 font-timer font-bold text-lg border-r-[2px] border-plum"
        style={{ backgroundColor: g.bg, color: g.text, textShadow: posterOutline(1, 2) }}
      >
        {frenchGrade(climb.grade)}
      </div>
      <div className="flex-1 min-w-0 p-3">
        <p className="text-sm font-bold text-plum truncate">{climb.name}</p>
        <p className="text-[11px] text-brown truncate">
          <span className="font-semibold">{STYLE_LABELS[climb.style]}</span>
          {' · '}
          {climb.location}
        </p>
      </div>
      <div className="flex flex-col items-end justify-center gap-1 pr-3 py-2 shrink-0">
        <span
          className="text-[10px] font-bold uppercase tracking-wider border-[2px] px-2 py-0.5"
          style={{
            backgroundColor: a.bg,
            color: a.text,
            borderColor: a.border,
            borderRadius: RADIUS.pill,
          }}
        >
          {formatAscent(climb.ascentType, climb.attempts)}
        </span>
        <Stars value={climb.rating} />
      </div>
    </button>
  )
}

function Stars({ value }: { value: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <svg
          key={n}
          width="11"
          height="11"
          viewBox="0 0 24 24"
          fill={n <= value ? COLOR.mustard : 'none'}
          stroke={COLOR.plum}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
        </svg>
      ))}
    </div>
  )
}

function StatCell({
  value,
  label,
  color,
  testId,
  outlined = false,
}: {
  value: string
  label: string
  color: string
  testId?: string
  /** Poster outline for a light colour (gold) that can't reach 3:1 on paper by itself */
  outlined?: boolean
}) {
  return (
    <div data-testid={testId} className="flex flex-col items-center">
      <p
        className="text-2xl font-bold font-timer"
        style={{ color, textShadow: outlined ? posterOutline(1, 2) : undefined }}
      >
        {value}
      </p>
      <p className="text-[10px] uppercase tracking-wider text-plum-muted mt-0.5">
        {label}
      </p>
    </div>
  )
}

function FilterChip({
  label,
  active,
  onClick,
  activeBg,
  activeText,
  inactiveBorder = COLOR.plum,
  inactiveText = COLOR.plum,
}: {
  label: string
  active: boolean
  onClick: () => void
  activeBg: string
  activeText: string
  inactiveBorder?: string
  inactiveText?: string
}) {
  return (
    <button
      onClick={onClick}
      className="shrink-0 px-3 py-1.5 text-xs font-bold border-[2px] cursor-pointer"
      style={{
        backgroundColor: active ? activeBg : 'transparent',
        color: active ? activeText : inactiveText,
        borderColor: active ? COLOR.plum : inactiveBorder,
        borderRadius: RADIUS.pill,
        boxShadow: active ? SHADOW.xs : 'none',
        backgroundClip: 'padding-box',
      }}
    >
      {label}
    </button>
  )
}

function MountainIcon({ size = 20, color = COLOR.plumMuted }: { size?: number; color?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="mx-auto"
    >
      <path d="M3 20l5-9 4 6 3-4 6 7z" />
    </svg>
  )
}

function groupByDate(climbs: Climb[]): { date: string; climbs: Climb[] }[] {
  const map = new Map<string, Climb[]>()
  for (const c of climbs) {
    const arr = map.get(c.date) ?? []
    arr.push(c)
    map.set(c.date, arr)
  }
  return Array.from(map.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([date, climbs]) => ({ date, climbs }))
}

function formatDateHeader(iso: string): string {
  const d = new Date(iso)
  const day = d.getDate()
  const month = MONTH_NAMES[d.getMonth()]
  return `${day} ${month}`
}
