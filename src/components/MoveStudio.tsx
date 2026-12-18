import { useEffect, useMemo, useState } from 'react'
import { Twisty } from './Cube'
import { LessonPlayer } from './LessonPlayer'
import { useSessionData } from '../hooks/useSessionData'
import { formatSolve } from '../lib/time'
import { moveTimeline, algorithms, exportSequence, recordedSequence, reconstruct, replayLesson, recognitionQuestion, type Question, type Reconstruction, type Sequence } from '../lib/moveStudio'
import { startingMoves } from '../lib/packMoves'
import { lessons, type Lesson } from '../lib/lessons'
import { useLessonPacks } from '../lib/workshop'
import type { Solve } from '../lib/types'
import './MoveStudio.css'

interface Props { solve?: Solve; event: string; scramble: string }

export function MoveStudio({ solve, event, scramble }: Props) {
  const latest = useMemo(() => solve?.event === event ? recordedSequence(solve) : null, [event, solve])
  const [draft, setDraft] = useState<Sequence>(() => latest ?? { setup: scramble, moves: '' })
  const { solves } = useSessionData()
  const history = useMemo(() => {
    const list: Solve[] = []
    for (let i = solves.length - 1; i >= 0 && list.length < 12; i--) {
      const row = solves[i]
      if (row.event === event && row.moves?.length) list.push(row)
    }
    return list
  }, [solves, event])
  const [record, setRecord] = useState<Reconstruction>()
  const [capture, setCapture] = useState(solve)
  const [cursor, jump] = useState(-1)
  const [threshold, setThreshold] = useState(500)
  const timeline = useMemo(() => record ? moveTimeline(record, capture) : [], [record, capture])
  const [pinned, pin] = useState<Replay>()
  const selected = timeline[cursor]
  const pauses = timeline.flatMap((turn, i) => turn.gap != null && turn.gap >= threshold ? [i] : [])
  const [browse, setBrowse] = useState(false)
  const [message, setMessage] = useState('')
  const [step, setStep] = useState(-1)

  useEffect(() => {
    if (browse) return
    let cancelled = false
    const handle = window.setTimeout(() => {
      reconstruct(event, draft).then(result => {
        if (!cancelled) setRecord(result)
      }, error => {
        if (!cancelled) setMessage(error.message)
      })
    }, 250)
    return () => { cancelled = true; window.clearTimeout(handle) }
  }, [event, draft, browse])

  const edit = (value: Sequence, source?: Solve) => {
    jump(-1)
    setCapture(source)
    setRecord(undefined)
    setMessage('')
    setStep(-1)
    setDraft(value)
  }
  const load = (item: Lesson) => {
    edit({ setup: startingMoves(item) ?? '', moves: item.alg ?? '' })
    setBrowse(false)
  }
  const example = lessons(event).find(l => l.alg)
  return <div className="move-studio">
    <div className="lesson-views">
      <button className="textbtn" aria-pressed={!browse} onClick={() => setBrowse(false)}>Reconstruction</button>
      <button className="textbtn" aria-pressed={browse} onClick={() => setBrowse(true)}>Algorithm explorer</button>
    </div>
    {browse ? <Explorer event={event} load={load} /> : <>
      <div className="study-actions">
        {latest && <button className="textbtn" onClick={() => edit(latest, solve)}>Last solve</button>}
        <button className="textbtn" onClick={() => edit({ setup: scramble, moves: '' })}>Current scramble</button>
        {example && <button className="textbtn" onClick={() => load(example)}>Try an example</button>}
      </div>
      {history.length > 0 && <select aria-label="Recorded solve" value={capture ? history.indexOf(capture) : -1} onChange={e => {
        const row = history[Number(e.target.value)]
        if (row) edit(recordedSequence(row), row)
      }}>
        <option value={-1} disabled>Choose a recorded solve</option>
        {history.map((row, i) => <option value={i} key={row.id ?? i}>{formatSolve(row)} · {new Date(row.date).toLocaleString()}</option>)}
      </select>}
      <label>Scramble
        <textarea rows={2} spellCheck={false} maxLength={4096} value={draft.setup} placeholder="Leave empty to start solved"
          onChange={e => edit({ ...draft, setup: e.target.value })} />
      </label>
      <label>Moves
        <textarea rows={3} spellCheck={false} maxLength={8192} value={draft.moves} aria-describedby="steps-help"
          placeholder={example?.alg} onChange={e => edit({ ...draft, moves: e.target.value })} />
      </label>
      <small id="steps-help" className="dim">Use one line per step. Add // and a name after the moves. Edits stay here until you close.</small>
      {pinned && <button className="textbtn" onClick={() => pin(undefined)}>Stop comparing</button>}
      {message && <p role="alert">{message}</p>}
      {record && <>
        {pinned ? <Comparison event={event} first={pinned} second={{ record, timeline }} threshold={threshold} /> : <>
        {timeline.length > 0 && <button className="textbtn" onClick={() => pin({ record, timeline })}>Pin for comparison</button>}
        {!!record.steps.length && <div className="study-actions">
          <select aria-label="Replay step" value={step} onChange={e => { jump(-1); setStep(Number(e.target.value)) }}>
            <option value={-1}>Full replay · {record.count} moves</option>
            {record.steps.map((s, i) => <option key={i} value={i}>{i + 1}. {s.name} · {s.count}</option>)}
          </select>
          <span role="status" className="dim">{record.result}</span>
          <button className="textbtn" onClick={() => download(event, record)}>Export text</button>
        </div>}
        {timeline.length > 0 && <div className="move-timeline">
          {timeline[0].time != null && <div className="study-actions">
            <select aria-label="Pause threshold" value={threshold} onChange={e => setThreshold(Number(e.target.value))}>
              {[250, 500, 750, 1000].map(n => <option key={n} value={n}>Gaps ≥ {n} ms</option>)}
            </select>
            <span>{pauses.length} {pauses.length === 1 ? 'pause' : 'pauses'}</span>
            {pauses.length > 0 && <button className="textbtn" onClick={() => jump(pauses.find(i => i > cursor) ?? pauses[0])}>Next pause</button>}
          </div>}
          <div className="turns">{timeline.map(({ move, gap }, i) =>
            <button type="button" className="textbtn" key={i} aria-pressed={cursor === i} aria-label={'Move ' + (i + 1) + ' ' + move}
              data-pause={gap != null && gap >= threshold} onClick={() => jump(i)}>{move}</button>)}</div>
          {cursor >= 0 && <div className="study-actions">
            <span role="status">Move {cursor + 1} of {timeline.length} · {selected.move}
              {selected.time != null && ' at ' + (selected.time / 1000).toFixed(2) + 's'}
              {selected.gap != null && ' · ' + selected.gap + ' ms since previous turn'}</span>
            <button className="textbtn" disabled={!cursor} onClick={() => jump(cursor - 1)}>Previous</button>
            <button className="textbtn" disabled={cursor === timeline.length - 1} onClick={() => jump(cursor + 1)}>Next</button>
            <button className="textbtn" onClick={() => jump(-1)}>Return to replay</button>
          </div>}
        </div>}
        <LessonPlayer key={step + '/' + cursor} event={event} item={cursor < 0 ? replayLesson(record, step) : {
          id: 'turn', title: 'Move ' + (cursor + 1), steps: [],
          setup: [record.setup, ...timeline.slice(0, cursor).map(t => t.move)].join(' ').trim(), alg: selected.move,
        }} />
        </>}
      </>}
    </>}
  </div>
}

function download(event: string, record: Reconstruction) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([exportSequence(event, record)], { type: 'text/plain' }))
  a.download = 'cadence-' + event + '-reconstruction.txt'
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

function Explorer({ event, load }: { event: string; load: (lesson: Lesson) => void }) {
  const packs = useLessonPacks()
  const items = useMemo(() => algorithms(event, packs), [event, packs])
  const [query, search] = useState('')
  const [id, select] = useState('')
  const [quiz, setQuiz] = useState<Question>()
  const [guess, choose] = useState<Lesson>()
  const matches = items.filter(l => (l.title + ' ' + l.alg).toLowerCase().includes(query.trim().toLowerCase()))
  const item = matches.find(l => l.id === id) ?? matches[0]
  const [notice, setNotice] = useState('')
  const ask = async () => {
    try {
      const question = await recognitionQuestion(event, matches)
      if (!question) return setNotice('Choose at least two different positions.')
      choose(undefined)
      setNotice('')
      setQuiz(question)
    } catch { setNotice('Could not load these positions.') }
  }

  if (quiz) return <>
    <div className="study-actions">
      <button className="textbtn" onClick={() => setQuiz(undefined)}>Back to results</button>
      <span>Which case do you see?</span>
    </div>
    {guess ? <>
      <p role="status">{guess === quiz.answer ? 'Correct.' : 'This is ' + quiz.answer.title + '.'} {quiz.answer.steps[0]}</p>
      <div className="study-actions">
        <button className="btn primary" onClick={() => void ask()}>Next case</button>
        <button className="textbtn" onClick={() => load(quiz.answer)}>Edit moves</button>
      </div>
      <LessonPlayer event={event} item={quiz.answer} />
    </> : <>
      <Twisty event={event} setup={startingMoves(quiz.answer)} label="Identify this puzzle state" />
      <div className="study-actions">{quiz.choices.map(l =>
        <button key={l.id} className="btn" onClick={() => choose(l)}>{l.title}</button>)}</div>
    </>}
  </>

  return <>
    <input type="text" aria-label="Search algorithms" value={query} placeholder="Find a case, shape or move sequence" onChange={e => { setNotice(''); search(e.target.value) }} />
    {notice && <span role="status">{notice}</span>}
    {item ? <>
      <div className="study-actions">
        <select aria-label="Algorithm" value={item.id} onChange={e => select(e.target.value)}>
          {matches.map(l => <option key={l.id} value={l.id}>{l.title}</option>)}
        </select>
        <span className="dim">{matches.length} {matches.length === 1 ? 'case' : 'cases'}</span>
      </div>
      <div className="study-actions">
        {matches.length > 1 && <button className="textbtn" onClick={() => void ask()}>Quiz me</button>}
        <button className="textbtn" onClick={() => load(item)}>Edit moves</button>
      </div>
      <p className="dim">{item.steps[0]}</p>
      <LessonPlayer key={item.id} event={event} item={item} />
    </> : <p role="status">No matches. Try a shorter search.</p>}
  </>
}

interface Replay {
  record: Reconstruction
  timeline: ReturnType<typeof moveTimeline>
}

function Comparison({ event, first, second, threshold }: { event: string; first: Replay; second: Replay; threshold: number }) {
  const [index, seek] = useState(0)
  const end = Math.max(first.timeline.length, second.timeline.length)
  return <>
    <p className="dim">Choose another recording or edit the moves above. Both puzzles advance by move number.</p>
    {first.record.setup !== second.record.setup && <small>Different starting scrambles</small>}
    <div className="replay-pair">
      {[first, second].map(({ record, timeline }, i) => {
        const count = Math.min(index, timeline.length)
        const turn = timeline[count - 1]
        const title = i ? 'Current' : 'Pinned'
        const setup = [record.setup, ...timeline.slice(0, count).map(t => t.move)].join(' ').trim()
        return <div key={title}>
          <b>{title} · {count}/{timeline.length}</b>
          <Twisty event={event} setup={setup} label={title + ' move ' + count} />
          <p>{turn?.move ?? 'Start'}{turn?.time != null && ' at ' + turn.time + ' ms'}</p>
          <small>{record.result}</small>
          {timeline[0]?.time != null && <p>{timeline.filter(t => t.gap != null && t.gap >= threshold).length} gaps ≥ {threshold} ms</p>}
        </div>
      })}
    </div>
    <input type="range" min={0} max={end} value={index} aria-label="Comparison move" onChange={e => seek(Number(e.target.value))} />
    <div className="study-actions">
      <button className="textbtn" disabled={!index} onClick={() => seek(index - 1)}>Previous move</button>
      <button className="textbtn" disabled={index === end} onClick={() => seek(index + 1)}>Next move</button>
    </div>
  </>
}
