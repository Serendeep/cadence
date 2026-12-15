import { ExtraTools } from './ExtraTools'
import { memo, useEffect, useRef, useState } from 'react'
import { averageOf } from '../lib/stats'
import { DNF, formatMs } from '../lib/time'
import { enabled, useWorkshop } from '../lib/workshop'
import { toast } from '../lib/toast'

function Metronome({ bpm }: { bpm: number }) {
  const audio = useRef<AudioContext | null>(null)
  const [playing, play] = useState(false)
  useEffect(() => () => { void audio.current?.close() }, [])
  useEffect(() => {
    if (!playing) return
    const ctx = audio.current!
    const beat = () => {
      const tone = ctx.createOscillator()
      const gain = ctx.createGain()
      tone.frequency.value = 880
      gain.gain.setValueAtTime(0.12, ctx.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.045)
      tone.connect(gain).connect(ctx.destination)
      tone.start()
      tone.stop(ctx.currentTime + 0.05)
    }
    beat()
    const timer = setInterval(beat, 60000 / bpm)
    return () => clearInterval(timer)
  }, [playing, bpm])
  return <button className="textbtn" aria-pressed={playing} onClick={() => {
    if (playing) return play(false)
    try {
      audio.current ??= new AudioContext()
      void audio.current.resume().then(() => play(true), () => toast('Audio unavailable.'))
    } catch { toast('Audio unavailable.') }
  }}>{playing ? 'Stop' : 'Play'} · {bpm} bpm</button>
}

export const TimerTools = memo(function TimerTools({ values, event, ...extras }: { values: number[] } & React.ComponentProps<typeof ExtraTools>) {
  const p = useWorkshop()
  const last = values.at(-1)
  const round = (values.length - 1) % 5 + 1
  if (!Object.values({ ...p.enabled.all, ...p.enabled[event] }).some(Boolean)) return null
  return <div className="timer-tools">
    <ExtraTools event={event} {...extras} />
    {enabled(p,event,'beat') && <Metronome bpm={p.bpm} />}
    {enabled(p,event,'average') && <span>ao{p.average} · {formatMs(averageOf(values,p.average))}</span>}
    {enabled(p,event,'race') && <span>Target {p.seconds}s {last != null && last !== DNF && <b className={last <= p.seconds * 1000 ? 'good' : 'bad'}>{last > p.seconds * 1000 ? '+' : '−'}{formatMs(Math.abs(last - p.seconds * 1000))}</b>}</span>}
    {enabled(p,event,'round') && <span>Round {Math.max(1,Math.ceil(values.length / 5))} · {round}/5 {round === 5 && formatMs(averageOf(values,5))}</span>}
  </div>
})
