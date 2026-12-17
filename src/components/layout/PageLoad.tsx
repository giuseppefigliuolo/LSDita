import { Component, Suspense, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'
import Button from '../ui/Button'

/** The room a page takes while it can't show yet: cream, its message in the middle */
export function PageStatus({ children }: { children: ReactNode }) {
  return (
    <div role="status" className="flex min-h-[70dvh] flex-col items-center justify-center gap-4 bg-cream px-8 text-center text-plum">
      {children}
    </div>
  )
}

/** "Carico la pagina…", faded in late so a quick load (the usual one, from the phone's copy) doesn't flash */
export function PageLoad({ label = 'Carico la pagina…' }: { label?: string }) {
  return (
    <PageStatus>
      <motion.p
        className="font-mono text-xs font-bold uppercase tracking-[0.14em]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.3, duration: 0.2 }}
      >
        {label}
      </motion.p>
    </PageStatus>
  )
}

/**
 * Every page but the Home is a chunk of its own, downloaded the first time
 * it opens (the service worker keeps them all on the phone for offline use).
 * Until it is there the screen says so; if it can't come (no signal and no
 * copy on the phone, or a version replaced since the app opened) it offers
 * a reload instead of a blank screen. Another page resets the error.
 */
export default function PageSuspense({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  return (
    <PageErrorBoundary resetKey={pathname}>
      <Suspense fallback={<PageLoad />}>{children}</Suspense>
    </PageErrorBoundary>
  )
}

interface BoundaryProps {
  resetKey: string
  children: ReactNode
}

interface BoundaryState {
  failed: boolean
  resetKey: string
}

class PageErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { failed: false, resetKey: this.props.resetKey }

  static getDerivedStateFromError(): Partial<BoundaryState> {
    return { failed: true }
  }

  static getDerivedStateFromProps(props: BoundaryProps, state: BoundaryState): Partial<BoundaryState> | null {
    return props.resetKey === state.resetKey ? null : { failed: false, resetKey: props.resetKey }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <PageStatus>
        <p className="font-poster text-2xl leading-tight">Pagina non disponibile</p>
        <p className="text-[15px] text-brown">Non riesco a caricarla: controlla la connessione e riprova.</p>
        <Button variant="ghost" onClick={() => window.location.reload()}>
          Riprova
        </Button>
      </PageStatus>
    )
  }
}
