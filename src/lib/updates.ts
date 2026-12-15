import { useSyncExternalStore } from 'react'

export type UpdateState =
  | { kind: 'idle' | 'checking' | 'current' | 'error' | 'unsupported' }
  | { kind: 'downloading' | 'available' | 'ready'; version: string }
  | { kind: 'reload' }

export interface DesktopUpdates {
  onUpdate: (listener: (next: UpdateState) => void) => void
  checkForUpdates: () => Promise<void>
  installUpdate: () => void
}

let state: UpdateState = { kind: 'idle' }
const listeners = new Set<() => void>()
export const useUpdate = () => useSyncExternalStore(
  (fn) => { listeners.add(fn); return () => { listeners.delete(fn) } },
  () => state,
)
export function reportUpdate(next: UpdateState) {
  state = next
  listeners.forEach(fn => fn())
}

let check: () => Promise<void>
let apply: () => void
export function configureUpdates(request: () => Promise<void>, install: () => void) {
  check = request
  apply = install
}

export function startDesktopUpdates(bridge: DesktopUpdates) {
  configureUpdates(() => bridge.checkForUpdates(), () => bridge.installUpdate())
  bridge.onUpdate(reportUpdate)
  window.addEventListener('online', () => {
    if (state.kind === 'error') void checkForUpdates()
  })
}

export async function checkForUpdates() {
  if (state.kind === 'checking' || state.kind === 'downloading' || updateAction(state)) return
  reportUpdate({ kind: 'checking' })
  try {
    await check()
  } catch {
    reportUpdate({ kind: 'error' })
  }
}

export function updateAction(status: UpdateState) {
  switch (status.kind) {
    case 'available': return { label: 'Download', run: apply }
    case 'ready': return { label: 'Restart', run: apply }
    case 'reload': return { label: 'Reload', run: apply }
  }
}

export function updateMessage(status: UpdateState) {
  switch (status.kind) {
    case 'idle': return 'Cadence checks automatically. You can also check now.'
    case 'checking': return 'Checking for updates…'
    case 'downloading': return 'Downloading version ' + status.version + '…'
    case 'available': return 'Version ' + status.version + ' is available.'
    case 'ready': return 'Version ' + status.version + ' is ready to install.'
    case 'reload': return 'A new version is ready to load.'
    case 'current': return 'Cadence is up to date.'
    case 'error': return 'Could not check or download updates. Check your connection and try again.'
    case 'unsupported': return 'Automatic updates are unavailable in this environment.'
  }
}
