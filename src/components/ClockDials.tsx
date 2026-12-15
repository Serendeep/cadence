import { useEffect, useState } from 'react'
import { clockSteps } from '../lib/clock'
import '../styles/puzzleTiming.css'

export function ClockDials({ scramble }: { scramble: string }) {
  const [steps, setSteps] = useState<Awaited<ReturnType<typeof clockSteps>>>([])
  const [index, setIndex] = useState(0)
  const [back, setBack] = useState(false)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let active = true
    clockSteps(scramble).then(result => {
      if (!active) return
      setSteps(result)
      setIndex(result.length - 1)
    }).catch(() => active && setFailed(true))
    return () => { active = false }
  }, [scramble])
  const step = steps[index]
  if (!step) return failed ? <span className="dim">Dials unavailable</span> : null
  const side = back !== step.flipped ? 'Back' : 'Front'
  const hours = step.dials.slice(back ? 9 : 0, back ? 18 : 9).map(h => h || 12)
  return <div className="clock-dials">
    <button className="textbtn" onClick={() => setBack(!back)} aria-label="Flip Clock">{side} · Flip</button>
    <svg viewBox="0 0 120 120" role="img" aria-label={side + ' hours in row order, ' + hours.join(', ')}>
      {hours.map((hour, i) => <g key={i} transform={`translate(${20 + 40 * (i % 3)} ${20 + 40 * Math.floor(i / 3)})`}>
        <circle r="18" stroke="var(--dim)" fill="var(--surface)" />
        {Array.from({ length: 12 }, (_, j) => <path key={j} d={j % 3 ? 'M0 -16v1' : 'M0 -16v3'} stroke="currentColor" transform={`rotate(${30 * j})`} />)}
        <path d="M0 1V-12" stroke="var(--acc)" strokeWidth="3" strokeLinecap="round" transform={`rotate(${30 * hour})`} />
      </g>)}
    </svg>
    <div>
      <button className="btn ghost" aria-label="Previous Clock move" disabled={!index} onClick={() => setIndex(index - 1)}>‹</button>
      <span className="num" aria-live="polite">{index} {step.turn || 'Start'}</span>
      <button className="btn ghost" aria-label="Next Clock move" disabled={index === steps.length - 1} onClick={() => setIndex(index + 1)}>›</button>
    </div>
  </div>
}
