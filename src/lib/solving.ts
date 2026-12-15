import { useSyncExternalStore } from 'react'

let solving = false
const listeners = new Set<() => void>()
export const useSolving = () => useSyncExternalStore(
  (fn) => { listeners.add(fn); return () => { listeners.delete(fn) } },
  () => solving,
)
let waiting = new Set<() => void>()

/** The timer screens report whether a solve (or its inspection) is under way. */
export function setSolving(active: boolean): void {
  solving = active
  listeners.forEach(fn => fn())
  if (active) return
  const ready = waiting
  waiting = new Set()
  ready.forEach((run) => run())
}

/** Runs `run` now, or once the current solve ends, so nothing pops up mid-solve. */
export function whenNotSolving(run: () => void): void {
  if (solving) waiting.add(run)
  else run()
}

export const waitForIdle = () => new Promise<void>(resolve => whenNotSolving(resolve))
