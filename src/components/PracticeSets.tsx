import { useState } from 'react'
import { formatMs } from '../lib/time'
import { memoFaces, memoSlots, memoTargets, nextPair, pairStats, recall, standardLetters, validLetters, type MemoPart, type PairResult } from '../lib/practiceSets'
import { useReviews } from '../lib/workshop'
import { LessonPlayer } from './LessonPlayer'
import './PracticeSets.css'

export default function PracticeSets({ event, mode }: { event: string; mode: 'pairs' | 'memo' }) {
  return <section className="practice-set">
    <a className="textbtn" href={'#/learn?event=' + event}>← Back to lessons</a>
    {mode === 'pairs' ? <PairPractice event={event} /> : <MemoPractice event={event} />}
  </section>
}

function PairPractice({ event }: { event: string }) {
  const { reviews, update } = useReviews(event)
  const [item, select] = useState(() => nextPair())
  const [start, begin] = useState<number>()
  const [split, recognise] = useState<number>()
  const [result, finish] = useState<PairResult>()
  const history = reviews[item.id]?.pairResults ?? []
  const stats = pairStats(history)
  const reset = (repeat: boolean) => {
    if (!repeat) select(nextPair(item.id))
    begin(undefined)
    recognise(undefined)
    finish(undefined)
  }
  function stop(clean: boolean) {
    if (start == null || split == null) return
    const attempt = { recognition: Math.round(split - start), execution: Math.round(performance.now() - split), clean }
    update(item.id, { pairResults: [...history.slice(-9), attempt] })
    finish(attempt)
  }
  return <>
    <h2>F2L pair practice</h2>
    {start == null && <>
      <p>Start solved with white up and green in front. Apply these moves, then start when you’re ready to look for the pair.</p>
      <p className="mono practice-prompt">{item.setup}</p>
    </>}
    {result ? <>
      <p role="status">{result.clean ? 'Clean' : 'Missed'} · Recognition {formatMs(result.recognition)} · Execution {formatMs(result.execution)}</p>
      <div className="study-actions">
        <button className="btn primary" onClick={() => reset(false)}>Next pair</button>
        <button className="btn" onClick={() => reset(true)}>Repeat case</button>
      </div>
      <h3>{item.title}</h3>
      <p>{stats.clean} of {history.length} clean on this case.{stats.clean > 0 && ' Average for clean attempts · recognition ' + formatMs(stats.recognition) + ' · execution ' + formatMs(stats.execution)}</p>
      <LessonPlayer event={event} item={{ ...item, steps: [] }} />
    </> : <>
      <p aria-live="polite">{start == null ? 'Mark the split when you recognise the insertion, then solve the pair.' : split == null ? 'Find the pair and plan your turns.' : 'Insert the pair, then mark the result.'}</p>
      <div className="study-actions">
        <button className="btn primary" onClick={() => {
          if (start == null) begin(performance.now())
          else if (split == null) recognise(performance.now())
          else stop(true)
        }}>{start == null ? 'Start recognition' : split == null ? 'Recognised' : 'Inserted'}</button>
        {split != null && <button className="btn" onClick={() => stop(false)}>Missed</button>}
        <button className="textbtn" onClick={() => reset(false)}>Skip pair</button>
      </div>
      <small className="dim">Use the button or focus it and press Space. Manual splits include button time. Your last 10 attempts per case stay separate from solve averages.</small>
    </>}
  </>
}

function MemoPractice({ event }: { event: string }) {
  const [part, choose] = useState<MemoPart>('corners')
  return <>
    <h2>Blindfold memo</h2>
    {event === '333bf' && <div className="study-actions">
      {(['corners', 'edges'] as const).map(name => <button key={name} className="textbtn" aria-pressed={part === name} onClick={() => choose(name)}>{name === 'corners' ? 'Corners' : 'Edges'}</button>)}
    </div>}
    <MemoRound key={part} part={part} event={event} />
  </>
}

function MemoRound({ part, event }: { part: MemoPart; event: string }) {
  const { reviews, update } = useReviews(event)
  const id = 'memo-' + part
  const saved = reviews[id] ?? {}
  const letters = saved.letters && validLetters(saved.letters) ? saved.letters : standardLetters
  const [draft, setDraft] = useState(letters)
  const [length, setLength] = useState(4)
  const [targets, setTargets] = useState<number[]>([])
  const [index, setIndex] = useState(0)
  const [input, type] = useState('')
  const [score, grade] = useState<ReturnType<typeof recall>>()
  const target = targets[index]
  const positions = part === 'corners' ? ['top left', 'top right', 'bottom right', 'bottom left'] : ['top', 'right', 'bottom', 'left']
  const idle = !targets.length
  const hidden = !idle && index === targets.length
  const history = reviews[id + '-' + length]?.recognition ?? []
  const reset = () => { setTargets([]); setIndex(0); grade(undefined); type('') }
  return <>
    {idle && <>
      <p>Read the {part} clockwise on each face, starting at the {part === 'corners' ? 'top left' : 'top'}. Memorise one highlighted sticker at a time, then recall the letters in order.</p>
      <label>Letter scheme · U L F R B D
        <input className="mono" type="text" value={draft} onChange={e => setDraft(e.target.value.toUpperCase().replace(/\s/g, ''))} />
      </label>
      <div className="study-actions">
        <button className="btn" disabled={!validLetters(draft) || letters === draft} onClick={() => update(id, { letters: draft })}>Save scheme</button>
        <button className="textbtn" onClick={() => setDraft(standardLetters)}>Use A–X</button>
        <select aria-label="Memo length" value={length} onChange={e => setLength(Number(e.target.value))}>
          {[2,4,6,8].map(n => <option value={n} key={n}>{n} letters</option>)}
        </select>
      </div>
      {!validLetters(draft) && <small role="alert">Use 24 unique letters from A to Z.</small>}
    </>}
    {!hidden && <div className="memo-net" aria-hidden={!idle}>
      {memoFaces.map((face, f) => <div key={face} className={'memo-face face-' + face}>
        {Array.from({ length: 9 }, (_, i) => {
          const slot = memoSlots[part].indexOf(i)
          const position = f * 4 + slot
          const active = slot >= 0 && targets[index] === position
          return <span key={i} className={active ? 'target' : undefined}>{i === 4 ? face : slot < 0 ? '' : idle ? draft[position] : active ? '●' : ''}</span>
        })}
      </div>)}
    </div>}
    {idle ? <>
      <button className="btn primary" disabled={!validLetters(draft) || draft !== letters} onClick={() => setTargets(memoTargets(length))}>Start memo</button>
      {draft !== letters && <button className="textbtn" onClick={() => setDraft(letters)}>Discard changes</button>}
      {history.length > 0 && <p>{history.filter(Boolean).length} of the last {history.length} sequences correct at this length.</p>}
    </> : !hidden ? <>
      <p aria-live="polite">Sticker {index + 1} of {length} · {memoFaces[Math.floor(target / 4)]} face, {positions[target % 4]}</p>
      <button className="btn primary" onClick={() => setIndex(index + 1)}>{index + 1 === length ? 'Recall letters' : 'Next sticker'}</button>
    </> : score ? <>
      <p role="status">{score.correct} of {length} letters correct</p>
      <p className="mono">Expected · {score.expected}<br />Your answer · {score.actual}</p>
      <button className="btn primary" onClick={reset}>Another round</button>
    </> : <form className="pack-form" onSubmit={e => {
      e.preventDefault()
      const result = recall(letters, targets, input)
      grade(result)
      update(id + '-' + length, { recognition: [...history.slice(-4), result.clean] })
    }}>
      <label>Your letters<input type="text" className="mono" required pattern={'[A-Z]{' + length + '}'} autoComplete="off" value={input} onChange={e => type(e.target.value.toUpperCase().replace(/\s/g, '').slice(0, length))} /></label>
      <button className="btn primary">Check recall</button>
    </form>}
    {!idle && !score && <button className="textbtn" onClick={reset}>Cancel</button>}
  </>
}
