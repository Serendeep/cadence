import { ClockDials } from '../components/ClockDials'
import { TimerDigits } from '../components/TimerDigits'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { inspectionLabel, useTimerEngine } from '../hooks/useTimerEngine'
import { useDevices } from '../lib/deviceStore'
import { eventById, isBlind, twistySupports } from '../lib/events'
import { scrambledState } from '../lib/smartSolve'
import { isFocused, type TimerResult } from '../lib/timerMachine'
import { effective, formatMs, parseTyped } from '../lib/time'
import type { InputSource, Penalty } from '../lib/types'
import { DrillBanner } from '../components/DrillBanner'
import { CubeNet, Twisty } from '../components/Cube'
import { Results } from '../components/Results'
import { defaultLayout, useScreen, useWorkshop } from '../lib/workshop'
import { TimerTools } from '../components/TimerTools'
import { TimerSides, Trend } from '../components/TimerSides'
import { TimerConfigBar } from '../components/TimerConfigBar'
import { ScrambleLine } from '../components/ScrambleLine'
import type { TimerViewProps } from './timerTypes'

export function FocusView({ data, settings, personalBest, drill, scramble, scrambleError, onNewScramble, onPrevious, save, onFocusChange }: TimerViewProps & { onFocusChange: (f: boolean) => void }) {
  const blind = isBlind(data.session?.event ?? '333')
  const devices = useDevices()
  const external = devices.external != null && (settings.input === 'stackmat' || settings.input === 'gantimer')
  const typing = settings.input === 'typing'
  const source: InputSource = external ? (devices.external!.kind === 'stackmat' ? 'stackmat' : 'gantimer') : 'keyboard'
  const [pending, setPending] = useState<{ result: TimerResult; sessionId: number; previous?: number } | null>(null)
  const last = data.latest
  const sessionId = data.session?.id
  const onFinish = useCallback((result: TimerResult) => {
    if (sessionId == null || !scramble) return
    const entry = { result, sessionId, previous: last?.id }
    setPending(entry)
    save({ ...result, source }, () => setPending((cur) => cur === entry ? null : cur))
  }, [save, source, sessionId, scramble, last?.id])
  const engine = useTimerEngine(
    {
      inspection: settings.inspection && !blind,
      blind,
      holdMs: settings.holdMs,
      voice: settings.inspectionVoice,
      source: external ? 'external' : 'manual',
      enabled: !typing,
    },
    onFinish,
  )
  const { state, now, signal } = engine
  const focused = isFocused(state)
  useEffect(() => onFocusChange(focused), [focused, onFocusChange])
  useEffect(() => () => onFocusChange(false), [onFocusChange])

  // Keyup may precede the database notification by several frames.
  const waiting = pending && pending.sessionId === sessionId && pending.previous === last?.id
  if (pending && !waiting) setPending(null)
  const dec = settings.decimals
  const display = useMemo(() => {
    const inInspection = state.phase === 'inspecting' || ((state.phase === 'holding' || state.phase === 'ready') && state.inspStart != null)
    if (inInspection) return inspectionLabel(now)
    if (state.phase === 'holding' || state.phase === 'ready' || state.phase === 'armInspect') return formatMs(0, dec)
    if (state.phase === 'running') return ''
    const result = state.phase === 'stopped' ? state.result : waiting ? pending.result : null
    if (result) return formatMs(effective(Math.round(result.time), result.penalty), dec)
    return last ? formatMs(effective(last.time, last.penalty), dec) : formatMs(0, dec)
  }, [state, now, last, dec, waiting, pending])

  const tone = signal ?? (state.phase === 'holding' ? 'hold' : state.phase === 'ready' ? 'ready' : state.phase === 'inspecting' && now > 12000 ? 'insp-warn' : '')
  const hint = (() => {
    if (typing) return ''
    if (state.phase === 'inspecting') return external ? 'Start the timer when ready' : 'Hold space to get ready'
    if (state.phase !== 'idle') return ''
    if (blind) return external ? 'Press Space or tap after memo. Stop on the timer.' : 'Hold Space or the timer to start. Press once after memo and again to finish.'
    if (external) return 'Timer connected. Put both hands on the pads.'
    if (settings.input === 'stackmat' || settings.input === 'gantimer') return 'Timer not connected. Choose the input again to reconnect.'
    if (settings.input === 'smartcube' && eventById(data.session?.event ?? '333').is3x3) return 'Cube not connected. Choose the input again to connect.'
    return data.loading || data.solves.length ? '' : 'Hold Space or press and hold the timer. Release to start.'
  })()

  const ev = eventById(data.session?.event ?? '333')
  const screen = useScreen()
  const prefs = useWorkshop()
  const savedLayout = prefs.layouts[ev.id + ':' + screen]
  const layout = savedLayout ?? defaultLayout(screen)
  const showPreview = ev.id === 'clock' && !savedLayout ? settings.scramblePreview : layout.preview ?? settings.scramblePreview
  const preview = useMemo(() => (showPreview && scramble && ev.is3x3 && !blind ? scrambledState(scramble) : null), [showPreview, scramble, ev.is3x3, blind])

  return (
    <div className={'page timer-page' + (layout.averages ? '' : ' no-averages')} onPointerDown={engine.pointerDown} onPointerUp={engine.pointerUp} onPointerCancel={engine.pointerUp}>
      <div className="band top">
        <TimerConfigBar data={data} settings={settings} />
        {drill && <DrillBanner drill={drill} solves={data.solves} decimals={settings.decimals} />}
        <ScrambleLine scramble={scramble} scrambleError={scrambleError} onNewScramble={onNewScramble} onPrevious={onPrevious} />
      </div>

      <div className="stage">
        {typing ? (
          <TypedEntry onSave={(r) => save({ ...r, source: 'typing' })} />
        ) : (
          <TimerDigits
            className={`bigtime clock ${tone} ${state.phase}`}
            display={display}
            settings={settings}
            start={state.phase === 'running' ? state.start : undefined}
            active={focused}
          />
        )}
        {blind && state.phase === 'running' && <div className="blind-phase" role="status">
          {state.splits.length ? 'Execution' : 'Memo · Press Space or tap to start execution'}
        </div>}
        {screen === 'wide' && (layout.recent > 0 || layout.averages || layout.trend) && <TimerSides layout={layout} session={data.session} solves={data.solves} values={data.values} stats={data.stats} decimals={dec} />}
      </div>

      <div className="band bottom chrome">
        {hint && <div className="hint">{hint}</div>}
        {data.loading ? (
          <div className="hint" role="status">Loading session…</div>
        ) : data.solves.length > 0 ? (
          <Results personalBest={personalBest} solves={data.solves} stats={data.stats} decimals={dec} />
        ) : (
          <div className="results firstrun">
            <a href="#/settings?import">Import from csTimer</a>
            <a href="#/settings?devices">Connect a timer or cube</a>
          </div>
        )}
        <TimerTools values={data.values} event={ev.id} />
        {screen === 'compact' && (layout.recent > 0 || layout.trend) && <div className={'compact-info' + (layout.swap ? ' reversed' : '')}>
          {layout.recent > 0 && <div className="num">{data.values.slice(-layout.recent).reverse().map(v => formatMs(v, dec)).join('  ·  ')}</div>}
          {layout.trend && <Trend values={data.values} />}
        </div>}
        {!typing && !blind && <div className="keys">
          <kbd>space</kbd> start · <kbd>esc</kbd> cancel · any key stops
        </div>}
      </div>

      {showPreview && scramble && (
        <div className={screen === 'wide' ? 'preview-corner chrome' : 'compact-preview chrome'}>
          {ev.id === 'clock' ? <ClockDials key={scramble} scramble={scramble} /> : preview ? <CubeNet state={preview} size={10} /> : twistySupports(ev.id) && <Twisty event={ev.id} setup={scramble} label={`Scramble preview for ${ev.name}`} />}
        </div>
      )}
    </div>
  )
}

/** Manual entry: type a time and press Enter. Replaces the big time while the input is "typing". */
function TypedEntry({ onSave }: { onSave: (r: { time: number; penalty: Penalty }) => void }) {
  const [text, setText] = useState('')
  const [bad, setBad] = useState(false)
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const r = parseTyped(text)
    setBad(r == null)
    if (!r) return
    onSave(r)
    setText('')
  }
  return (
    <form className="typed" onSubmit={submit}>
      <input
        className={`bigtime typed-input ${bad ? 'bad' : ''}`}
        value={text}
        onChange={(e) => {
          setText(e.target.value)
          setBad(false)
        }}
        placeholder="0.00"
        inputMode="decimal"
        enterKeyHint="done"
        autoComplete="off"
        aria-label="Time"
        aria-invalid={bad}
        aria-describedby="typed-help"
        autoFocus
      />
      <p id="typed-help" className={`typed-help ${bad ? 'bad' : ''}`}>{bad ? 'Try 12.34, 1234, 1:02.50, 12.34+ or DNF' : 'Type a time and press Enter'}</p>
    </form>
  )
}
