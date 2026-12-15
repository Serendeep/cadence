import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { renderStream } from './lib/streamClock'
import { startDesktopBackups } from './lib/backups'
import { startDiagnostics } from './lib/diag'
import { startDesktopUpdates, type DesktopUpdates } from './lib/updates'
import { startWebApp } from './lib/pwa'
import { getSettings, subscribeSettings } from './lib/settings'
import { repairSmartCubeSplits } from './lib/repairSplits'
import { removeEmptyMainsOnce } from './lib/db'
import { isSignedIn, startSync } from './lib/sync'
import { keepScreenAwake } from './lib/wakeLock'
import './styles/app.css'

if (/^#\/capture-[a-f0-9-]{36}$/.test(location.hash)) {
  renderStream(location.hash.slice(2))
} else {
  startDiagnostics(() => getSettings().shareDiagnostics)
  subscribeSettings(keepScreenAwake(() => getSettings().keepAwake))
  if ('desktop' in window) startDesktopUpdates(window.desktop as DesktopUpdates)
  else startWebApp()
  startSync()
  startDesktopBackups()
  // asks the browser not to evict the solves under storage pressure; unsupported or refused changes nothing
  navigator.storage?.persisted?.().then((kept) => kept || navigator.storage.persist()).catch(() => undefined)
  // signed in, the cleanup waits for a full sync instead, so sessions whose solves are still arriving survive
  if (!isSignedIn()) void removeEmptyMainsOnce(getSettings().sessionId)
  repairSmartCubeSplits().catch((e: unknown) => console.warn('Could not recalculate smart cube phases', e))

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}
