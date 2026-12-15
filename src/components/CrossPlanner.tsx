import { useEffect, useState } from 'react'
import { FACES, splitAlg, type Face } from '../lib/cube'
import { checkCross } from '../lib/crossPlanner'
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
  const [reveal, show] = useState(false)
  const [answer, setAnswer] = useState('')
  const [attempt, grade] = useState<ReturnType<typeof checkCross>>()
  const [error, failAnswer] = useState('')
  const [remaining, setRemaining] = useState<number>()
  const inspecting = remaining != null && remaining > 0
  useEffect(() => {
    if (!inspecting) return
    const end = performance.now() + 15000
    const timer = window.setInterval(() => setRemaining(Math.max(0, Math.ceil((end - performance.now()) / 1000))), 100)
    return () => clearInterval(timer)
  }, [inspecting])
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
  const shortest = splitAlg(result.plans[0]).length
  if (!reveal && shortest) return <div className="demonstration">
    {remaining !== 0 && <Twisty event="333" setup={scramble} visualization="3D" label="Plan the cross" />}
    <div className="study-actions">
      {remaining == null && <button className="btn" onClick={() => setRemaining(15)}>Inspect for 15 seconds</button>}
      {inspecting && <><span className="mono">{remaining}s</span><button className="textbtn" onClick={() => setRemaining(0)}>Hide cube</button></>}
      {remaining === 0 && <span>Enter the plan from memory.</span>}
    </div>
    {!inspecting && <form className="pack-form" onSubmit={e => {
      e.preventDefault()
      try {
        grade(checkCross(scramble, face, answer))
        select(-1)
        show(true)
      } catch (e) { failAnswer((e as Error).message) }
    }}>
      <label>Your cross<input type="text" value={answer} maxLength={120} required placeholder="R U F2" onChange={e => setAnswer(e.target.value)} /></label>
      {error && <span role="alert">{error}</span>}
      <div className="study-actions">
        <button className="btn primary" disabled={!answer.trim()}>Check cross</button>
        <button className="textbtn" type="button" onClick={() => show(true)}>Show solutions</button>
      </div>
    </form>}
  </div>
  const plan = index === -1 ? attempt?.moves : result.plans[index]
  return <div className="demonstration">
    {attempt && <p role="status">{attempt.solved ? attempt.count === shortest ? 'Shortest cross' : 'Solved · ' + (attempt.count - shortest) + ' over shortest' : 'Cross incomplete or misaligned'} · {attempt.count} moves</p>}
    {plan ? <div className="lesson-views">
      {attempt && <button className="textbtn" aria-pressed={index === -1} onClick={() => select(-1)}>Your plan</button>}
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
    {!!shortest && <button className="textbtn" onClick={() => {
      setAnswer(''); setRemaining(undefined); grade(undefined); failAnswer(''); select(0); show(false)
    }}>Try again</button>}
  </div>
}
