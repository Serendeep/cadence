import { AnimatePresence, motion } from 'motion/react'
import { memo, useMemo } from 'react'
import { useEventSolves } from '../hooks/useSessionData'
import { eventById } from '../lib/events'
import { setSettings, useSettings } from '../lib/settings'
import { useCalculation } from '../hooks/useCalculation'
import { rollingAverage, type SessionStats } from '../lib/stats'
import { DNF, formatMs, formatSolve, solveValue } from '../lib/time'
import type { Session, Solve } from '../lib/types'
import type { Layout } from '../lib/workshop'
import { Segmented } from './Bits'

const TREND = 50
const AVG_ROWS = [5, 12, 50, 100, 1000] as const

interface SidesProps {
  layout: Layout
  session: Session | undefined
  solves: Solve[]
  values: number[]
  stats: SessionStats
  decimals: 2 | 3
}

/** Recent times on the left, averages and a trend on the right; CSS shows them only where they clear the time. */
export const TimerSides = memo(function TimerSides({ layout, session, solves, values, stats, decimals }: SidesProps) {
  const { sideScope } = useSettings()
  const event = session?.event ?? '333'
  const eventSolves = useEventSolves(event, (layout.trend || layout.averages) && sideScope === 'event')
  const eventValues = useMemo(() => eventSolves?.map(solveValue) ?? [], [eventSolves])
  const eventStats = useCalculation('stats', eventValues)
  if (!solves.length) return null
  // until every solve of the event has loaded, the session's numbers stand in
  const [shownValues, shown] = sideScope === 'event' && eventSolves && eventStats ? [eventValues, eventStats] : [values, stats]
  return (
    <>
      {layout.recent > 0 && <RecentList layout={layout} solves={solves} values={values} best={stats.best} />}
      {(layout.trend || layout.averages) && <aside className={'side chrome ' + (layout.swap ? 'left' : 'right')} aria-label="Statistics">
        <Segmented
          id="side-scope"
          label="Scope"
          value={sideScope}
          onChange={(v) => setSettings({ sideScope: v })}
          options={[
            { value: 'session', label: session?.name ?? 'Session' },
            { value: 'event', label: `All ${eventById(event).short}` },
          ]}
        />
        {layout.trend && <Trend values={shownValues} />}
        {layout.averages && <>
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
        <div className="sidefoot">
          <span>mean <b className="num">{formatMs(shown.mean, decimals)}</b></span>
          {shown.sd != null && <span>σ <b className="num">{formatMs(shown.sd, decimals)}</b></span>}
          <span>worst <b className="num">{formatMs(shown.worst, decimals)}</b></span>
          {shown.dnf > 0 && <span>DNF <b className="num">{shown.dnf}</b></span>}
        </div>
        </>}
      </aside>}
    </>
  )
})

function RecentList({ layout, solves, values, best }: { layout: Layout; solves: Solve[]; values: number[]; best: number | null }) {
  const start = Math.max(0, solves.length - layout.recent)
  const rows = solves.slice(start).map((s, k) => ({ s, i: start + k })).reverse()
  return (
    <aside className={'side chrome ' + (layout.swap ? 'right' : 'left')} aria-label="Recent solves">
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
    </aside>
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
