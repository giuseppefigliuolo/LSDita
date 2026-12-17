import type { ReactNode } from 'react'

interface PageTitleProps {
  /** Mono label over the title, as the Home's cards have */
  eyebrow: string
  children: ReactNode
  /** Under the title, one short line */
  subtitle?: string
  /** On the title's right (a button) */
  action?: ReactNode
}

/**
 * Top of a tab page in the Home's type: mono eyebrow, Shrikhand title,
 * soft subtitle.
 */
export default function PageTitle({ eyebrow, children, subtitle, action }: PageTitleProps) {
  return (
    <header className="mb-6">
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-ink-muted">{eyebrow}</p>
          <h1 className="mt-1 font-poster text-[30px] leading-[1.1] text-ink narrow:text-[26px]">{children}</h1>
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      {subtitle && <p className="mt-1.5 text-[13px] font-semibold leading-snug text-ink-soft">{subtitle}</p>}
    </header>
  )
}
