import { useCallback, useEffect, useRef, useState } from 'react'
import { useSessionData } from '../hooks/useSessionData'
import { addSolve } from '../lib/db'
import { useDevices } from '../lib/deviceStore'
import { FewestMoves } from '../components/FewestMoves'
import { eventById, isBlind } from '../lib/events'
import { drillScramble } from '../lib/drills'
import { useWorkshop } from '../lib/workshop'
import { nextScramble } from '../lib/scramble'
import { useSettings } from '../lib/settings'
import { effective } from '../lib/time'
import { toast } from '../lib/toast'
import type { DrillKind } from '../lib/types'
import { FocusView } from './FocusView'
import { LabView } from './LabView'
import type { TimerSaveInput, TimerViewProps } from './timerTypes'

/** Owns the scramble and saving; shows the Lab view when a smart cube is connected on a 3x3 event. */
export function TimerPage({ onFocusChange }: { onFocusChange: (f: boolean) => void }) {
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
  const [scramble, setScramble] = useState<{ text: string; event: string; drill?: DrillKind } | null>(null)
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
    ;(drillKind ? drillScramble(drillKind, drillCases) : pool ? Promise.resolve(pool[Math.floor(Math.random() * pool.length)]) : nextScramble(event))
      .then((text) => {
        if (request !== requestRef.current) return
        setScrambleError(false)
        const cur = scrambleRef.current
        if (cur && cur.event === event && cur.drill === drillKind) history.current = [cur.text, ...history.current].slice(0, 20)
        setScramble({ text, event, drill: drillKind })
      })
      .catch(() => request === requestRef.current && setScrambleError(true))
  }, [event, drillKind, drillCases, pool])

  useEffect(() => {
    history.current = []
    load()
  }, [load])

  const previous = () => {
    const [prev, ...rest] = history.current
    if (!prev) return toast('No earlier scramble in this sitting')
    history.current = rest
    setScramble({ text: prev, event, drill: drillKind })
  }

  const sessionId = data.session?.id
  const { method } = settings
  const [record, setRecord] = useState<number>()
  const best = data.stats.best
  const save = useCallback(
    (r: TimerSaveInput, onError?: () => void) => {
      const scr = scrambleRef.current
      if (sessionId == null || !scr) return
      void addSolve({
        sessionId,
        time: Math.round(r.time),
        penalty: r.penalty,
        scramble: scr.text,
        event: scr.event,
        date: Date.now(),
        splits: r.splits && r.splits.length > 1 ? r.splits.map(Math.round) : undefined,
        method: r.splits?.length === 4 ? method : undefined,
        solution: r.solution,
        moves: r.moves,
        rotations: r.rotations?.length ? r.rotations : undefined,
        source: r.source,
        drill: scr.drill,
      }).then((id) => {
        if (r.solution) { setScramble(null); load() }
        if (!r.solution && !scr.drill && best != null && effective(Math.round(r.time), r.penalty) < best) setRecord(id)
      }).catch(() => {
        onError?.()
        toast('Could not save this solve. Check available storage.')
      })
      if (!r.solution) load()
    },
    [sessionId, load, method, best],
  )

  const lab = devices.cube != null && eventById(event).is3x3 && !isBlind(event) && event !== '333fm'
  useEffect(() => {
    if (lab) onFocusChange(false)
  }, [lab, onFocusChange])

  const latest = data.solves.at(-1)
  const pb = record != null && latest?.id === record && effective(latest.time, latest.penalty) === best
  useEffect(() => {
    if (record == null) return
    const timeout = setTimeout(() => setRecord(undefined), 2400)
    return () => clearTimeout(timeout)
  }, [record])

  const shared: TimerViewProps = {
    data, settings, drill, personalBest: pb, scrambleError, onNewScramble: load, onPrevious: previous, save,
    scramble: scramble?.event === event && scramble.drill === drillKind ? scramble.text : null,
  }
  if (event === '333fm') return <FewestMoves key={sessionId + event + scramble?.text} {...shared} />
  return lab ? <LabView {...shared} /> : <FocusView key={event} {...shared} onFocusChange={onFocusChange} />
}
