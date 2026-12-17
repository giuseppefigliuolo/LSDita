import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/** One user's row in a fake Supabase, and the writes it received */
interface Row {
  user_id: string
  data: Record<string, unknown>
  updated_at: string
}

const server = {
  row: null as Row | null,
  clock: 0,
  writes: [] as string[],
  /** The account's rows in user_programs; null: the table isn't there */
  programs: [] as string[] | null,
  /** What rpc('is_admin') answers; an Error: the call fails */
  admin: false as boolean | Error,
}

function stamp() {
  server.clock += 1
  return `2026-12-17T10:00:${String(server.clock).padStart(2, '0')}.000000+00:00`
}

/** The few query-builder calls cloudSync.ts makes, on one in-memory row */
function from(table: string) {
  if (table === 'user_programs') return programsQuery()
  let op = ''
  let payload: Record<string, unknown> = {}
  const filters: [string, unknown][] = []
  const run = () => {
    const row = server.row
    const match = row != null && filters.every(([c, v]) => (row as unknown as Record<string, unknown>)[c] === v)
    if (op === 'select') return { data: match ? [{ ...row }] : [], error: null }
    server.writes.push(op)
    if (op === 'update') {
      if (!match) return { data: [], error: null }
      server.row = { ...row!, data: payload.data as Row['data'], updated_at: stamp() }
    } else if (op === 'insert') {
      if (row) return { data: null, error: { code: '23505', message: 'duplicate' } }
      server.row = { ...(payload as unknown as Row), updated_at: stamp() }
    } else if (op === 'upsert') {
      server.row = { ...(payload as unknown as Row), updated_at: stamp() }
    }
    return { data: [{ updated_at: server.row!.updated_at }], error: null }
  }
  const query = {
    select: () => {
      op ||= 'select'
      return query
    },
    eq: (column: string, value: unknown) => {
      filters.push([column, value])
      return query
    },
    limit: () => query,
    update: (p: Record<string, unknown>) => ((op = 'update'), (payload = p), query),
    insert: (p: Record<string, unknown>) => ((op = 'insert'), (payload = p), query),
    upsert: (p: Record<string, unknown>) => ((op = 'upsert'), (payload = p), query),
    then: (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
      Promise.resolve().then(run).then(resolve, reject),
  }
  return query
}

/** select('program_id').eq('user_id', …) on user_programs */
function programsQuery() {
  const query = {
    select: () => query,
    eq: () => query,
    then: (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
      Promise.resolve()
        .then(() =>
          server.programs == null
            ? { data: null, error: { code: 'PGRST205', message: 'no table' } }
            : { data: server.programs.map((program_id) => ({ program_id })), error: null }
        )
        .then(resolve, reject),
  }
  return query
}

const fakeClient = {
  from,
  rpc: async (name: string) => {
    if (name !== 'is_admin') return { data: null, error: { code: '42883' } }
    if (server.admin instanceof Error) throw server.admin
    return { data: server.admin, error: null }
  },
  auth: {
    getSession: async () => ({ data: { session: { user: { id: 'u1', email: 'a@b.it' } } } }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    signOut: async () => ({ error: null }),
  },
}

vi.mock('./client', () => ({ getClient: async () => fakeClient }))
vi.mock('../utils/programLoader', async (original) => ({
  ...(await original<typeof import('../utils/programLoader')>()),
  loadProgram: async () => ({}),
}))

function memoryStorage() {
  const data: Record<string, string> = {}
  return {
    data,
    storage: {
      getItem: (k: string) => (k in data ? data[k] : null),
      setItem: (k: string, v: string) => void (data[k] = String(v)),
      removeItem: (k: string) => void delete data[k],
      clear: () => Object.keys(data).forEach((k) => delete data[k]),
      key: (i: number) => Object.keys(data)[i] ?? null,
      get length() {
        return Object.keys(data).length
      },
    } as Storage,
  }
}

const listeners: Record<string, (() => void)[]> = {}
const on = (type: string, fn: () => void) => (listeners[type] ??= []).push(fn)
const off = (type: string, fn: () => void) => (listeners[type] = (listeners[type] ?? []).filter((f) => f !== fn))
function fire(type: string) {
  for (const fn of listeners[type] ?? []) fn()
}

const workout = (id: string, date: string) => ({
  id,
  date,
  weekNumber: 1,
  dayType: 'finger_strength',
  dayTitle: 'Forza',
  completedAt: `${date}T18:00:00.000Z`,
  durationSeconds: 3600,
  exercisesCompleted: 3,
  exercisesTotal: 3,
  skippedExercises: [],
})

async function load() {
  const sync = await import('./cloudSync')
  const { useWorkoutStore } = await import('../store/useWorkoutStore')
  const { useCloudStore } = await import('./useCloudStore')
  const { buildBackup } = await import('../utils/backup')
  return { sync, useWorkoutStore, useCloudStore, buildBackup }
}

let storage: ReturnType<typeof memoryStorage>

beforeEach(() => {
  vi.resetModules()
  vi.useFakeTimers()
  server.row = null
  server.clock = 0
  server.writes = []
  server.programs = []
  server.admin = false
  for (const k of Object.keys(listeners)) delete listeners[k]
  storage = memoryStorage()
  vi.stubGlobal('localStorage', storage.storage)
  vi.stubGlobal('window', { location: { hash: '' }, localStorage: storage.storage, addEventListener: on, removeEventListener: off })
  vi.stubGlobal('document', { visibilityState: 'visible', addEventListener: on, removeEventListener: off })
  vi.stubGlobal('navigator', { onLine: true })
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('cloud sync', () => {
  it('a phone with data meets an empty account: uploads it', async () => {
    const { sync, useWorkoutStore, useCloudStore } = await load()
    useWorkoutStore.setState({ completedWorkouts: [workout('w1', '2026-12-10')] as never })
    await sync.startCloudSync()
    expect(server.writes).toEqual(['insert'])
    expect((server.row!.data.completedWorkouts as unknown[]).length).toBe(1)
    expect(useCloudStore.getState().status).toBe('synced')
    expect(JSON.parse(storage.data['LSDita-sync']).userId).toBe('u1')
  })

  it('a new phone with nothing takes the account’s data and uploads nothing back', async () => {
    server.row = { user_id: 'u1', data: { version: 8, completedWorkouts: [workout('w1', '2026-12-10')] }, updated_at: stamp() }
    const { sync, useWorkoutStore } = await load()
    await sync.startCloudSync()
    expect(useWorkoutStore.getState().completedWorkouts.map((w) => w.id)).toEqual(['w1'])
    await vi.advanceTimersByTimeAsync(5_000)
    expect(server.writes).toEqual([])
  })

  it('uploads a change a moment later, once for changes close together', async () => {
    const { sync, useWorkoutStore } = await load()
    useWorkoutStore.setState({ completedWorkouts: [workout('w1', '2026-12-10')] as never })
    await sync.startCloudSync()
    useWorkoutStore.setState({ completedWorkouts: [workout('w1', '2026-12-10'), workout('w2', '2026-12-11')] as never })
    await vi.advanceTimersByTimeAsync(1_000)
    useWorkoutStore.setState({
      completedWorkouts: [workout('w1', '2026-12-10'), workout('w2', '2026-12-11'), workout('w3', '2026-12-12')] as never,
    })
    expect(server.writes).toEqual(['insert'])
    await vi.advanceTimersByTimeAsync(sync.PUSH_DELAY_MS)
    expect(server.writes).toEqual(['insert', 'update'])
    expect((server.row!.data.completedWorkouts as unknown[]).length).toBe(3)
  })

  it('asks when the account changed elsewhere and this phone changed too; "this phone" overwrites', async () => {
    const { sync, useWorkoutStore, useCloudStore } = await load()
    useWorkoutStore.setState({ completedWorkouts: [workout('w1', '2026-12-10')] as never })
    await sync.startCloudSync()
    // Another phone uploads, then this one saves a session before hearing of it
    server.row = { ...server.row!, data: { version: 8, completedWorkouts: [workout('x', '2026-12-14')] }, updated_at: stamp() }
    useWorkoutStore.setState({ completedWorkouts: [workout('w1', '2026-12-10'), workout('w2', '2026-12-11')] as never })
    await vi.advanceTimersByTimeAsync(sync.PUSH_DELAY_MS)
    await vi.advanceTimersByTimeAsync(10)
    const question = useCloudStore.getState().question
    expect(question?.cloud).toEqual({ sessions: 1, climbs: 0, lastDate: '2026-12-14' })
    expect(question?.local.sessions).toBe(2)

    await sync.resolveQuestion('phone')
    expect(server.writes.at(-1)).toBe('upsert')
    expect((server.row!.data.completedWorkouts as { id: string }[]).map((w) => w.id)).toEqual(['w1', 'w2'])
  })

  it('"the account" replaces this phone’s data', async () => {
    server.row = { user_id: 'u1', data: { version: 8, completedWorkouts: [workout('x', '2026-12-14')] }, updated_at: stamp() }
    const { sync, useWorkoutStore, useCloudStore } = await load()
    useWorkoutStore.setState({ completedWorkouts: [workout('w1', '2026-12-10')] as never })
    await sync.startCloudSync()
    expect(useCloudStore.getState().question).not.toBeNull()
    await sync.resolveQuestion('cloud')
    expect(useWorkoutStore.getState().completedWorkouts.map((w) => w.id)).toEqual(['x'])
    await vi.advanceTimersByTimeAsync(5_000)
    expect(server.writes).toEqual([])
  })

  it('takes another phone’s changes when this one has none', async () => {
    const { sync, useWorkoutStore } = await load()
    useWorkoutStore.setState({ completedWorkouts: [workout('w1', '2026-12-10')] as never })
    await sync.startCloudSync()
    server.row = { ...server.row!, data: { version: 8, completedWorkouts: [workout('x', '2026-12-14')] }, updated_at: stamp() }
    await sync.check({ force: true })
    expect(useWorkoutStore.getState().completedWorkouts.map((w) => w.id)).toEqual(['x'])
  })

  it('waits for the end of a session before touching the data', async () => {
    server.row = { user_id: 'u1', data: { version: 8, completedWorkouts: [workout('x', '2026-12-14')] }, updated_at: stamp() }
    const { sync, useWorkoutStore } = await load()
    ;(window as unknown as { location: { hash: string } }).location.hash = '#/workout/1/monday/active'
    await sync.startCloudSync()
    expect(useWorkoutStore.getState().completedWorkouts).toEqual([])
    ;(window as unknown as { location: { hash: string } }).location.hash = '#/'
    fire('hashchange')
    await vi.advanceTimersByTimeAsync(10)
    expect(useWorkoutStore.getState().completedWorkouts.map((w) => w.id)).toEqual(['x'])
  })

  it('offline: keeps the changes and uploads them when the connection is back', async () => {
    const { sync, useWorkoutStore, useCloudStore } = await load()
    ;(navigator as { onLine: boolean }).onLine = false
    useWorkoutStore.setState({ completedWorkouts: [workout('w1', '2026-12-10')] as never })
    await sync.startCloudSync()
    expect(useCloudStore.getState().status).toBe('offline')
    expect(server.writes).toEqual([])
    ;(navigator as { onLine: boolean }).onLine = true
    fire('online')
    await vi.advanceTimersByTimeAsync(10)
    expect(server.writes).toEqual(['insert'])
    expect(useCloudStore.getState().status).toBe('synced')
  })

  describe('the account’s programs', () => {
    async function loadPrograms() {
      const { useSettingsStore } = await import('../store/useSettingsStore')
      const { useAssignedProgramsStore } = await import('../store/useAssignedProgramsStore')
      return { useSettingsStore, useAssignedProgramsStore }
    }

    it('only the coach’s program: the app turns to PT mode with it', async () => {
      server.programs = ['chiurazzi_ottobre']
      const { sync } = await load()
      const { useSettingsStore, useAssignedProgramsStore } = await loadPrograms()
      expect(useSettingsStore.getState().ptMode).toBe(false)
      await sync.startCloudSync()
      expect(useAssignedProgramsStore.getState().programs).toEqual(['chiurazzi_ottobre'])
      expect(useSettingsStore.getState().ptMode).toBe(true)
      expect(useSettingsStore.getState().selectedProgram).toBe('chiurazzi_ottobre')
      // The switch is a change like any other: it goes up
      await vi.advanceTimersByTimeAsync(sync.PUSH_DELAY_MS)
      expect((server.row!.data.settings as { ptMode: boolean }).ptMode).toBe(true)
    })

    it('climbing programs only: out of PT mode, on an assigned one', async () => {
      server.programs = ['margherita']
      const { sync } = await load()
      const { useSettingsStore } = await loadPrograms()
      useSettingsStore.getState().setPtMode(true)
      await sync.startCloudSync()
      expect(useSettingsStore.getState().ptMode).toBe(false)
      expect(useSettingsStore.getState().selectedProgram).toBe('margherita')
    })

    it('nothing assigned, or a table not there yet: every program, nothing changes', async () => {
      server.programs = null
      const { sync } = await load()
      const { useSettingsStore, useAssignedProgramsStore } = await loadPrograms()
      await sync.startCloudSync()
      expect(useAssignedProgramsStore.getState().programs).toEqual([])
      expect(useSettingsStore.getState().selectedProgram).toBe('lead_autumn_2026')
      expect(useSettingsStore.getState().ptMode).toBe(false)
    })

    it('waits for the end of a session before switching program', async () => {
      server.programs = ['chiurazzi_ottobre']
      const { sync } = await load()
      const { useSettingsStore } = await loadPrograms()
      ;(window as unknown as { location: { hash: string } }).location.hash = '#/workout/1/monday/active'
      await sync.startCloudSync()
      expect(useSettingsStore.getState().ptMode).toBe(false)
      ;(window as unknown as { location: { hash: string } }).location.hash = '#/'
      fire('hashchange')
      await vi.advanceTimersByTimeAsync(10)
      expect(useSettingsStore.getState().ptMode).toBe(true)
    })

    it('not while the user picks whose data stays; after the answer', async () => {
      server.row = { user_id: 'u1', data: { version: 8, completedWorkouts: [workout('x', '2026-12-14')] }, updated_at: stamp() }
      server.programs = ['chiurazzi_ottobre']
      const { sync, useWorkoutStore, useCloudStore } = await load()
      const { useSettingsStore } = await loadPrograms()
      useWorkoutStore.setState({ completedWorkouts: [workout('w1', '2026-12-10')] as never })
      await sync.startCloudSync()
      expect(useCloudStore.getState().question).not.toBeNull()
      expect(useSettingsStore.getState().ptMode).toBe(false)
      await sync.resolveQuestion('cloud')
      expect(useSettingsStore.getState().ptMode).toBe(true)
    })

    it('"Esci" gives every program back', async () => {
      server.programs = ['chiurazzi_ottobre']
      const { sync } = await load()
      const { useAssignedProgramsStore } = await loadPrograms()
      await sync.startCloudSync()
      await sync.signOut()
      expect(useAssignedProgramsStore.getState().programs).toEqual([])
    })
  })

  describe('the admin', () => {
    it('the admin’s account is told so; "Esci" forgets it', async () => {
      server.admin = true
      const { sync, useCloudStore } = await load()
      await sync.startCloudSync()
      await vi.advanceTimersByTimeAsync(10)
      expect(useCloudStore.getState()).toMatchObject({ isAdmin: true, userId: 'u1' })
      await sync.signOut()
      expect(useCloudStore.getState()).toMatchObject({ isAdmin: false, userId: null })
    })

    it('anyone else, or a failed call: not the admin', async () => {
      server.admin = new Error('network')
      const { sync, useCloudStore } = await load()
      await sync.startCloudSync()
      await vi.advanceTimersByTimeAsync(10)
      expect(useCloudStore.getState().isAdmin).toBe(false)
      expect(useCloudStore.getState().status).toBe('synced')
    })
  })
})
