import type { ReactNode } from 'react'

export default function SettingsSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-ink-muted mb-3">
        {title}
      </h2>
      {children}
    </section>
  )
}
