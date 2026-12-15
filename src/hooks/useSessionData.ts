import { useLiveQuery } from 'dexie-react-hooks'
import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { db, ensureSession, latestSolve } from '../lib/db'
import { setSettings, useSettings } from '../lib/settings'
import { sessionStats } from '../lib/stats'
import { emptyHistory, observeHistory } from '../lib/sessionHistory'
import { toast } from '../lib/toast'
import type { Session, Solve } from '../lib/types'

export interface SessionData {
  sessions: Session[]
  session: Session | undefined
  solves: Solve[]
  values: number[]
  stats: ReturnType<typeof sessionStats>
  loading: boolean
  latest?: Solve
}

const NO_SOLVES: Solve[] = []

/** The active session, its solves in time order, and their statistics, all live from IndexedDB. */
export const SessionContext = createContext<SessionData | null>(null)

export function useSessionData(): SessionData {
  const data = useContext(SessionContext)
  if (!data) throw new Error('Missing session provider')
  return data
}

export function useActiveSession(): SessionData {
  const { sessionId } = useSettings()
  const sessions = useLiveQuery(() => db.sessions.orderBy('order').toArray(), [])

  useEffect(() => {
    if (!sessions) return
    if (sessionId != null && sessions.some((s) => s.id === sessionId)) return
    void ensureSession().then((id) => setSettings({ sessionId: id }))
  }, [sessions, sessionId])

  const session = sessions?.find((s) => s.id === sessionId)
  const id = session?.id
  // Show the last result before the full IndexedDB read and worker calculation finish.
  const [preview, setPreview] = useState<Solve>()
  const [cache, setCache] = useState<{ id: number; history: typeof emptyHistory }>()
  useEffect(() => {
    if (id == null) return
    let active = true
    void latestSolve(id).then((row) => {
      if (active) setPreview(row)
    }).catch(() => { /* The full history reports storage errors. */ })
    const stop = observeHistory(id, (history) => setCache({ id, history }), (error) => {
      console.error('Session load failed', error)
      toast('Could not load session history. Reload to try again.')
    })
    return () => {
      active = false
      stop()
    }
  }, [id])
  const history = cache?.id === id ? cache?.history : undefined
  const latest = history ? history.solves.at(-1) : preview?.sessionId === id ? preview : undefined
  return { sessions: sessions ?? [], session, latest, ...(history ?? emptyHistory), loading: !history }
}

/** Solve count per session id, live; empty while loading. */
export function useSessionCounts(): ReadonlyMap<number, number> {
  return useLiveQuery(async () => {
    const ids = await db.sessions.toCollection().primaryKeys()
    return new Map(await Promise.all(ids.map(async (id) => [id, await db.solves.where('sessionId').equals(id).count()] as const)))
  }, []) ?? NO_COUNTS
}

const NO_COUNTS: ReadonlyMap<number, number> = new Map()

/** Every solve of one event across sessions, in date order, leaving out drill practice; undefined while loading. */
export function useEventSolves(event: string, enabled = true): Solve[] | undefined {
  const { sessions, solves, loading } = useSessionData()
  // With one session the live history already contains every event row, in date order.
  const reuse = enabled && sessions.length === 1
  const local = useMemo(() => {
    if (!reuse || loading) return
    const matches = (s: Solve) => s.event === event && !s.drill
    return solves.every(matches) ? solves : solves.filter(matches)
  }, [reuse, loading, solves, event])
  const query = enabled && !reuse && sessions.length > 1
  const rows = useLiveQuery<Solve[] | undefined>(() => query ? db.solves.orderBy('date').filter(s => s.event === event && !s.drill).toArray() : undefined, [event, query])
  return reuse ? local : enabled ? rows : NO_SOLVES
}
