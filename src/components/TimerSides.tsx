import { goalProgress } from '../lib/sessionGoal'
import type { Round } from '../lib/timerExtras'
import { ClockDials } from './ClockDials'
import { AnimatePresence, motion } from 'motion/react'
import { memo, useMemo } from 'react'
import { useEventSolves } from '../hooks/useSessionData'
import { eventById, isBlind, twistySupports } from '../lib/events'
import { setSettings, useSettings } from '../lib/settings'
import { useCalculation } from '../hooks/useCalculation'
import { rollingAverage, type SessionStats } from '../lib/stats'
import { DNF, formatMs, formatSolve, solveValue } from '../lib/time'
import type { Session, Solve } from '../lib/types'
import { useWorkshop } from '../lib/workshop'
import { arrange, widgets, type Layout, type Widget } from '../lib/layouts'
import { scrambledState } from '../lib/smartSolve'
import { TimerTools } from './TimerTools'
import { CubeNet, Twisty } from './Cube'
import { Segmented } from './Bits'
import '../styles/layouts.css'

const TREND = 50
const AVG_ROWS = [5, 12, 50, 100, 1000] as const

interface SidesProps {
  round?: Round
  scores?: number[]
  begin?: (count?: 3 | 5) => void
  layout: Layout
  sides?: boolean
  busy: boolean
  scramble: string | null
  session: Session | undefined
  solves: Solve[]
  values: number[]
  stats: SessionStats
  decimals: 2 | 3
}

export const TimerWidgets = memo(function TimerWidgets({ layout, session, solves, values, stats, decimals, sides = false, busy, scramble, round, scores, begin }: SidesProps) {
  const { sideScope, scramblePreview } = useSettings()
  const { seconds } = useWorkshop()
  const { before, after } = arrange(layout, scramblePreview, sides)
  const event = session?.event ?? '333'
  const scoped = layout.trend || layout.averages || (layout.stats ?? layout.averages)
  const eventSolves = useEventSolves(event, scoped && sideScope === 'event')
  const eventValues = useMemo(() => eventSolves?.map(solveValue) ?? [], [eventSolves])
  const eventStats = useCalculation('stats', eventValues)
  const [shownValues, shown] = sideScope === 'event' && eventSolves && eventStats ? [eventValues, eventStats] : [values, stats]
  const scopeSlot = [...before, ...after].find(slot => slot === 'averages' || slot === 'stats' || slot === 'trend')

  function content(slot: Widget, large: boolean) {
    if (slot === 'extensions') return <TimerTools key={session?.id} values={values} event={event} scramble={scramble} round={round} scores={scores ?? []} begin={begin} />
    if (slot === 'preview' && busy) return null
    if (slot === 'preview' && event === 'clock') return scramble && <ClockDials key={scramble} scramble={scramble} />
    if (slot === 'preview') return !isBlind(event) && scramble && <Preview event={event} scramble={scramble} large={large} />
    if (slot === 'goals') {
      if (session?.goal != null) return <div>Goal · {goalProgress(session, solves)}</div>
      if (isBlind(event) || event === '333fm') return <a href="#/solves">Set a session goal</a>
      const last = values.at(-1)
      return <div>Goal · under {seconds}s {last != null && <b className={last < seconds * 1000 ? 'good' : 'bad'}>{formatMs(last, decimals)}</b>}</div>
    }
    if (!solves.length) return null
    if (slot === 'recent') return <RecentList layout={layout} solves={solves} values={values} best={stats.best} />
    if (slot === 'trend') return <Trend values={shownValues} />
    if (slot === 'stats') return <div className="sidefoot">
      <span>solves <b>{shown.count}</b></span>
      <span>best <b>{formatMs(shown.best, decimals)}</b></span>
      <span>mean <b>{formatMs(shown.mean, decimals)}</b></span>
      {shown.sd != null && <span>σ <b>{formatMs(shown.sd, decimals)}</b></span>}
      <span>worst <b>{formatMs(shown.worst, decimals)}</b></span>
      {shown.dnf > 0 && <span>DNF <b>{shown.dnf}</b></span>}
    </div>
    return (
      <table className="avgtable num">
        <thead>
          <tr><th /><th>current</th><th>best</th></tr>
        </thead>
        <tbody>
          {shown.mo3 != null && <tr><th>mo3</th><td>{formatMs(shown.mo3, decimals)}</td><td /></tr>}
          {AVG_ROWS.filter((n) => shown.count >= n).map((n) => (
            <tr key={n}>
              <th>ao{n}</th>
              <td>{formatMs(shown.current[n], decimals)}</td>
              {/* red only when the current average is the best one */}
              <td className={shown.current[n] != null && shown.current[n] === shown.bestAvg[n] ? 'acc' : 'faded'}>{formatMs(shown.bestAvg[n], decimals)}</td>
            </tr>
          ))}
          <tr><th>single</th><td>{formatMs(shownValues.at(-1), decimals)}</td><td className={shownValues[shownValues.length - 1] === shown.best ? 'acc' : 'faded'}>{formatMs(shown.best, decimals)}</td></tr>
        </tbody>
      </table>
    )
  }

  function group(slots: Widget[], position: string) {
    if (!slots.length) return null
    return <div className={'side chrome widget-group ' + position} inert={busy}>
      {slots.map(slot => {
        const large = layout.large?.includes(slot) ?? false
        return <section key={slot} aria-label={widgets[slot]} className={large ? 'large' : undefined}>
          {slot === scopeSlot && solves.length > 0 && <Segmented
            id="side-scope" label="Scope" value={sideScope} onChange={v => setSettings({ sideScope: v })}
            options={[{ value: 'session', label: session?.name ?? 'Session' }, { value: 'event', label: 'All ' + eventById(event).short }]}
          />}
          {content(slot, large)}
        </section>
      })}
    </div>
  }
  return <>{group(before, 'left')}{group(after, sides ? 'right' : 'below')}</>
})

function Preview({ event, scramble, large }: { event: string; scramble: string; large: boolean }) {
  const puzzle = eventById(event)
  const state = useMemo(() => puzzle.is3x3 ? scrambledState(scramble) : null, [puzzle, scramble])
  if (state) return <CubeNet state={state} size={large ? 14 : 9} />
  return twistySupports(event) && <Twisty event={event} setup={scramble} label={'Scramble preview for ' + puzzle.name} />
}

function RecentList({ layout, solves, values, best }: { layout: Layout; solves: Solve[]; values: number[]; best: number | null }) {
  const start = Math.max(0, solves.length - layout.recent)
  const rows = solves.slice(start).map((s, k) => ({ s, i: start + k })).reverse()
  return (
    <>
      <h3>Recent solves</h3>
      <ol>
        <AnimatePresence initial={false}>
          {rows.map(({ s, i }) => (
            <motion.li key={s.id ?? i} layout="position" initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }}>
              <span className="idx">{i + 1}</span>
              <span className={`num ${values[i] === best ? 'acc' : ''}`}>{formatSolve(s)}</span>
            </motion.li>
          ))}
        </AnimatePresence>
      </ol>
    </>
  )
}

const W = 220
const H = 64

/** Last 50 times as dots with the rolling ao5 drawn through them. DNFs sit on the top edge. */
export function Trend({ values }: { values: number[] }) {
  const { dots, line } = useMemo(() => {
    const vals = values.slice(-TREND)
    const ao5 = rollingAverage(values.slice(-TREND - 4), 5).slice(-TREND)
    const finite = vals.filter((v) => v !== DNF)
    if (finite.length < 5) return { dots: [], line: '' }
    const lo = Math.min(...finite)
    const hi = Math.max(...finite)
    const span = hi - lo || 1
    const x = (i: number) => (i / Math.max(1, vals.length - 1)) * (W - 6) + 3
    const y = (v: number) => (v === DNF ? 3 : 3 + (1 - (v - lo) / span) * (H - 6))
    let line = ''
    let pen = false
    ao5.forEach((v, i) => {
      if (v == null || v === DNF) return void (pen = false)
      line += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(Math.min(v, hi)).toFixed(1)}`
      pen = true
    })
    return { dots: vals.map((v, i) => ({ cx: x(i), cy: y(v), dnf: v === DNF })), line }
  }, [values])
  if (!dots.length) return null
  return (
    <svg className="trend" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Last ${dots.length} solves with the rolling average of 5`}>
      {dots.map((d, i) => <circle key={i} cx={d.cx} cy={d.cy} r={1.8} className={d.dnf ? 'dnf' : ''} />)}
      {line && <path d={line} />}
    </svg>
  )
}
