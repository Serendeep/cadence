import Dexie, { type ObservabilitySet } from 'dexie'
import { compute } from './compute'
import { db, sessionSolves } from './db'
import { appendStats, sessionStats } from './stats'
import { solveValue } from './time'
import type { Solve } from './types'

export const emptyHistory = { solves: [] as Solve[], values: [] as number[], stats: sessionStats([]) }
type History = typeof emptyHistory

/** Inserts, imports and restores share IndexedDB's date/primary-key ordering. */
async function change(history: History, sessionId: number, key: number): Promise<History> {
  const row = await db.solves.get(key)
  const { solves, values, stats } = history
  const last = solves.at(-1)
  const belongs = row?.sessionId === sessionId
  if (belongs && (!last || row.date > last.date || (row.date === last.date && key > last.id!)) && !solves.some((s) => s.id === key)) {
    const next = values.concat(solveValue(row))
    return { solves: solves.concat(row), values: next, stats: appendStats(stats, next) }
  }

  const index = solves.findIndex((s) => s.id === key)
  if (index < 0 && !belongs) return history
  const next = solves.slice()
  if (index >= 0) next.splice(index, 1)
  if (belongs) {
    const at = next.findIndex((s) => s.date > row.date || (s.date === row.date && s.id! > key))
    next.splice(at < 0 ? next.length : at, 0, row)
  }
  return rebuild(next)
}

async function rebuild(solves: Solve[]): Promise<History> {
  const values = solves.map(solveValue)
  return { solves, values, stats: await compute('stats', values) }
}

/** Subscribe before reading. Serialize notifications so an older worker reply cannot replace a newer edit. */
export function observeHistory(sessionId: number, publish: (history: History) => void, fail: (error: unknown) => void) {
  let active = true
  let current: History | undefined
  let queue = Promise.resolve()
  const enqueue = (key?: number) => {
    queue = queue.then(async () => {
      if (!active) return
      const next = current && key != null ? await change(current, sessionId, key) : await rebuild(await sessionSolves(sessionId))
      if (active && current !== next) publish(next)
      current = next
    }).catch((error) => {
      current = undefined
      if (active) fail(error)
    })
  }
  const prefix = `idb://${db.name}/solves/`
  const changed = (parts: ObservabilitySet) => {
    if (!Object.keys(parts).some((part) => part.startsWith(prefix))) return
    // A single key is the common case. Bulk edits, merged sessions and broad invalidations reload once.
    const tree = parts[prefix]
    if (tree && 'from' in tree && tree.d === 1 && typeof tree.from === 'number' && tree.from === tree.to) {
      enqueue(tree.from)
    } else enqueue()
  }
  Dexie.on('storagemutated', changed)
  enqueue()
  return () => {
    active = false
    Dexie.on.storagemutated.unsubscribe(changed)
  }
}
