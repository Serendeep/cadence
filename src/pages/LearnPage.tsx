import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../lib/db'
import { formatSolve } from '../lib/time'
import { Alg } from 'cubing/alg'
import { Twisty } from '../components/Cube'
import { useSessionData } from '../hooks/useSessionData'
import { EVENTS, eventById } from '../lib/events'
import { lessons, type Lesson } from '../lib/lessons'
import { DRILL_NAMES, PLL_CASES, OLL_CASES } from '../lib/drills'
import { startDrill } from '../lib/drillMode'
import { recordAttempt, useReviews, useWorkshop, type Review } from '../lib/workshop'
import { toast } from '../lib/toast'
import { DRILL_KINDS, type Solve } from '../lib/types'

export default function LearnPage() {
  const data = useSessionData()
  const query = new URLSearchParams(location.hash.split('?')[1])
  const [choice, setChoice] = useState(query.get('event'))
  const event = eventById(choice ?? data.session?.event ?? '333')
  const solveId = Number(query.get('solve'))
  const solve = solveId ? data.solves.find(s => s.id === solveId && s.event === event.id) : undefined
  return <div className="page learn">
    <div className="pagehead">
      <h1>Learn</h1>
      <select aria-label="Learning puzzle" value={event.id} onChange={e => setChoice(e.target.value)}>
        {EVENTS.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
      </select>
    </div>
    {!data.loading && <Library key={event.id} event={event.id} solve={solve} />}
  </div>
}

function Library({ event, solve }: { event: string; solve?: Solve }) {
  const { packs } = useWorkshop()
  const { reviews, update } = useReviews(event)
  const savedIds = Object.keys(reviews).filter(id => /^solve-\d+$/.test(id) && (reviews[id].saved || reviews[id].tries || reviews[id].note)).join(',')
  const retries = useLiveQuery(async () => {
    if (!savedIds) return []
    const records = await db.solves.bulkGet(savedIds.split(',').map(id => Number(id.slice(6))))
    return records.filter((s): s is Solve => s?.event === event && s.id !== solve?.id)
  }, [event, savedIds, solve?.id])
  const cube = event === '333' || event === '333oh'
  const groups = useMemo(() => {
    const groups: { name: string; items: Lesson[] }[] = [{ name: 'Essentials', items: lessons(event) }]
    const retry = (s: Solve): Lesson => ({ id: 'solve-' + s.id, title: s === solve ? 'Retry this scramble' : formatSolve(s) + ' · ' + new Date(s.date).toLocaleDateString(), steps: [
      'Set up the scramble on your puzzle. Find one point where you hesitated.',
      'Try it slowly. Reset to the same scramble and plan through that point.',
      'Repeat at your usual pace. These attempts stay out of your session times.',
    ] })
    if (solve) groups.unshift({ name: 'From Solves', items: [retry(solve)] })
    if (retries?.length) groups.push({ name: 'Previous scrambles', items: retries.map(retry) })
    for (const pack of packs.filter(p => p.event === event)) groups.push({ name: pack.title, items: pack.lessons.map(l => ({ ...l, id: pack.id + '/' + l.id })) })
    if (cube) for (const [name, cases] of Object.entries({ OLL: OLL_CASES, PLL: PLL_CASES })) {
      groups.push({ name, items: Object.entries(cases).map(([id, alg]) => ({
        id: name + id, title: name + ' ' + id, alg,
        steps: [name === 'OLL' ? 'Look at the pattern of top-colour stickers, including the sides.' : 'Find matching pairs and bars around the sides of the top layer.', 'Copy the starting angle. Step through the moves and watch the pieces return.', 'Hide the moves and recognise the case before turning.'],
      })) })
    }
    return groups
  }, [event, solve, packs, cube, retries])
  const [expanded, expand] = useState(false)
  const [selected, select] = useState(groups[0].items[0].id)
  const [filter, setFilter] = useState('All')
  const [now, setNow] = useState(Date.now)
  const all = groups.flatMap(g => g.items)
  const due = (l: Lesson) => (reviews[l.id]?.due ?? Infinity) <= now
  const visible = (l: Lesson) => filter === 'All' || (filter === 'Saved' ? reviews[l.id]?.saved : due(l))
  const item = all.find(l => l.id === selected) ?? all[0]
  const replay = item.id === 'solve-' + solve?.id ? solve : retries?.find(s => item.id === 'solve-' + s.id)
  const review = reviews[item.id] ?? {}
  const next = all.slice(all.indexOf(item) + 1).find(visible) ?? all.find(visible)
  return <div className="study">
    <button className="btn lesson-picker" aria-expanded={expanded} onClick={() => expand(!expanded)}>{expanded ? 'Close lessons' : 'Browse lessons'} · {all.length}</button>
    <aside className={'library' + (expanded ? ' expanded' : '')}>
      <div className="study-actions">{['All', 'Saved', 'Due'].map(f => <button key={f} className="textbtn" aria-pressed={filter === f} onClick={() => {
        setFilter(f)
        setNow(Date.now())
      }}>{f}{f === 'Due' && ' · ' + all.filter(due).length}</button>)}</div>
      <div className="syllabus">
        {groups.map((g,i) => {
          const list = g.items.filter(visible)
          return list.length > 0 && <details key={i} open={i === 0 || filter !== 'All' || list.includes(item)}>
            <summary>{g.name} · {list.length}</summary>
            {list.map(l => <button key={l.id} aria-current={l === item ? 'step' : undefined} onClick={() => { select(l.id); expand(false) }}>{l.title}<span>{reviews[l.id]?.streak ? '✓' : ''}</span></button>)}
          </details>
        })}
        {!all.some(visible) && <p className="dim">{filter === 'Due' ? 'No reviews due.' : 'Save a lesson to find it here.'}</p>}
      </div>
      <a className="textbtn" href="#/settings/extensions">Add lesson packs</a>
    </aside>
    <div className="lesson">
      <LessonView key={item.id} item={item} event={event} review={review} scramble={replay?.scramble}
        change={r => { update(item.id, r); setNow(Date.now()) }} next={next && next !== item ? () => select(next.id) : undefined} />
      {cube && <details className="practice-links"><summary>Timed practice</summary>
        <p className="dim">Open a separate practice session. Your main averages stay unchanged.</p>
        <div className="study-actions">{DRILL_KINDS.map(kind => <button className="btn" key={kind} onClick={() => void startDrill(kind, event).then(() => location.assign('#/timer'), () => toast('Could not start practice.'))}>{DRILL_NAMES[kind]}</button>)}</div>
      </details>}
    </div>
  </div>
}

function LessonView({ item, event, review, scramble, change, next }: {
  item: Lesson; event: string; review: Review; scramble?: string; change: (r: Review) => void; next?: () => void
}) {
  const [speed, setSpeed] = useState(1)
  const [hidden, hide] = useState(false)
  const [step, go] = useState(0)
  const [attempts, setAttempts] = useState<boolean[]>([])
  const [solution, setSolution] = useState('')
  const setup = useMemo(() => item.alg ? new Alg(item.alg).invert().toString() : scramble, [item.alg, scramble])
  const practice = step === item.steps.length
  const result = attempts.length === 3
  const rate = (clean: boolean) => {
    setAttempts([...attempts, clean])
    change(recordAttempt(review, clean, Date.now()))
  }
  return <>
    <div className="lesson-title"><h2>{item.title}</h2><button className="btn ghost" aria-pressed={!!review.saved} onClick={() => change({ ...review, saved: !review.saved })}>{review.saved ? 'Saved' : 'Save'}</button></div>
    {setup && <div className="demonstration">
      <Twisty event={event} setup={setup} alg={item.alg} controls={item.alg ? 'lesson' : false} speed={speed} visualization={event === 'clock' || event === 'sq1' ? '2D' : '3D'} label={item.title} />
      {item.alg && <div className="study-actions">
        <button className="textbtn" onClick={() => hide(!hidden)}>{hidden ? 'Show moves' : 'Hide moves'}</button>
        <select aria-label="Playback speed" value={speed} onChange={e => setSpeed(Number(e.target.value))}>{[0.5, 1, 1.5, 2].map(n => <option value={n} key={n}>{n}×</option>)}</select>
      </div>}
      <div className="mono" style={{ visibility: hidden ? 'hidden' : 'visible' }}>{scramble ?? item.alg}</div>
    </div>}
    <div className="lesson-step" aria-live="polite">
      {!practice ? <>
        <small>Step {step + 1} of {item.steps.length}</small>
        <p key={step}>{item.steps[step]}</p>
      </> : result ? <>
        <small>Set complete</small>
        <p>{attempts.filter(Boolean).length} of 3 clean · Review {new Date(review.due!).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</p>
      </> : <><small>Attempt {attempts.length + 1} of 3</small><p>Try from memory. How did it go?</p></>}
      <div className="study-actions">
        {step > 0 && <button className="btn ghost" onClick={() => go(step - 1)}>Back</button>}
        {!practice ? <button className="btn primary" onClick={() => go(step + 1)}>{step + 1 === item.steps.length ? 'Practise' : 'Next step'}</button> :
          result ? <><button className="btn" onClick={() => setAttempts([])}>Repeat set</button>{next && <button className="btn primary" onClick={next}>Next lesson</button>}</> :
          <><button className="btn" onClick={() => rate(false)}>Needs work</button><button className="btn primary" onClick={() => rate(true)}>Clean</button></>}
      </div>
    </div>
    {event === '333fm' && <label>Solution · {solution.trim() ? solution.trim().split(/\s+/).filter(m => /^[URFDLB]w?[2']?$/.test(m)).length : 0} face or wide turns
      <input type="text" value={solution} onChange={e => setSolution(e.target.value)} placeholder="R U R' …" /></label>}
    <details className="practice-links"><summary>Notes{review.note && ' · Saved'}</summary>
      <textarea aria-label="Lesson notes" value={review.note ?? ''} maxLength={2000} onChange={e => change({ ...review, note: e.target.value })} />
    </details>
  </>
}
