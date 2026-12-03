import { describe, expect, it, vi } from 'vitest'
import { MIN_CHECK_GAP_MS, watchUpdates } from './swUpdates'

/** Just enough of a ServiceWorker: a state and a statechange event */
class FakeWorker extends EventTarget {
  state: ServiceWorkerState = 'installing'
  postMessage = vi.fn()
  setState(state: ServiceWorkerState) {
    this.state = state
    this.dispatchEvent(new Event('statechange'))
  }
}

class FakeRegistration extends EventTarget {
  installing: FakeWorker | null = null
  waiting: FakeWorker | null = null
  active: FakeWorker | null = null
  update = vi.fn(async () => {})

  /** The browser found a new sw.js and starts installing it */
  found(): FakeWorker {
    const worker = new FakeWorker()
    this.installing = worker
    this.dispatchEvent(new Event('updatefound'))
    return worker
  }
  installed(worker: FakeWorker) {
    this.installing = null
    this.waiting = worker
    worker.setState('installed')
  }
  failed(worker: FakeWorker) {
    this.installing = null
    worker.setState('redundant')
  }
  /** The waiting worker took over (SKIP_WAITING + clients.claim()) */
  activated(container: FakeContainer) {
    const worker = this.waiting!
    this.waiting = null
    this.active = worker
    worker.setState('activated')
    container.controller = worker
    container.dispatchEvent(new Event('controllerchange'))
  }
}

class FakeContainer extends EventTarget {
  controller: FakeWorker | null = null
}

/** A page served by the current version's worker */
function controlledPage() {
  const registration = new FakeRegistration()
  const container = new FakeContainer()
  const current = new FakeWorker()
  current.state = 'activated'
  registration.active = current
  container.controller = current
  return { registration, container }
}

const watch = (registration: FakeRegistration, container: FakeContainer, now?: () => number) =>
  watchUpdates(
    registration as unknown as ServiceWorkerRegistration,
    container as unknown as ServiceWorkerContainer,
    { now },
  )

describe('watchUpdates', () => {
  it('reports nothing while the page runs the newest version', () => {
    const { registration, container } = controlledPage()
    expect(watch(registration, container).status()).toBe('none')
  })

  it('sees a version that was already waiting when the app started', () => {
    const { registration, container } = controlledPage()
    registration.waiting = new FakeWorker()
    expect(watch(registration, container).status()).toBe('waiting')
  })

  it('notices an update that installs after an earlier install failed', () => {
    // workbox-window stopped listening after the first update it didn't start,
    // so this retry went unnoticed and the app only updated once closed
    const { registration, container } = controlledPage()
    const watcher = watch(registration, container)
    const onChange = vi.fn()
    watcher.subscribe(onChange)

    registration.failed(registration.found())
    expect(watcher.status()).toBe('none')

    registration.installed(registration.found())
    expect(watcher.status()).toBe('waiting')
    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it('follows a worker that was already installing when the app started', () => {
    const { registration, container } = controlledPage()
    const worker = new FakeWorker()
    registration.installing = worker
    const watcher = watch(registration, container)
    expect(watcher.status()).toBe('none')

    registration.installed(worker)
    expect(watcher.status()).toBe('waiting')
  })

  it('is ready only once the new version has taken over', () => {
    const { registration, container } = controlledPage()
    const watcher = watch(registration, container)
    const next = registration.found()
    registration.installed(next)

    watcher.activate()
    expect(next.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' })
    // Asked, but still waiting: a reload now would load the old version again
    expect(watcher.status()).toBe('waiting')

    registration.activated(container)
    expect(watcher.status()).toBe('ready')
  })

  it("doesn't take a first install for an update", () => {
    const registration = new FakeRegistration()
    const container = new FakeContainer()
    const watcher = watch(registration, container)

    const first = registration.found()
    registration.installed(first)
    registration.activated(container)
    expect(watcher.status()).toBe('none')

    // A later deploy, while that first page is still open
    registration.installed(registration.found())
    expect(watcher.status()).toBe('waiting')
    registration.activated(container)
    expect(watcher.status()).toBe('ready')
  })

  it('takes the active worker as the page version after a hard reload', () => {
    const { registration, container } = controlledPage()
    container.controller = null
    const watcher = watch(registration, container)
    expect(watcher.status()).toBe('none')

    registration.installed(registration.found())
    registration.activated(container)
    expect(watcher.status()).toBe('ready')
  })

  it('checks the server at most every few seconds unless forced', () => {
    const { registration, container } = controlledPage()
    let time = 100_000
    const watcher = watch(registration, container, () => time)

    watcher.check()
    watcher.check()
    expect(registration.update).toHaveBeenCalledTimes(1)
    watcher.check(true)
    expect(registration.update).toHaveBeenCalledTimes(2)
    time += MIN_CHECK_GAP_MS
    watcher.check()
    expect(registration.update).toHaveBeenCalledTimes(3)
  })

  it('survives a failed check (offline)', async () => {
    const { registration, container } = controlledPage()
    registration.update.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    const watcher = watch(registration, container)
    watcher.check()
    await Promise.resolve()
    expect(watcher.status()).toBe('none')
  })
})
