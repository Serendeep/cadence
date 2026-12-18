import { goalProgress } from '../lib/sessionGoal'
import { useEffect, useState } from 'react'
import { moveLabel, parseSolution, solutionLimit, solvesScramble } from '../lib/puzzleTiming'
import { formatMs } from '../lib/time'
import type { TimerViewProps } from '../pages/timerTypes'
import { MoveSummary } from './PuzzleResults'
import { ScrambleLine } from './ScrambleLine'
import { TimerConfigBar } from './TimerConfigBar'
import { TimerDigits } from './TimerDigits'
import '../styles/puzzleTiming.css'

export function FewestMoves(props: TimerViewProps) {
  const { scramble, data, settings, save, onFocusChange } = props
  const [start, setStart] = useState<number>()
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const parsed = parseSolution(text)
  const last = data.latest
  useEffect(() => {
    if (start == null) return
    onFocusChange(true)
    return () => onFocusChange(false)
  }, [start, onFocusChange])

  async function submit() {
    if (!scramble || !parsed || start == null || busy) return
    const time = performance.now() - start
    setBusy(true)
    try {
      if (!await solvesScramble(scramble, parsed.solution)) {
        setError('The cube is still scrambled. Check your turns.')
        setBusy(false)
        return
      }
      save({ time, solution: parsed.solution, penalty: 'ok', source: 'typing' }, () => setBusy(false))
    } catch {
      setError('Could not check the solution. Try again.')
      setBusy(false)
    }
  }

  return <div className="page fewest">
    <fieldset disabled={start != null}>
      <TimerConfigBar data={data} settings={settings} />
      <ScrambleLine {...props} keepVisible />
    </fieldset>
    {start == null ? <>
      {data.session?.goal != null && <small>Goal · {goalProgress(data.session, data.solves)}</small>}
      <button className="btn primary" disabled={!scramble} onClick={() => setStart(performance.now())}>Start attempt</button>
      {last && <p>Last attempt · {last.solution && <strong>{moveLabel(last)} {last.penalty !== 'dnf' && 'moves'} · </strong>}{formatMs(last.time)}</p>}
    </> : <>
      <div className="fewest-score">
        <strong className="num">{parsed?.count ?? 0} moves</strong>
        <TimerDigits className="dim num" settings={settings} start={start} display="" />
      </div>
      <label htmlFor="solution">Solution</label>
      <textarea id="solution" className="mono" autoFocus spellCheck={false} autoCapitalize="off"
        value={text} readOnly={busy} maxLength={solutionLimit} aria-describedby="solution-help"
        aria-invalid={!!error || (!!text && !parsed)}
        onChange={e => { setText(e.target.value); setError('') }} />
      <p id="solution-help" role="status">{error || (text && !parsed
        ? "Enter at least one turn. Separate moves with spaces, like R U2 Fw'."
        : "Face and wide turns count once. Rotations x, y and z are free.")}</p>
      <div>
        <button className="btn" disabled={busy} onClick={() => { setStart(undefined); setText(''); setError('') }}>Cancel</button>
        <button className="btn primary" disabled={busy || !parsed} onClick={submit}>{busy ? 'Checking…' : 'Check and save'}</button>
      </div>
    </>}
    {start == null && data.solves.length > 0 && <footer><MoveSummary solves={data.solves} /> <a href="#/solves">View attempts</a></footer>}
  </div>
}
