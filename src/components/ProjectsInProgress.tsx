import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import type { Climb } from '../types'
import { COLOR, posterOutline, RADIUS, SHADOW } from '../styles/tokens'
import { TONES } from '../styles/tones'
import { frenchGrade, gradeTone } from '../utils/climbGrades'

interface Props {
  /** The pinned projects, already filtered (see pinnedProjects) */
  projects: Climb[]
  onAttempt: (climb: Climb) => void
  onClose: (climb: Climb) => void
  onOpen: (climb: Climb) => void
}

/**
 * "Progetti in corso": the projects the user chose to follow, with the two
 * things you do at the crag: count one more go, or mark the send.
 */
export default function ProjectsInProgress({ projects, onAttempt, onClose, onOpen }: Props) {
  const reduce = useReducedMotion()
  return (
    <section data-testid="projects-in-progress" aria-labelledby="projects-heading" className="mb-5">
      <div className="flex items-baseline gap-2 mb-2 px-1">
        <h2
          id="projects-heading"
          className="text-lg text-ink"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Progetti in corso
        </h2>
        <span className="text-sm font-bold text-poster-red-ink">·{projects.length}</span>
      </div>
      <ul className="space-y-3">
        <AnimatePresence initial={false}>
          {projects.map((p) => (
            <motion.li
              key={p.id}
              layout={!reduce}
              initial={reduce ? false : { opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduce ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, scale: 0.92, transition: { duration: 0.2 } }}
            >
              <ProjectCard
                climb={p}
                reduce={!!reduce}
                onAttempt={() => onAttempt(p)}
                onClose={() => onClose(p)}
                onOpen={() => onOpen(p)}
              />
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </section>
  )
}

function ProjectCard({
  climb,
  reduce,
  onAttempt,
  onClose,
  onOpen,
}: {
  climb: Climb
  reduce: boolean
  onAttempt: () => void
  onClose: () => void
  onOpen: () => void
}) {
  const g = gradeTone(climb.grade)
  const attempts = climb.attempts ?? 0
  return (
    <div
      data-testid="project-card"
      className="flex items-stretch border-[3px] border-line overflow-hidden"
      style={{ backgroundColor: COLOR.surface, borderRadius: RADIUS.card, boxShadow: SHADOW.md }}
    >
      <div
        className="flex items-center justify-center w-14 shrink-0 font-timer font-bold text-lg border-r-[2px] border-line"
        style={{ backgroundColor: g.bg, color: g.text, textShadow: posterOutline(1, 2) }}
      >
        {frenchGrade(climb.grade)}
      </div>
      <div className="flex-1 min-w-0 p-3">
        <div className="flex items-start gap-2 mb-2.5">
          <button
            type="button"
            onClick={onOpen}
            className="flex-1 min-w-0 text-left cursor-pointer"
            aria-label={`Modifica ${climb.name}`}
          >
            <p className="text-sm font-bold text-ink truncate">{climb.name}</p>
            <p className="text-[11px] text-brown truncate">{climb.location}</p>
          </button>
          <div className="shrink-0 flex flex-col items-end leading-none" aria-live="polite">
            <motion.span
              key={attempts}
              data-testid="project-attempts"
              className="text-2xl font-bold font-timer text-poster-red-ink"
              initial={reduce ? false : { scale: 1.7, rotate: -10 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 520, damping: 16 }}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {attempts}
            </motion.span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-ink-muted mt-1">
              {attempts === 1 ? 'tentativo' : 'tentativi'}
            </span>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <motion.button
            type="button"
            onClick={onAttempt}
            whileTap={reduce ? undefined : { scale: 0.94 }}
            className="min-h-11 px-2 text-sm font-bold text-ink border-[2px] border-line cursor-pointer focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet"
            style={{ backgroundColor: TONES.accent.soft, borderRadius: RADIUS.btnSm, boxShadow: SHADOW.xs }}
          >
            +1 tentativo
          </motion.button>
          <motion.button
            type="button"
            onClick={onClose}
            whileTap={reduce ? undefined : { scale: 0.94 }}
            className="fill-scope min-h-11 px-2 text-[15px] font-bold border-[2px] border-line cursor-pointer focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-violet"
            style={{
              backgroundColor: COLOR.green,
              color: COLOR.onPlum,
              // Paper on green alone is under 4.5:1: the plum outline carries it
              textShadow: posterOutline(1, 1.5),
              borderRadius: RADIUS.btnSm,
              boxShadow: SHADOW.xs,
            }}
          >
            Chiusa!
          </motion.button>
        </div>
      </div>
    </div>
  )
}
