import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSessionData } from '../hooks/useSessionData'
import { addSolve, createSession } from '../lib/db'
import { useDevices } from '../lib/deviceStore'
import { FewestMoves } from '../components/FewestMoves'
import { EVENTS, supportsSmartTimer } from '../lib/events'
import { drillScramble } from '../lib/drills'
import { useWorkshop } from '../lib/workshop'
import { nextScramble } from '../lib/scramble'
import { setSettings, useSettings } from '../lib/settings'
import { effective } from '../lib/time'
import { toast } from '../lib/toast'
import { FocusView } from './FocusView'
import { LabView } from './LabView'
import type { TimerSaveInput, TimerViewProps } from './timerTypes'

type TimerProps = { onFocusChange: (focused: boolean) => void }

export function TimerPage(props: TimerProps) {
  const { sessions, session } = useSessionData()
  const { drill } = useSettings()
  const { practice } = useWorkshop()
  const [target, setTarget] = useState(() => {
    const event = new URLSearchParams(location.hash.split('?')[1]).get('event')
    return EVENTS.find(e => e.id === event)
  })
  const started = useRef(false)
  useEffect(() => {
    if (!target || !session || started.current) return
    started.current = true
    const usable = (s: typeof session) => s.event === target.id && !s.archived &&
      s.id !== drill?.sessionId && s.id !== practice?.sessionId
    const existing = usable(session) ? session : sessions.find(usable)
    history.replaceState(history.state, '', '#/timer')
    void (async () => {
      try {
        const sessionId = existing?.id ?? await createSession(target.short, target.id)
        if (location.hash === '#/timer') setSettings({ sessionId })
      } catch { toast('Could not open the requested puzzle.') }
      finally { setTarget(undefined) }
    })()
  }, [target, session, sessions, drill, practice])
  return target ? <p role="status">Opening {target.name}…</p> : <ActiveTimer {...props} />
}

/** Owns the scramble and saving; shows the Lab view when a smart cube is connected on a 3x3 event. */
function ActiveTimer({ onFocusChange }: TimerProps) {
  const settings = useSettings()
  const data = useSessionData()
  const devices = useDevices()
  const event = data.session?.event ?? '333'
  // drill mode belongs to the drill session; picking another session from the menu pauses it
  const drill = settings.drill && settings.drill.sessionId === data.session?.id ? settings.drill : null
  const drillKind = drill?.kind
  const drillCases = drill?.cases
  const { extras, practice } = useWorkshop()
  const pack = !drill && practice && practice.sessionId === data.session?.id
    ? extras.find(x => x.id === practice.id) : undefined
  const pool = pack?.kind === 'puzzle' && pack.event === event ? pack.scrambles : undefined
  const source = useMemo(() => ({ event, drillKind, drillCases, pool }), [event, drillKind, drillCases, pool])
  const [scramble, setScramble] = useState<{ text: string; source: typeof source } | null>(null)
  const current = scramble?.source === source ? scramble.text : null
  const [scrambleError, setScrambleError] = useState(false)
  const scrambleRef = useRef(scramble)
  const history = useRef<string[]>([])
  useEffect(() => {
    scrambleRef.current = scramble
  })

  // only the newest request may set the scramble: a slow normal scramble must not land on top of a drill one
  const requestRef = useRef(0)
  const load = useCallback(() => {
    const request = ++requestRef.current
    const cur = scrambleRef.current
    const { event, drillKind, drillCases, pool } = source
    ;(drillKind ? drillScramble(drillKind, drillCases) : pool ? Promise.resolve(pool[Math.floor(Math.random() * pool.length)]) : nextScramble(event))
      .then((text) => {
        if (request !== requestRef.current) return
        setScrambleError(false)
        if (cur?.source === source) history.current = [cur.text, ...history.current].slice(0, 20)
        setScramble({ text, source })
      })
      .catch(() => request === requestRef.current && setScrambleError(true))
  }, [source])

  useEffect(() => {
    history.current = []
    load()
  }, [load])

  const previous = () => {
    const [prev, ...rest] = history.current
    if (!prev) return toast('No earlier scramble in this sitting')
    requestRef.current++
    history.current = rest
    setScrambleError(false)
    setScramble({ text: prev, source })
  }

  const sessionId = data.session?.id
  const { method } = settings
  const [record, setRecord] = useState<number>()
  const best = data.stats.best
  const save = useCallback(
    (r: TimerSaveInput, onError?: () => void) => {
      if (sessionId == null || !current) return onError?.()
      void addSolve({
        sessionId,
        time: Math.round(r.time),
        penalty: r.penalty,
        scramble: current,
        event,
        date: Date.now(),
        splits: r.splits && r.splits.length > 1 ? r.splits.map(Math.round) : undefined,
        method: r.splits?.length === 4 ? method : undefined,
        solution: r.solution,
        moves: r.moves,
        rotations: r.rotations?.length ? r.rotations : undefined,
        source: r.source,
        drill: drillKind,
      }).then((id) => {
        if (r.solution) { setScramble(null); load() }
        if (!r.solution && !drillKind && best != null && effective(Math.round(r.time), r.penalty) < best) setRecord(id)
      }).catch(() => {
        onError?.()
        toast('Could not save this solve. Check available storage.')
      })
      if (!r.solution) load()
    },
    [sessionId, current, event, drillKind, load, method, best],
  )

  const lab = devices.cube != null && supportsSmartTimer(event)

  const latest = data.solves.at(-1)
  const pb = record != null && latest?.id === record && effective(latest.time, latest.penalty) === best
  useEffect(() => {
    if (record == null) return
    const timeout = setTimeout(() => setRecord(undefined), 2400)
    return () => clearTimeout(timeout)
  }, [record])

  const shared: TimerViewProps = {
    data, settings, drill, onFocusChange, personalBest: pb, scrambleError, onPrevious: previous, save,
    onNewScramble: () => {
      // A replacement scramble must not reset an FMC editor after the user starts typing.
      if (event === '333fm') setScramble(null)
      load()
    },
    scramble: current,
  }
  if (event === '333fm') return <FewestMoves key={sessionId + event + scramble?.text} {...shared} />
  return lab ? <LabView {...shared} /> : <FocusView key={event} {...shared} />
}
