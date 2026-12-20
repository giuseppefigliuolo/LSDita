import type { ReactNode } from 'react'

/** A card of the exercise preview: an eyebrow over a few lines */
export default function InfoCard({
  eyebrow,
  className,
  testId,
  children,
}: {
  eyebrow: string
  className: string
  testId?: string
  children: ReactNode
}) {
  return (
    <div
      data-testid={testId}
      className={`rounded-[20px] border-2 border-line px-4 py-3 text-sm leading-snug shadow-[3px_3px_0_var(--color-shadow)] ${className}`}
    >
      <p className="mb-1 font-mono text-[11px] font-bold uppercase tracking-[0.12em]">{eyebrow}</p>
      {children}
    </div>
  )
}
