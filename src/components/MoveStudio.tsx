import { useEffect, useMemo, useState } from 'react'
import { Twisty } from './Cube'
import { LessonPlayer } from './LessonPlayer'
import { algorithms, exportSequence, recordedSequence, reconstruct, replayLesson, recognitionQuestion, type Question, type Reconstruction, type Sequence } from '../lib/moveStudio'
import { startingMoves } from '../lib/packMoves'
import { lessons, type Lesson } from '../lib/lessons'
import { useLessonPacks } from '../lib/workshop'
import type { Solve } from '../lib/types'
import './MoveStudio.css'

interface Props { solve?: Solve; event: string; scramble: string }

export function MoveStudio({ solve, event, scramble }: Props) {
  const latest = useMemo(() => solve?.event === event ? recordedSequence(solve) : null, [event, solve])
  const [draft, setDraft] = useState<Sequence>(() => latest ?? { setup: scramble, moves: '' })
  const [browse, setBrowse] = useState(false)
  const [message, setMessage] = useState('')
  const [record, setRecord] = useState<Reconstruction>()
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

  const edit = (value: Sequence) => {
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
        {latest && <button className="textbtn" onClick={() => edit(latest)}>Last solve</button>}
        <button className="textbtn" onClick={() => edit({ setup: scramble, moves: '' })}>Current scramble</button>
        {example && <button className="textbtn" onClick={() => load(example)}>Try an example</button>}
      </div>
      <label>Scramble
        <textarea rows={2} spellCheck={false} maxLength={4096} value={draft.setup} placeholder="Leave empty to start solved"
          onChange={e => edit({ ...draft, setup: e.target.value })} />
      </label>
      <label>Moves
        <textarea rows={3} spellCheck={false} maxLength={8192} value={draft.moves} aria-describedby="steps-help"
          placeholder={example?.alg} onChange={e => edit({ ...draft, moves: e.target.value })} />
      </label>
      <small id="steps-help" className="dim">Use one line per step. Add // and a name after the moves. Edits stay here until you close.</small>
      {message && <p role="alert">{message}</p>}
      {record && <>
        {!!record.steps.length && <div className="study-actions">
          <select aria-label="Replay step" value={step} onChange={e => setStep(Number(e.target.value))}>
            <option value={-1}>Full replay · {record.count} moves</option>
            {record.steps.map((s, i) => <option key={i} value={i}>{i + 1}. {s.name} · {s.count}</option>)}
          </select>
          <span role="status" className="dim">{record.result}</span>
          <button className="textbtn" onClick={() => download(event, record)}>Export text</button>
        </div>}
        <LessonPlayer key={step} event={event} item={replayLesson(record, step)} />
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
