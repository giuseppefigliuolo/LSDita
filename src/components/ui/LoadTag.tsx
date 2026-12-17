import type { LoadTag as LoadTagModel } from '../../utils/loadTag'
import { LOAD_TAG_TONES } from '../../styles/tones'

interface LoadTagProps {
  tag: LoadTagModel
  /**
   * lg: exercise preview. md: runner, while you set the pulley (countdown,
   * rests); on short screens it lays out in one row. sm: one line, during the
   * hang or under the reps number.
   */
  size?: 'lg' | 'md' | 'sm'
}

/** Long free-text weights ("22 kg un manubrio (combinato…)") drop a size and wrap */
const isLong = (value: string) => value.length > 12

/**
 * "Quanto tolgo?": the hangboard load as a poster tag. A coloured label on
 * the top edge (TOGLI, ZAVORRA, PESO CORPOREO…), the kilos big in Space Mono,
 * total and % of CR small underneath.
 */
export default function LoadTag({ tag, size = 'md' }: LoadTagProps) {
  const tone = LOAD_TAG_TONES[tag.kind]
  const long = isLong(tag.value)
  // A missing CR is a gap to fill: dashed, like an empty field
  const border = tag.kind === 'missing' ? 'border-dashed' : 'border-solid'

  const label = (
    <span
      className={`inline-block whitespace-nowrap rounded-full border-2 border-line font-mono font-bold uppercase leading-none tracking-[0.14em] ${
        size === 'lg' ? 'px-2.5 py-[5px] text-[11px]' : 'px-2 py-1 text-[10px]'
      }`}
      style={{ backgroundColor: tone.label, color: tone.labelText }}
    >
      {tag.label}
    </span>
  )

  if (size === 'sm') {
    return (
      <p
        data-testid="load-tag"
        data-kind={tag.kind}
        className={`inline-flex max-w-full items-center gap-2 border-2 border-line py-1 pr-3.5 pl-1 shadow-[3px_3px_0_var(--color-shadow)] ${border} ${
          long ? 'rounded-[18px]' : 'rounded-full'
        }`}
        style={{ backgroundColor: tone.fill }}
      >
        <span className="sr-only">{tag.spoken}</span>
        {/* `contents` keeps the label and the value laid out by the pill */}
        <span aria-hidden="true" className="contents">
          {label}
          <span
            className={`min-w-0 font-mono font-bold leading-tight ${long ? 'line-clamp-2 text-[13px]' : 'truncate text-[15px]'}`}
            style={{ color: tone.value }}
          >
            {tag.value}
          </span>
        </span>
      </p>
    )
  }

  const lg = size === 'lg'
  // md on a short screen (max-height 740px, like the side marker): one row, label inline.
  // Written out in full so Tailwind finds the classes.
  const valueSize = lg
    ? long ? 'text-[22px]' : 'text-[40px]'
    : long ? 'text-[17px] short:text-[15px]' : 'text-[30px] short:text-[24px]'

  return (
    <div
      data-testid="load-tag"
      data-kind={tag.kind}
      // The label sits on the top edge, half outside: the margin keeps it in the box
      className={`relative mt-3 inline-flex max-w-full flex-col border-line ${border} ${
        lg
          ? 'min-w-[200px] rounded-[22px] border-[2.5px] px-4 pt-5 pb-3 shadow-[4px_4px_0_var(--color-shadow)]'
          : 'min-w-[184px] rounded-[18px] border-2 px-4 pt-4 pb-2 shadow-[3px_3px_0_var(--color-shadow)] short:mt-0 short:min-w-0 short:flex-row short:items-center short:gap-2.5 short:py-1.5 short:pl-1.5 short:pr-3.5'
      }`}
      style={{ backgroundColor: tone.fill }}
    >
      <span className="sr-only">{tag.spoken}</span>
      <span aria-hidden="true" className={`absolute -top-3 left-3 ${lg ? '' : 'short:static short:shrink-0'}`}>
        {label}
      </span>
      <span
        aria-hidden="true"
        className={`font-mono font-bold leading-[1.05] tabular-nums ${valueSize} ${
          long ? '[text-wrap:balance]' : 'whitespace-nowrap'
        }`}
        style={{ color: tone.value }}
      >
        {tag.value}
      </span>
      {tag.detail && (
        <span
          aria-hidden="true"
          className={`mt-0.5 font-mono font-bold leading-snug text-ink-soft ${
            lg ? 'text-xs' : 'text-[11px] short:mt-0 short:flex short:min-w-0 short:flex-col short:leading-tight'
          }`}
        >
          {tag.detail.map((part, i) => (
            <span key={part}>
              {i > 0 && <span className={lg ? '' : 'short:hidden'}> · </span>}
              {part}
            </span>
          ))}
        </span>
      )}
    </div>
  )
}
