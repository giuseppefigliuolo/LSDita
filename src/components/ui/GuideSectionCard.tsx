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
      className="px-4 py-3.5 border-[2.5px] border-line"
      style={{
        borderRadius: RADIUS.card,
        backgroundColor: COLOR.surface,
        boxShadow: SHADOW.sm
      }}
    >
      <div className="flex items-center gap-3">
        {step != null && (
          <div
            className="fill-scope flex items-center justify-center w-8 h-8 shrink-0 border-[2px] border-line"
            style={{
              backgroundColor: STEP_COLORS[step % STEP_COLORS.length],
              borderRadius: RADIUS.btnSm,
              boxShadow: SHADOW.xxs
            }}
          >
            <span
              className="text-sm font-bold font-timer text-on-plum"
              // Paper with a soft shadow by day; at night the number turns dark on the bright fill and the shadow goes
              style={{ textShadow: `0 1px 2px color-mix(in srgb, transparent calc(100% * var(--night, 0)), ${alpha(COLOR.shadow, 60)})` }}
            >
              {step + 1}
            </span>
          </div>
        )}
        <h3 className="flex-1 min-w-0 text-sm font-bold text-ink leading-snug">
          {section.title}
        </h3>
        {section.duration && (
          <span
            className="shrink-0 text-[11px] font-bold font-timer px-2.5 py-0.5 border-[1.5px]"
            style={{
              borderColor: COLOR.line,
              borderRadius: RADIUS.pill,
              color: COLOR.ink
            }}
          >
            {section.duration}
          </span>
        )}
      </div>

      {section.body && (
        <p className="text-sm text-ink leading-relaxed mt-2">{section.body}</p>
      )}

      {section.items && section.items.length > 0 && (
        <ul className="mt-2 space-y-1.5">
          {section.items.map((item) => (
            <li key={item} className="flex gap-2.5 text-sm text-ink leading-relaxed">
              <span
                className="fill-scope mt-[0.55em] w-1.5 h-1.5 shrink-0 rounded-full"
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
