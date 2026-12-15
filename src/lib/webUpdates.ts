import { whenNotSolving } from './solving'
import { checkForUpdates, configureUpdates, reportUpdate } from './updates'

const UPDATE_CHECK_MS = 30 * 60 * 1000

export function startWebUpdates() {
  if (!('serviceWorker' in navigator) || import.meta.env.DEV) {
    reportUpdate({ kind: 'unsupported' })
    return
  }
  const workers = navigator.serviceWorker
  let registration: Promise<ServiceWorkerRegistration> | undefined
  let reloading = false
  let available = false
  const ready = () => {
    available = true
    reportUpdate({ kind: 'reload' })
  }
  const observe = (reg: ServiceWorkerRegistration) => {
    const installing = reg.installing
    if (reg.waiting) return ready()
    if (!installing) return
    const changed = () => {
      if (installing.state === 'installed' && reg.active) ready()
      if (installing.state === 'redundant' && !available) reportUpdate({ kind: 'error' })
      if (installing.state === 'activated' && !available) reportUpdate({ kind: 'current' })
    }
    installing.addEventListener('statechange', changed)
    changed()
  }
  const register = () => registration ??= workers.register(import.meta.env.BASE_URL + 'sw.js').then(reg => {
    reg.addEventListener('updatefound', () => observe(reg))
    observe(reg)
    return reg
  }).catch(error => {
    registration = undefined
    throw error
  })
  const reload = () => whenNotSolving(() => window.location.reload())
  workers.addEventListener('controllerchange', () => {
    if (reloading) reload()
  })
  configureUpdates(async () => {
    const reg = await register()
    if (reg.waiting) return ready()
    if (!navigator.onLine) throw Error('Offline')
    if (!reg.installing) await reg.update()
    if (reg.waiting) ready()
    else if (!reg.installing && !available) reportUpdate({ kind: 'current' })
  }, () => {
    void register().then(reg => {
      if (!reg.waiting) return reload()
      reloading = true
      reg.waiting.postMessage({ type: 'SKIP_WAITING' })
    })
  })
  void register().catch(() => reportUpdate({ kind: 'error' }))
  const run = () => { if (navigator.onLine) void checkForUpdates() }
  const check = () => whenNotSolving(run)
  window.setInterval(check, UPDATE_CHECK_MS)
  window.addEventListener('online', check)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') check()
  })
}
