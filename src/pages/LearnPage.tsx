import { parseSolution, solutionLimit } from '../lib/puzzleTiming'
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../lib/db'
import { formatSolve } from '../lib/time'
import { LessonPlayer } from '../components/LessonPlayer'
import { useSessionData } from '../hooks/useSessionData'
import { eventById, isBlind } from '../lib/events'
import { solveGuides } from '../lib/solveGuides'
import { curriculum } from '../lib/curriculum'
import { lessonStep, resume } from '../lib/study'
import { startingMoves } from '../lib/packMoves'
import { RecognitionQuiz } from '../components/RecognitionQuiz'
import { LessonNotebook } from '../components/LessonNotebook'
import { resolveLesson, type Lesson } from '../lib/lessons'
import { DRILL_NAMES, PLL_CASES, OLL_CASES } from '../lib/drills'
import { startDrill } from '../lib/drillMode'
import { recordAttempt, useReviews, usePuzzleChoices, useLessonPacks, type Review } from '../lib/workshop'
import { toast } from '../lib/toast'
import { DRILL_KINDS, type DrillKind, type Solve } from '../lib/types'
import '../styles/learn.css'

const PracticeSets = lazy(() => import('../components/PracticeSets'))

function practise(event: string, kind: DrillKind, cases: string[] | null = null) {
  void startDrill(kind, event, cases).then(() => location.assign('#/timer'), () => toast('Could not start practice.'))
}

export default function LearnPage() {
  const data = useSessionData()
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const read = () => setHash(location.hash)
    window.addEventListener('hashchange', read)
    return () => window.removeEventListener('hashchange', read)
  }, [])
  const query = new URLSearchParams(hash.split('?')[1])
  const choice = query.get('event')
  const event = eventById(choice ?? data.session?.event ?? '333')
  const choices = usePuzzleChoices(event.id)
  const mode = isBlind(event.id) ? 'memo' : ['333', '333oh'].includes(event.id) ? 'pairs' : undefined
  const practice = mode && query.get('practice') === mode
  const solveId = Number(query.get('solve'))
  const solve = solveId ? data.solves.find(s => s.id === solveId && s.event === event.id) : undefined
  return <div className="page learn">
    <div className="pagehead">
      <h1>Learn</h1>
      {mode && !practice && <a className="textbtn" href={'#/learn?event=' + event.id + '&practice=' + mode}>
        {mode === 'pairs' ? 'F2L pair practice' : 'Blindfold memo'}
      </a>}
      <select aria-label="Learning puzzle" value={event.id} onChange={e => location.assign('#/learn?event=' + e.target.value)}>
        {choices.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
      </select>
    </div>
    {practice ? <Suspense fallback={<p role="status">Loading practice…</p>}>
      <PracticeSets event={event.id} mode={mode} key={event.id} />
    </Suspense> : !data.loading && <Library key={event.id + hash} event={event.id} solve={solve} />}
  </div>
}

function Library({ event, solve }: { event: string; solve?: Solve }) {
  const progress = useReviews(event)
  const { reviews } = progress
  const savedIds = Object.keys(reviews).filter(id => /^solve-\d+$/.test(id) && (reviews[id].saved || reviews[id].tries || reviews[id].note || reviews[id].collections?.length || reviews[id].step)).join(',')
  const retries = useLiveQuery(async () => {
    if (!savedIds) return []
    const records = await db.solves.bulkGet(savedIds.split(',').map(id => Number(id.slice(6))))
    return records.filter((s): s is Solve => s?.event === event && s.id !== solve?.id)
  }, [event, savedIds, solve?.id])
  if (savedIds && retries === undefined) return <p className="dim">Loading saved scrambles…</p>
  return <Chapters event={event} solve={solve} retries={retries} {...progress} />
}

function Chapters({ event, solve, retries, reviews, update }: ReturnType<typeof useReviews> & {
  event: string; solve?: Solve; retries?: Solve[]
}) {
  const packs = useLessonPacks()
  const cube = event === '333' || event === '333oh'
  const paths = useMemo(() => curriculum(event), [event])
  const groups = useMemo(() => {
    const groups = [...paths]
    const retry = (s: Solve): Lesson => ({ id: 'solve-' + s.id, title: s === solve ? 'Retry this scramble' : formatSolve(s) + ' · ' + new Date(s.date).toLocaleDateString(), steps: [
      'Set up the scramble on your puzzle. Find one point where you hesitated.',
      'Try it slowly. Reset to the same scramble and plan through that point.',
      'Repeat at your usual pace. These attempts stay out of your session times.',
    ] })
    if (solve) groups.unshift({ name: 'From Solves', items: [retry(solve)] })
    if (retries?.length) groups.push({ name: 'Previous scrambles', items: retries.map(retry) })
    for (const pack of packs.filter(p => p.event === event)) groups.push({ name: pack.title, items: pack.lessons.map(l => ({ ...resolveLesson(pack, l), id: pack.id + '/' + l.id })) })
    if (cube) for (const [name, cases] of Object.entries({ OLL: OLL_CASES, PLL: PLL_CASES })) {
      groups.push({ name, items: Object.entries(cases).map(([id, alg]) => ({
        id: name + id, title: name === 'OLL' ? id : 'PLL ' + id, alg,
        steps: [name === 'OLL' ? 'Look at the pattern of top-colour stickers, including the sides.' : 'Find matching pairs and bars around the sides of the top layer.', 'Copy the starting angle. Step through the moves and watch the pieces return.', 'Hide the moves and recognise the case before turning.'],
      })) })
    }
    return groups
  }, [event, solve, packs, cube, retries, paths])
  const [expanded, expand] = useState(false)
  const all = groups.flatMap(g => g.items)
  const [selected, select] = useState(() => resume(all, reviews, new URLSearchParams(location.hash.split('?')[1])))
  const [quiz, setQuiz] = useState(false)
  const collections = [...new Set(all.flatMap(l => reviews[l.id]?.collections ?? []))].sort()
  const [requestedFilter, setFilter] = useState(() => {
    const tag = new URLSearchParams(location.hash.split('?')[1]).get('collection')
    return tag ? '@' + tag : 'All'
  })
  const filter = requestedFilter.startsWith('@') && !collections.includes(requestedFilter.slice(1)) ? 'All' : requestedFilter
  const [now, setNow] = useState(Date.now)
  const due = (l: Lesson) => (reviews[l.id]?.due ?? Infinity) <= now
  const visible = (l: Lesson) => {
    if (filter === 'All') return true
    if (filter === 'Saved') return reviews[l.id]?.saved
    if (filter === 'Due') return due(l)
    return reviews[l.id]?.collections?.includes(filter.slice(1))
  }
  const item = all.find(l => l.id === selected) ?? all[0]
  const group = groups.find(g => g.items.includes(item))!
  // The first three characters of each legacy case ID name the drill.
  const caseKind = item.id.startsWith('OLL') ? 'oll' : item.id.startsWith('PLL') ? 'pll' : undefined
  const cases = !!caseKind
  const pool = cases ? group.items : paths.flatMap(p => p.items)
  useEffect(() => { update(item.id, { opened: Date.now() }) }, [item.id, update])
  const open = (id: string) => {
    const params = new URLSearchParams({ event, lesson: id })
    if (filter.startsWith('@')) params.set('collection', filter.slice(1))
    if (/^solve-\d+$/.test(id)) params.set('solve', id.slice(6))
    history.replaceState(history.state, '', '#/learn?' + params)
    select(id)
    expand(false)
    setQuiz(false)
  }
  const replay = item.id === 'solve-' + solve?.id ? solve : retries?.find(s => item.id === 'solve-' + s.id)
  const review = reviews[item.id] ?? {}
  const sequence = filter === 'All' ? group.items : all
  const next = sequence.slice(sequence.indexOf(item) + 1).find(visible) ?? (filter === 'All' ? undefined : all.find(visible))
  const complete = (l: Lesson) => reviews[l.id]?.completed ?? !!reviews[l.id]?.streak
  return <div className="study">
    <button className="btn lesson-picker" aria-expanded={expanded} onClick={() => expand(!expanded)}>{expanded ? 'Close lessons' : 'Browse lessons'} · {all.length}</button>
    <aside className={'library' + (expanded ? ' expanded' : '')}>
      <label className="goal">Goal
        <select value={groups.indexOf(group)} onChange={e => {
          const items = groups[Number(e.target.value)].items
          setFilter('All')
          open(resume(items, reviews, new URLSearchParams()))
        }}>
          {groups.map((g, i) => <option key={i} value={i}>{g.name}</option>)}
        </select>
      </label>
      <div className="study-actions">{['All', 'Saved', 'Due'].map(f => <button key={f} className="textbtn" aria-pressed={filter === f} onClick={() => {
        setFilter(f)
        setNow(Date.now())
      }}>{f}{f === 'Due' && ' · ' + all.filter(due).length}</button>)}</div>
      {collections.length > 0 && <select aria-label="Filter by collection" value={filter.startsWith('@') ? filter : 'All'} onChange={e => setFilter(e.target.value)}>
        <option value="All">All collections</option>
        {collections.map(c => <option key={c} value={'@' + c}>{c}</option>)}
      </select>}
      <div className="syllabus">
        {groups.map((g,i) => {
          const list = g.items.filter(visible)
          return list.length > 0 && <details key={i} open={filter !== 'All' || list.includes(item)}>
            <summary>{g.name} · {list.filter(complete).length}/{list.length}</summary>
            {list.map(l => <button key={l.id} aria-current={l === item ? 'step' : undefined} onClick={() => open(l.id)}>{l.title}<span>{complete(l) ? '✓' : ''}</span></button>)}
          </details>
        })}
        {!all.some(visible) && <p className="dim">{filter === 'Due' ? 'No reviews due.' : 'Save a lesson to find it here.'}</p>}
      </div>
      <a className="textbtn" href="#/extensions/library">Browse extensions</a>
      <a className="textbtn" href="https://timer.serendeep.app/guides/" target="_blank" rel="noreferrer">Puzzle guides</a>
    </aside>
    <div className="lesson">
      {solveGuides[event] && <details className="solve-guide">
        <summary>Solving guide · {eventById(event).name}</summary>
        <ol>{solveGuides[event].map(({ title, instructions }, i) =>
          <li key={i}><strong>{title}</strong><p>{instructions}</p></li>
        )}</ol>
      </details>}
      <div className="study-actions chapter">
        <span>{group.name} · Chapter {group.items.indexOf(item) + 1} of {group.items.length}</span>
        <button className="textbtn" onClick={() => setQuiz(!quiz)}>{quiz ? 'Back to lesson' : 'Recognition quiz'}</button>
      </div>
      {quiz ? <RecognitionQuiz event={event} items={pool} names={cases} open={open} reviews={reviews} update={update}
        train={caseKind ? ids => practise(event, caseKind, ids.map(id => id.slice(3))) : undefined} /> : <>
      <LessonView collections={collections} key={item.id} item={item} event={event} review={review} scramble={replay?.scramble}
        change={r => { update(item.id, r); setNow(Date.now()) }} next={next && next !== item ? () => open(next.id) : undefined} />
      {cube && <details className="practice-links"><summary>Timed practice</summary>
        <p className="dim">Open a separate practice session. Your main averages stay unchanged.</p>
        <div className="study-actions">
          {caseKind && <button className="btn primary" onClick={() => practise(event, caseKind, [item.id.slice(3)])}>Practise {item.title}</button>}
          {DRILL_KINDS.map(kind => <button className="btn" key={kind} onClick={() => practise(event, kind)}>{DRILL_NAMES[kind]}</button>)}</div>
      </details>}
      <div className="study-actions lesson-links">
        <a className="textbtn" href="#/timer">Session timer</a>
        <a className="textbtn" href="#/insights">Session Insights</a>
      </div>
      </>}
    </div>
  </div>
}

function LessonView({ collections, item, event, review, scramble, change, next }: {
  collections: string[]; item: Lesson; event: string; review: Review; scramble?: string; change: (r: Review) => void; next?: () => void
}) {
  const [variant, play] = useState('')
  const step = lessonStep(item, review)
  const go = (step: number) => change({ step, attempts: [] })
  const demo = variant ? { ...item, setup: startingMoves(item), alg: variant } : scramble ? { ...item, setup: scramble } : item
  const attempts = review.attempts ?? []
  const [solution, setSolution] = useState('')
  const practice = step === item.steps.length
  const result = attempts.length === 3
  const rate = (clean: boolean) => {
    change({ ...recordAttempt(review, clean, Date.now()), attempts: [...attempts, clean], completed: !!review.completed || attempts.length === 2 })
  }
  return <>
    <div className="lesson-title"><h2>{item.title}</h2><button className="btn ghost" aria-pressed={!!review.saved} onClick={() => change({ saved: !review.saved })}>{review.saved ? 'Saved' : 'Save'}</button></div>
    <LessonPlayer key={variant} event={event} item={demo} />
    {variant && <button className="textbtn" onClick={() => play('')}>My algorithm · Restore lesson moves</button>}
    <div className="lesson-step" aria-live="polite">
      {!practice ? <>
        <small>Step {step + 1} of {item.steps.length}</small>
        <p key={step}>{variant ? 'Play your version and check the final position. Restore the lesson moves to follow the written steps.' : item.steps[step]}</p>
      </> : result ? <>
        <small>Set complete</small>
        <p>{attempts.filter(Boolean).length} of 3 clean · Review {new Date(review.due!).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</p>
      </> : <><small>Attempt {attempts.length + 1} of 3</small><p>Try from memory. How did it go?</p></>}
      <div className="study-actions">
        {step > 0 && <button className="btn ghost" onClick={() => go(step - 1)}>Back</button>}
        {!practice ? <button className="btn primary" onClick={() => go(step + 1)}>{step + 1 === item.steps.length ? 'Practise' : 'Next step'}</button> :
          result ? <><button className="btn" onClick={() => change({ attempts: [] })}>Repeat set</button>{next && <button className="btn primary" onClick={next}>Next lesson</button>}</> :
          <><button className="btn" onClick={() => rate(false)}>Needs work</button><button className="btn primary" onClick={() => rate(true)}>Clean</button></>}
      </div>
    </div>
    {event === '333fm' && <label>Solution · {parseSolution(solution)?.count ?? 0} face or wide turns
      <input type="text" maxLength={solutionLimit} value={solution} onChange={e => setSolution(e.target.value)} placeholder="R U R' …" /></label>}
    <LessonNotebook {...{ event, item, review, change, collections, variant, play }} />
    <details className="practice-links"><summary>Notes{review.note && ' · Saved'}</summary>
      <textarea aria-label="Lesson notes" value={review.note ?? ''} maxLength={2000} onChange={e => change({ note: e.target.value })} />
    </details>
  </>
}
