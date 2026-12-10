import type { ReactNode } from 'react'

/**
 * A button label that never takes a second line, so its bar never grows:
 * `main` stays whole, and `extra` ("· 2/7", "· 37 min", "· serie 3") shows
 * only when it fits beside it. When it doesn't, it wraps to a second line
 * that is cut off.
 */
export default function OneLineLabel({ main, extra }: { main: ReactNode; extra: string }) {
  return (
    <span className="flex h-[1lh] min-w-0 flex-wrap justify-center gap-x-[0.28em] overflow-hidden">
      <span className="flex items-center whitespace-nowrap">{main}</span>
      {/* Read as "Riprendi · 2/7": a space no flex layout draws */}{' '}
      <span className="whitespace-nowrap" data-testid="action-extra">
        {extra}
      </span>
    </span>
  )
}
