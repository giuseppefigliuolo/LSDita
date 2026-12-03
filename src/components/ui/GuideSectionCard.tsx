import type { GuideSection } from '../../types'
import { alpha, COLOR, RADIUS, SHADOW } from '../../styles/tokens'

const STEP_COLORS = [COLOR.teal, COLOR.posterRed, COLOR.mustard, COLOR.violet, COLOR.green, COLOR.posterRed]

export default function GuideSectionCard({
  section,
  step
}: {
  section: GuideSection
  /** 0-based step number; renders a numbered tile when set */
  step?: number
}) {
  return (
    <div
      className="px-4 py-3.5 border-[2.5px] border-plum"
      style={{
        borderRadius: RADIUS.card,
        backgroundColor: COLOR.paper,
        boxShadow: SHADOW.sm
      }}
    >
      <div className="flex items-center gap-3">
        {step != null && (
          <div
            className="flex items-center justify-center w-8 h-8 shrink-0 border-[2px] border-plum"
            style={{
              backgroundColor: STEP_COLORS[step % STEP_COLORS.length],
              borderRadius: RADIUS.btnSm,
              boxShadow: SHADOW.xxs
            }}
          >
            <span
              className="text-sm font-bold font-timer text-paper"
              style={{ textShadow: `0 1px 2px ${alpha(COLOR.plum, 60)}` }}
            >
              {step + 1}
            </span>
          </div>
        )}
        <h3 className="flex-1 min-w-0 text-sm font-bold text-plum leading-snug">
          {section.title}
        </h3>
        {section.duration && (
          <span
            className="shrink-0 text-[11px] font-bold font-timer px-2.5 py-0.5 border-[1.5px]"
            style={{
              borderColor: COLOR.plum,
              borderRadius: RADIUS.pill,
              color: COLOR.plum
            }}
          >
            {section.duration}
          </span>
        )}
      </div>

      {section.body && (
        <p className="text-sm text-plum leading-relaxed mt-2">{section.body}</p>
      )}

      {section.items && section.items.length > 0 && (
        <ul className="mt-2 space-y-1.5">
          {section.items.map((item) => (
            <li key={item} className="flex gap-2.5 text-sm text-plum leading-relaxed">
              <span
                className="mt-[0.55em] w-1.5 h-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: COLOR.posterRed }}
                aria-hidden
              />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
