import { useMemo } from 'react'
import { drillFor, findings, measure, type Finding, type FindingKind } from '../lib/coach'
import { METHOD_PHASES, type Method } from '../lib/cfop'
import { startDrill } from '../lib/drillMode'
import { setSettings, useSettings, type CoachFocus } from '../lib/settings'
import { formatMs } from '../lib/time'
import { toast } from '../lib/toast'
import type { DrillKind, Solve } from '../lib/types'

const NAMES = { consistency: 'Slow solves', warmup: 'Warm-up', fatigue: 'Late-sitting slowdown' } as const

const focusName = (f: CoachFocus, method: Method) => (f.kind.startsWith('phase-') ? METHOD_PHASES[method][Number(f.kind.slice(6))] : NAMES[f.kind as keyof typeof NAMES])

const shortDate = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })

interface Progress {
  count: number
  now: number | null
}

/** Before and after for the finding being worked on. */
function useProgress(focus: CoachFocus | null, solves: readonly Solve[], method: Method): Progress | null {
  return useMemo(() => {
    if (!focus) return null
    const since = solves.filter((s) => s.date >= focus.since)
    return { count: since.length, now: measure(focus.kind, since, method) }
  }, [focus, solves, method])
}

function ProgressLine({ focus, progress, method }: { focus: CoachFocus; progress: Progress; method: Method }) {
  const { now, count } = progress
  if (now == null) {
    return (
      <p className="coach-progress">
        {focusName(focus, method)} was <b className="num">{formatMs(focus.baseline)} s</b> when you started on {shortDate(focus.since)}. {count} {count === 1 ? 'solve' : 'solves'} since. A few more solves will show the change.
      </p>
    )
  }
  return (
    <p className="coach-progress">
      {focusName(focus, method)}: <b className="num">{formatMs(focus.baseline)}</b> → <b className={`num ${now <= focus.baseline ? 'good' : 'bad'}`}>{formatMs(now)} s</b> over {count} solves since {shortDate(focus.since)}.
    </p>
  )
}

// guided drills for the CFOP phases a generated scramble can set up; the first is the main one
const PRACTICE: Partial<Record<FindingKind, { kind: DrillKind; label: string }[]>> = {
  'phase-1': [{ kind: 'f2l', label: 'Practise this' }, { kind: 'lsll', label: 'Last slot only' }],
  'phase-2': [{ kind: 'oll', label: 'Practise this' }],
  'phase-3': [{ kind: 'pll', label: 'Practise this' }],
}

const practise = (kind: DrillKind, event: string) =>
  void startDrill(kind, event).then(() => location.assign('#/timer'), () => toast('Could not start the drill. Try again.'))

function DrillCard({ kind, method, event, onStart }: { kind: FindingKind; method: Method; event: string; onStart?: () => void }) {
  const drill = drillFor(kind, method)
  // the scrambles set up CFOP phases; Roux phase indices mean different steps
  const practice = method === 'cfop' && ['333', '333oh'].includes(event) ? PRACTICE[kind] ?? [] : []
  return (
    <div className="coach-drill">
      <h3>{drill.title} <span className="dim">· {drill.minutes} min</span></h3>
      <ol>
        {drill.steps.map((s) => <li key={s}>{s}</li>)}
      </ol>
      {(onStart || practice.length > 0) && (
        <div className="row">
          {onStart && <button type="button" className="btn primary" onClick={onStart}>Work on this</button>}
          {practice.map((p) => (
            <button key={p.kind} type="button" className="btn" onClick={() => practise(p.kind, event)}>{p.label}</button>
          ))}
        </div>
      )}
    </div>
  )
}

/** Coach in Insights: the biggest finding, its drill, and before/after for what the solver is working on. */
export function CoachSection({ event, session, solves }: { event: string; session?: string; solves: readonly Solve[] }) {
  const { coachFocus, method } = useSettings()
  const list = useMemo(() => findings(solves, method), [solves, method])
  const focus = coachFocus?.event === event && coachFocus.session === session ? coachFocus : null
  const progress = useProgress(focus, solves, method)
  const [top, ...others] = list
  if (!top && !focus) return null
  const start = (f: Finding) => setSettings({ coachFocus: { kind: f.kind, event, session, since: Date.now(), baseline: f.metric } })
  const rest = focus ? list.filter((f) => f.kind !== focus.kind) : others

  return (
    <section className="section coach" id="coach">
      <h2>Suggested practice</h2>
      {focus && progress ? (
        <>
          <div className="coach-focus">
            <ProgressLine focus={focus} progress={progress} method={method} />
            <button type="button" className="btn" onClick={() => setSettings({ coachFocus: null })}>Done with this</button>
          </div>
          <DrillCard kind={focus.kind} method={method} event={event} />
        </>
      ) : top ? (
        <>
          <p className="coach-headline">{top.title}</p>
          <p className="sub">{top.detail}</p>
          <DrillCard kind={top.kind} method={method} event={event} onStart={() => start(top)} />
        </>
      ) : (
        <p className="sub">
          Keep solving to compare your progress.
        </p>
      )}
      {rest.length > 0 && (
        <details className="coach-more">
          <summary>{rest.length} {focus ? 'other' : 'more'} {rest.length === 1 ? 'finding' : 'findings'}</summary>
          <ul>
            {rest.map((f) => (
              <li key={f.kind}><b>{f.title}.</b> {f.detail}</li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}
