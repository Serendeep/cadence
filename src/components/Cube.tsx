import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { faceGrid, type CubeState, type Face } from '../lib/cube'
import { twistyPuzzle } from '../lib/events'
import { angleBetween, IDENTITY, slerp, type Quat } from '../lib/orientation'

const STICKER: Record<Face, string> = {
  U: '#f5f5f5', D: '#f4d23a', F: '#2fa84f', B: '#2f6fd6', R: '#d8343a', L: '#f08a24',
}

const NET_POS: Record<Face, [number, number]> = { U: [0, 3], L: [3, 0], F: [3, 3], R: [3, 6], B: [3, 9], D: [6, 3] }

/** Flat net of a 3x3 state, white top and green front. */
export const CubeNet = memo(function CubeNet({ state, size = 12 }: { state: CubeState; size?: number }) {
  const cells = useMemo(
    () =>
      (Object.keys(NET_POS) as Face[]).flatMap((f) => {
        const [r, c] = NET_POS[f]
        return faceGrid(state, f).map((k, i) => ({ key: `${f}${i}`, row: r + 1 + Math.floor(i / 3), col: c + 1 + (i % 3), color: STICKER[k] }))
      }),
    [state],
  )
  return (
    <div className="net" style={{ ['--s' as string]: `${size}px` }} role="img" aria-label="Scrambled cube, white on top, green in front">
      {cells.map((c) => (
        <i key={c.key} style={{ gridRow: c.row, gridColumn: c.col, background: c.color }} />
      ))}
    </div>
  )
})

export interface TwistyHandle {
  addMove: (m: string) => void
  reset: (setup: string) => void
  /** Turns the whole 3D cube to match the physical cube (screen axes) */
  setOrientation: (q: Quat) => void
}

interface TwistyProps {
  event: string
  setup?: string
  alg?: string
  visualization?: '2D' | '3D'
  controls?: boolean | 'lesson'
  speed?: number
  stickering?: string
  onReady?: (h: TwistyHandle) => void
  label: string
}

// time constant of the orientation glide: higher is smoother but lags the real cube more
const ORIENTATION_SMOOTHING_MS = 60
// below this the cube is drawn where it should be; about a tenth of a degree
const SETTLED_RAD = 0.002

/** cubing.js TwistyPlayer, loaded lazily (it pulls in three.js). */
export function Twisty({ event, setup = '', alg = '', visualization = '2D', speed = 2.5, controls = false, stickering, onReady, label }: TwistyProps) {
  const host = useRef<HTMLDivElement>(null)
  const playback = useRef<import('cubing/twisty').TwistyPlayer | null>(null)
  const [playing, setPlaying] = useState(false)
  const speedRef = useRef(speed)
  useEffect(() => {
    speedRef.current = speed
    if (playback.current) playback.current.tempoScale = speed
  }, [speed])
  const readyRef = useRef(onReady)
  useEffect(() => {
    readyRef.current = onReady
  })

  useEffect(() => {
    let disposed = false
    let cleanup: (() => void) | undefined
    let el: import('cubing/twisty').TwistyPlayer | null = null
    const onPlaying = (info: { playing: boolean }) => { if (!disposed) setPlaying(info.playing) }
    void import('cubing/twisty').then(({ TwistyPlayer }) => {
      if (disposed || !host.current) return
      const player = new TwistyPlayer({
        puzzle: twistyPuzzle(event) as never,
        experimentalSetupAlg: setup,
        experimentalStickering: stickering ?? 'full',
        alg,
        visualization,
        controlPanel: controls === true ? 'bottom-row' : 'none',
        background: 'none',
        hintFacelets: 'none',
        backView: 'none',
        tempoScale: speedRef.current,
      })
      el = player
      if (controls === 'lesson') {
        playback.current = player
        player.experimentalModel.playingInfo.addFreshListener(onPlaying)
      }
      host.current.replaceChildren(player)
      // Readings arrive in uneven Bluetooth bursts with sensor noise; each frame the cube glides a time-scaled share
      // of the way to the newest reading, which hides both, and the loop stops once it has caught up
      let target: Quat | null = null
      let shown: Quat = IDENTITY
      let frame = 0
      let inView = true
      const visible = () => inView && !document.hidden && !disposed
      // The sensor keeps tracking turns while the view is off screen. Restore them in one update.
      let pending: string[] = []
      let restoring = false
      const restore = async () => {
        if (restoring || !pending.length) return
        restoring = true
        const batch = pending
        const { alg } = await player.experimentalModel.alg.get()
        if (visible() && batch === pending) {
          player.alg = alg.concat(batch.join(' '))
          pending = []
          player.jumpToEnd({ flash: false })
        }
        restoring = false
      }
      let last = 0
      let puzzle: ReturnType<typeof player.experimentalCurrentThreeJSPuzzleObject> | undefined
      const step = async (now: number) => {
        frame = 0
        if (!target || !visible()) return
        const dt = last ? Math.min(now - last, 100) : 16
        last = now
        shown = slerp(shown, target, 1 - Math.exp(-dt / ORIENTATION_SMOOTHING_MS))
        const [obj, vantages] = await Promise.all([puzzle ??= player.experimentalCurrentThreeJSPuzzleObject(), player.experimentalCurrentVantages()])
        if (!visible()) return
        obj.quaternion.set(shown.x, shown.y, shown.z, shown.w)
        for (const v of vantages) void v.render()
        if (angleBetween(shown, target) > SETTLED_RAD) frame = requestAnimationFrame((t) => void step(t))
        else last = 0
      }
      const refresh = () => {
        if (!visible()) {
          player.pause()
          cancelAnimationFrame(frame)
          frame = last = 0
          return
        }
        void restore()
        if (target && !frame) frame = requestAnimationFrame(step)
      }
      const observer = new IntersectionObserver(([entry]) => {
        inView = entry.isIntersecting
        refresh()
      })
      observer.observe(host.current)
      document.addEventListener('visibilitychange', refresh)
      cleanup = () => {
        observer.disconnect()
        document.removeEventListener('visibilitychange', refresh)
        cancelAnimationFrame(frame)
        player.pause()
      }
      readyRef.current?.({
        setOrientation: (q) => {
          target = q
          if (visible() && !frame) frame = requestAnimationFrame(step)
        },
        addMove: (m) => {
          if (!visible() || pending.length) pending.push(m)
          else player.experimentalAddMove(m, { cancel: false })
        },
        reset: (s) => {
          pending = []
          player.experimentalSetupAlg = s
          player.alg = ''
        },
      })
    })
    return () => {
      disposed = true
      cleanup?.()
      if (controls === 'lesson') {
        el?.experimentalModel.playingInfo.removeFreshListener(onPlaying)
        playback.current = null
      }
      el?.remove()
    }
  }, [event, setup, alg, visualization, controls, stickering])

  const move = (direction: number) => playback.current?.controller.animationController.play({
    direction, untilBoundary: 'move', autoSkipToOtherEndIfStartingAtBoundary: false,
  })
  return <>
    <div ref={host} className="twisty-host" role="img" aria-label={label} />
    {controls === 'lesson' && <div className="playback">
      <button className="btn ghost" onClick={() => playback.current?.jumpToStart({ flash: false })}>Reset</button>
      <button className="btn ghost iconbtn" aria-label="Previous move" onClick={() => move(-1)}>←</button>
      <button className="btn" onClick={() => playback.current?.togglePlay()}>{playing ? 'Pause' : 'Play'}</button>
      <button className="btn ghost iconbtn" aria-label="Next move" onClick={() => move(1)}>→</button>
    </div>}
  </>
}
