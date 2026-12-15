import { useState } from 'react'
import { Twisty } from './Cube'
import { question } from '../lib/study'
import type { Lesson } from '../lib/lessons'

export function RecognitionQuiz({ event, items, names, open }: {
  event: string; items: Lesson[]; names: boolean; open: (id: string) => void
}) {
  const [round, setRound] = useState(() => question(items))
  const [pick, choose] = useState<Lesson>()
  const [score, setScore] = useState({ right: 0, total: 0 })
  const { answer, options } = round
  return <section className="demonstration">
    <h2>{names ? 'Which case is this?' : 'Which sequence solves this position?'}</h2>
    <Twisty event={event} setup={round.setup} visualization="2D" label="Quiz position" />
    <div className="quiz-options">{options.map(l =>
      <button key={l.id} className="btn" disabled={!!pick} aria-pressed={pick === l} onClick={() => {
        choose(l)
        setScore({ right: score.right + Number(l === answer), total: score.total + 1 })
      }}>{names ? l.title : l.alg}</button>)}</div>
    <p aria-live="polite">{pick && <>{pick === answer ? 'Correct' : 'Review'} · {answer.title}{!names && ' · ' + answer.alg} · {score.right} of {score.total} correct</>}</p>
    {pick && <div className="study-actions">
      <button className="btn" onClick={() => open(answer.id)}>Study answer</button>
      <button className="btn primary" onClick={() => { choose(undefined); setRound(question(items, answer.id)) }}>Next question</button>
    </div>}
  </section>
}
