import { lazy, Suspense, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useSessionData } from '../hooks/useSessionData'
import { enabled, useWorkshop, type Tool } from '../lib/workshop'
import { formatMs } from '../lib/time'
import { median } from '../lib/stats'
import { attempts, metrics, newRound, raceDelta, summary, type Metric, type Round } from '../lib/timerExtras'
import { closeStream, openStream } from '../lib/streamClock'
import { useSettings } from '../lib/settings'
import { toast } from '../lib/toast'
import { Dialog } from './Dialog'

const Cross = lazy(() => import('./CrossPlanner').then(m => ({ default: m.CrossPlanner })))
const Studio = lazy(() => import('./MoveStudio').then(m => ({ default: m.MoveStudio })))

export function StreamButton() {
  useEffect(() => {
    window.addEventListener('pagehide', closeStream)
    return () => {
      window.removeEventListener('pagehide', closeStream)
      closeStream()
    }
  }, [])
  return <button type="button" className="textbtn" onClick={() => {
    if (!openStream()) toast('Allow popups to open the capture window.')
  }}>Open OBS window</button>
}

function Race() {
  const { values, solves, session } = useSessionData()
  const [challenge, start] = useState<(Round & { time: number })>()
  const baseline = values.length >= 12 ? median(values.slice(-12)) : null
  const scores = challenge ? attempts(solves, challenge) : []
  const [target, set] = useState<{ time: number; index: number }>()
  const latest = values.at(-1)
  function chooseOpponent(choice: string) {
    if (choice === 'median' && baseline != null && session?.id != null) {
      set(undefined)
      start({ ...newRound(session.id, 5), time: baseline })
      return
    }
    start(undefined)
    const time = values.at(-Number(choice))
    if (time != null) set({ time, index: values.length })
  }
  const result = target && values.length > target.index && latest != null
  return <>
    {challenge && <span aria-live="polite">Beat {formatMs(challenge.time)} · {scores.length}/5 · {scores.filter(v => v < challenge.time).length} wins
      {scores.length > 0 && <b> · {raceDelta(scores[scores.length - 1], challenge.time)}</b>}
    </span>}
    {challenge && <button className="textbtn" onClick={() => start(undefined)}>{scores.length === 5 ? 'Done' : 'End race'}</button>}
    {target && <span>Race {formatMs(target.time)} {result && <b>{raceDelta(latest, target.time)}</b>}</span>}
    <select aria-label="Race a previous solve" value="" onChange={e => chooseOpponent(e.target.value)}>
      <option value="" disabled>{target || challenge ? 'Change opponent' : 'Race a solve'}</option>
      <option value="median" disabled={baseline == null}>Five against median · {baseline == null ? '12 solves needed' : formatMs(baseline)}</option>
      {values.slice(-12).reverse().map((time, i) => <option value={i + 1} disabled={!Number.isFinite(time)} key={i}>
        {i === 0 ? 'Last' : i + 1 + ' back'} · {formatMs(time)}
      </option>)}
    </select>
  </>
}

interface Props {
  event: string
  scramble: string | null
  round?: Round
  scores: number[]
  begin?: (count?: 3 | 5) => void
}

export function ExtraTools({ event, scramble, round, scores, begin }: Props) {
  const p = useWorkshop()
  const data = useSessionData()
  const { input, drill } = useSettings()
  const [modal, show] = useState<'Cross planner' | 'Move studio'>()
  const [metric, setMetric] = useState<Metric>('Median')
  const on = (id: Tool) => enabled(p, event, id)
  const cross = on('cross') && ['333', '333oh'].includes(event)
  const finished = scores.length === round?.count
  return <>
    {on('previous') && event !== '333fm' && drill?.sessionId !== data.session?.id && (data.values.length ? <Race key={data.session?.id} /> : <span>Record a solve to race it</span>)}
    {on('metric') && <label>
      <select aria-label="Statistic" value={metric} onChange={e => setMetric(e.target.value as Metric)}>
        {metrics.map(m => <option key={m}>{m}</option>)}
      </select> · {p.average} · {summary(metric, data.values, p.average)}
    </label>}
    {on('competition') && begin && drill?.sessionId !== data.session?.id && event !== '333fm' && (round ? <>
      <span className="num">{scores.length}/{round.count} · {scores.map(v => formatMs(v)).join(' · ')}
        {finished && <b> · {round.count === 3 ? 'mo3' : 'ao5'} {summary(round.count === 3 ? 'Mean' : 'Average', scores, round.count)}</b>}
      </span>
      <button className="textbtn" onClick={() => begin()}>{finished ? 'Done' : 'End round'}</button>
    </> : <>
      <button className="textbtn" onClick={() => begin(5)}>Start ao5</button>
      <button className="textbtn" onClick={() => begin(3)}>Start mo3</button>
    </>)}
    {on('stream') && (!begin || input !== 'typing') && <StreamButton />}
    {cross && <button className="textbtn" disabled={!scramble} onClick={() => show('Cross planner')}>Plan cross</button>}
    {on('studio') && <button className="textbtn" onClick={() => show('Move studio')}>Move studio</button>}
    {modal && createPortal(<div onPointerDown={e => e.stopPropagation()} onPointerUp={e => e.stopPropagation()}><Dialog title={modal} onClose={() => show(undefined)}>
      <div className="pack-preview">
        <Suspense fallback={<p role="status">Loading…</p>}>
          {modal === 'Cross planner' ? <Cross scramble={scramble ?? ''} />
            : <Studio solve={data.latest} event={event} scramble={scramble ?? ''} />}
        </Suspense>
        <div className="row"><button className="btn" onClick={() => show(undefined)}>Close</button></div>
      </div>
    </Dialog></div>, document.body)}
  </>
}
