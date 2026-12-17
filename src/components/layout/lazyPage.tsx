import { lazy, useState, type ComponentType } from 'react'

/** A page downloaded the first time it opens; `preload` fetches it ahead */
export interface LazyPage {
  (): React.JSX.Element
  preload(): Promise<void>
}

/**
 * A page as a chunk of its own. Already downloaded (preloaded, or opened
 * before), it renders straight away like any component; otherwise it
 * suspends until its chunk is here (PageSuspense says so).
 */
export function lazyPage(load: () => Promise<{ default: ComponentType }>): LazyPage {
  let loaded: ComponentType | undefined
  let loading: Promise<{ default: ComponentType }> | undefined
  const fetchPage = () =>
    (loading ??= load().then(
      (module) => {
        loaded = module.default
        return module
      },
      (error: unknown) => {
        loading = undefined
        throw error
      },
    ))
  const Lazy = lazy(fetchPage)

  function Page() {
    // Picked once for the page's life: swapping one for the other would remount it
    const [Component] = useState<ComponentType>(() => loaded ?? Lazy)
    return <Component />
  }
  Page.preload = () => fetchPage().then(() => {})
  return Page
}
