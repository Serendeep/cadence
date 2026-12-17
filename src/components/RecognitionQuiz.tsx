import { useState } from 'react'
import { Twisty } from './Cube'
import { question } from '../lib/study'
import type { Review } from '../lib/workshop'
import type { Lesson } from '../lib/lessons'

export function RecognitionQuiz({ event, items, names, open, reviews, update, train }: {
  reviews: Record<string, Review>
  update: (id: string, patch: Review) => void
  train?: (ids: string[]) => void
  event: string; items: Lesson[]; names: boolean; open: (id: string) => void
}) {
  const [round, setRound] = useState(() => question(items, undefined, reviews))
  const [pick, choose] = useState<Lesson>()
  const [seen, setSeen] = useState<string[]>([])
  const [misses, setMisses] = useState<Lesson[]>([])
  const { answer, options } = round
  const next = (restart: boolean) => {
    choose(undefined)
    setRound(question(items, answer.id, reviews, restart ? [] : seen))
    if (restart) { setSeen([]); setMisses([]) }
  }
  const missed = [...new Set(misses.map(l => l.id))]
  return <section className="demonstration">
    <h2>{names ? 'Which case is this?' : 'Which sequence solves this position?'}</h2>
    <small>Question {seen.length + Number(!pick)} of 5 · Recent misses come first</small>
    <Twisty event={event} setup={round.setup} visualization="2D" label="Quiz position" />
    <div className="quiz-options">{options.map(l =>
      <button key={l.id} className="btn" disabled={!!pick} aria-pressed={pick === l} onClick={() => {
        choose(l)
        setSeen([...seen, answer.id])
        if (l !== answer) setMisses([...misses, answer])
        const history = reviews[answer.id]?.recognition ?? []
        update(answer.id, { recognition: [...history.slice(-4), l === answer] })
      }}>{names ? l.title : l.alg}</button>)}</div>
    <p aria-live="polite">{pick && <>{pick === answer ? 'Correct' : 'Review'} · {answer.title}{!names && ' · ' + answer.alg} · {seen.length - misses.length} of {seen.length} correct</>}</p>
    {pick && <div className="study-actions">
      <button className="btn" onClick={() => open(answer.id)}>Study answer</button>
      {seen.length === 5 && missed.length > 0 && <>
        {missed.map(id => <button key={id} className="textbtn" onClick={() => open(id)}>Review {items.find(l => l.id === id)?.title}</button>)}
        {train && <button className="btn primary" onClick={() => train(missed)}>Time missed cases · {missed.length}</button>}
      </>}
      <button className="btn" onClick={() => next(seen.length === 5)}>{seen.length === 5 ? 'Another five' : 'Next question'}</button>
    </div>}
  </section>
}
