import { useEffect, useState } from 'react'
import { FACES, splitAlg, type Face } from '../lib/cube'
import { Twisty } from './Cube'

const colours: Record<Face, string> = { U: 'White', D: 'Yellow', F: 'Green', B: 'Blue', R: 'Red', L: 'Orange' }

export function CrossPlanner({ scramble }: { scramble: string }) {
  const [face, setFace] = useState<Face>('U')
  return <>
    <label className="work-row">Cross colour
      <select value={face} onChange={e => setFace(e.target.value as Face)}>
        {FACES.map(f => <option key={f} value={f}>{colours[f]} · {f}</option>)}
      </select>
    </label>
    <p className="dim">Start with white on top and green in front. Count each half turn as one move.</p>
    <Plans key={face + scramble} face={face} scramble={scramble} />
  </>
}

type Result = { plans: string[] } | { error: string }

function Plans({ face, scramble }: { face: Face; scramble: string }) {
  const [result, setResult] = useState<Result>()
  const [index, select] = useState(0)
  useEffect(() => {
    const fail = () => setResult({ error: 'Could not load the cross planner.' })
    try {
      const worker = new Worker(new URL('../lib/crossPlanner.worker.ts', import.meta.url), { type: 'module' })
      worker.onmessage = ({ data }: MessageEvent<Result>) => {
        worker.terminate()
        setResult(data)
      }
      worker.onerror = () => {
        worker.terminate()
        fail()
      }
      worker.postMessage({ scramble, face })
      return () => worker.terminate()
    } catch { fail() }
  }, [face, scramble])

  if (!result) return <p role="status">Finding a cross…</p>
  if ('error' in result) return <p role="alert">{result.error}</p>
  const plan = result.plans[index]
  return <div className="demonstration">
    {plan ? <div className="lesson-views">
      {result.plans.map((moves, i) => {
        const count = splitAlg(moves).length
        return <button type="button" className="textbtn" key={moves} aria-pressed={i === index} onClick={() => select(i)}>
          {i === 0 ? 'Shortest' : 'Plan ' + (i + 1)} · {count} {count === 1 ? 'move' : 'moves'}
        </button>
      })}
    </div> : <p>The {colours[face].toLowerCase()} cross is already solved.</p>}
    <Twisty key={plan} event="333" setup={scramble} alg={plan} visualization="3D" controls={plan ? 'lesson' : false}
      speed={1} label={colours[face] + ' cross'} />
    <div className="mono" aria-live="polite">{plan}</div>
  </div>
}
