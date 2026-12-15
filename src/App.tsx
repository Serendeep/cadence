import { AnimatePresence, motion, MotionConfig } from 'motion/react'
import { lazy, Suspense, useCallback, useEffect, useState, type MouseEvent, type ReactNode } from 'react'
import { BookIcon, ExtensionsIcon, ChartIcon, CloseIcon, ListIcon, Mark, SettingsIcon, TimerIcon } from './components/icons'
import { answerMac, autoConnectCube, clearDeviceError, useDevices } from './lib/deviceStore'
import type { MacRequest } from './lib/moyu'
import { getSettings, useSettings, type ThemeName } from './lib/settings'
import { dismissToast, toast, useToast } from './lib/toast'
import { InsightsPage } from './pages/InsightsPage'
import { SettingsPage } from './pages/SettingsPage'
import { Dialog } from './components/Dialog'
import { SolvesPage } from './pages/SolvesPage'
import { TimerPage } from './pages/TimerPage'
import { setSolving, useSolving, whenNotSolving } from './lib/solving'
import { updateAction, updateMessage, useUpdate } from './lib/updates'
import { useSync } from './lib/sync'
import { SessionContext, useActiveSession } from './hooks/useSessionData'
import { useExtensions } from './hooks/useExtensions'
import { checkNotices } from './lib/notices'

const Extensions = lazy(() => import('./components/Workshop').then(m => ({ default: m.ExtensionsPage })))
const Learn = lazy(() => import('./pages/LearnPage'))

type Route = 'extensions' | 'learn' | 'timer' | 'solves' | 'insights' | 'settings'
const ROUTES: { id: Route; label: string; icon: ReactNode }[] = [
  { id: 'timer', label: 'Timer', icon: <TimerIcon /> },
  { id: 'solves', label: 'Solves', icon: <ListIcon /> },
  { id: 'insights', label: 'Insights', icon: <ChartIcon /> },
  { id: 'learn', label: 'Learn', icon: <BookIcon /> },
  { id: 'extensions', label: 'Extensions', icon: <ExtensionsIcon /> },
  { id: 'settings', label: 'Settings', icon: <SettingsIcon /> },
]

const readRoute = (): Route => {
  const r = location.hash.replace('#/', '').split(/[/?]/)[0] as Route
  return ROUTES.some((x) => x.id === r) ? r : 'timer'
}

// After a pointer click, Space belongs to the timer again. Keyboard and
// assistive clicks have detail 0 and keep the button focused.
function releaseTimerButton(e: MouseEvent) {
  if (!e.detail || !(e.target instanceof Element)) return
  const button = e.target.closest('button')
  if (button && button === document.activeElement && !button.closest('[role="dialog"], [role="menu"]')) {
    button.blur()
  }
}

function useTheme(theme: ThemeName) {
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      document.documentElement.dataset.theme = theme === 'system' ? (mq.matches ? 'graphite' : 'paper') : theme
    }
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [theme])
}

export default function App() {
  const settings = useSettings()
  const session = useActiveSession()
  const quiet = settings.reducedMotion || settings.performanceMode
  useEffect(() => {
    document.documentElement.toggleAttribute('data-quiet', quiet)
  }, [quiet])
  const devices = useDevices()
  const sync = useSync()
  const [route, setRoute] = useState<Route>(readRoute)
  const [focused, setFocused] = useState(false)
  const base = useExtensions(session.session?.event)
  useTheme(base ?? settings.theme)
  useNotices()

  useEffect(() => {
    const onHash = () => setRoute(readRoute())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    if (getSettings().input === 'smartcube') void autoConnectCube()
  }, [])

  useEffect(() => {
    if (!devices.error) return
    toast(devices.error, undefined, 8000)
    clearDeviceError()
  }, [devices.error])

  const onFocusChange = useCallback((f: boolean) => {
    setFocused(f)
    setSolving(f)
  }, [])
  const go = (r: Route) => location.assign(`#/${r}`)

  return (
    <MotionConfig reducedMotion={quiet ? 'always' : 'user'}>
      <div className={`shell ${focused ? 'focused' : ''}`}>
        <nav inert={focused} className="rail chrome" aria-label="Main">
          <div className="mark"><Mark /></div>
          {ROUTES.map((r) => (
            <button key={r.id} type="button" className="navbtn" aria-current={route === r.id ? 'page' : undefined} aria-label={r.label} title={r.label}
              onClickCapture={r.id === 'timer' ? releaseTimerButton : undefined} onClick={() => go(r.id)}>
              {route === r.id && <motion.span aria-hidden className="nav-active" layoutId="nav-active" transition={{ duration: quiet ? 0 : 0.16, ease: 'easeOut' }} />}
              {r.icon}
              <span className="label">{r.label}</span>
              {r.id === 'timer' && (devices.cube || devices.external) && <span className="dot" aria-label="device connected" />}
              {r.id === 'settings' && sync.status === 'error' && <span className="dot warn" aria-label="sync is failing" />}
            </button>
          ))}

        </nav>
        <main key={route} onClickCapture={route === 'timer' ? releaseTimerButton : undefined}>
          <SessionContext value={session}>
            <div className="route">
              {route === 'timer' && <TimerPage onFocusChange={onFocusChange} />}
              {route === 'solves' && <SolvesPage />}
              {route === 'insights' && <InsightsPage />}
              {route === 'learn' && <Suspense fallback={<div className="page dim">Loading lessons…</div>}><Learn /></Suspense>}
              {route === 'extensions' && <Suspense fallback={<div className="page dim">Loading extensions…</div>}><Extensions /></Suspense>}
              {route === 'settings' && <SettingsPage />}
            </div>
          </SessionContext>
        </main>
      </div>
      <ToastHost />
      <BluetoothPicker />
      <AnimatePresence>{devices.macRequest && <MacPrompt {...devices.macRequest} />}</AnimatePresence>
    </MotionConfig>
  )
}

function ToastHost() {
  const temporary = useToast()
  const update = useUpdate()
  const solving = useSolving()
  const [dismissed, dismiss] = useState('')
  const action = updateAction(update)
  const message = updateMessage(update)
  // Temporary notifications take precedence without losing a pending update.
  const t = temporary ?? (action && !solving && dismissed !== message
    ? { id: message, action, message } : null)
  const close = () => temporary ? dismissToast() : dismiss(message)
  return (
    <div className="toast-wrap">
      <AnimatePresence>
        {t && (
          <motion.div
            key={t.id}
            className="toast"
            role="status"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
          >
            <span className="msg">{t.message}</span>
            {t.action && (
              <button type="button" className="act" onClick={() => { close(); t.action!.run() }}>{t.action.label}</button>
            )}
            <button type="button" className="x" aria-label="Dismiss" onClick={close}><CloseIcon /></button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

interface DesktopBridge {
  isDesktop: true
  onBluetoothDevices: (cb: (d: { id: string; name: string }[]) => void) => () => void
  selectBluetoothDevice: (id: string) => void
}
const desktop = (window as unknown as { desktop?: DesktopBridge }).desktop


// late enough that the install hint and a pending update speak first
const NOTICE_DELAY_MS = 8000

function useNotices() {
  useEffect(() => {
    const check = () => {
      if (document.visibilityState === 'visible') whenNotSolving(checkNotices)
    }
    const id = window.setTimeout(check, NOTICE_DELAY_MS)
    document.addEventListener('visibilitychange', check)
    return () => {
      window.clearTimeout(id)
      document.removeEventListener('visibilitychange', check)
    }
  }, [])
}

/** The desktop app has no browser device chooser, so the app shows its own. */
function BluetoothPicker() {
  const [devices, setDevices] = useState<{ id: string; name: string }[] | null>(null)
  useEffect(() => desktop?.onBluetoothDevices((d) => setDevices(d)), [])
  if (!desktop) return null
  const pick = (id: string) => {
    desktop.selectBluetoothDevice(id)
    setDevices(null)
  }
  return (
    <AnimatePresence>
      {devices && (
        <Dialog title="Choose your device" onClose={() => pick('')}>
          <p className="dim">Turn the cube or timer on and keep it close. It appears here when found.</p>
          <div className="devlist">
            {devices.length === 0 && <div className="empty">Searching…</div>}
            {devices.map((d) => (
              <button key={d.id} type="button" onClick={() => pick(d.id)}>{d.name}</button>
            ))}
          </div>
          <div className="row">
            <button type="button" className="btn" onClick={() => pick('')}>Cancel</button>
          </div>
        </Dialog>
      )}
    </AnimatePresence>
  )
}

const MAC_HELP = /Linux/.test(navigator.userAgent) && !/Android/.test(navigator.userAgent) ? (
  <>Run <span className="mono">bluetoothctl devices</span> in a terminal; the address is next to the cube's name.</>
) : (
  <>A Bluetooth scanner app such as nRF Connect shows it next to the cube's name.</>
)

function MacPrompt({ deviceName, suggested, failed, advertisementsOff }: MacRequest) {
  const [mac, setMac] = useState(suggested ?? '')
  const valid = /^([0-9a-f]{2}[:-]){5}[0-9a-f]{2}$/i.test(mac.trim())
  return (
    <Dialog title={failed ? 'Check the cube address' : 'Cube address needed'} onClose={() => answerMac(null)}>
      <p className="dim">
        {failed ? (
          <>{deviceName} did not answer using <span className="mono">{failed}</span>, so its moves can't be read. The cube encrypts its moves with its Bluetooth address, and that address is probably wrong.</>
        ) : (
          <>{deviceName} encrypts its moves with its Bluetooth address, and this system did not report it.</>
        )}{' '}
        {MAC_HELP}
      </p>
      {advertisementsOff && (
        <p className="dim">
          To skip this step, open <span className="mono">chrome://flags</span>, turn on <b>Experimental Web Platform features</b>, restart Chrome and connect again. Cadence then reads the address from the cube itself.
        </p>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (valid) answerMac(mac.trim())
        }}
      >
        <label htmlFor="mac" className="dim" style={{ fontSize: 13 }}>Bluetooth address</label>
        <input id="mac" type="text" value={mac} onChange={(e) => setMac(e.target.value)} placeholder="CF:30:16:00:12:AB" autoFocus spellCheck={false} autoCapitalize="characters" style={{ width: '100%', marginTop: 6 }} aria-describedby="mac-help" />
        <p id="mac-help" className="dim" style={{ fontSize: 12 }}>Six pairs of hex digits separated by colons.</p>
        <div className="row">
          <button type="button" className="btn" onClick={() => answerMac(null)}>Cancel</button>
          <button type="submit" className="btn primary" disabled={!valid}>{failed ? 'Try again' : 'Connect'}</button>
        </div>
      </form>
    </Dialog>
  )
}
