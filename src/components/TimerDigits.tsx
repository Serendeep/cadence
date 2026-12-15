import { sendClock } from '../lib/streamClock'
import { useLayoutEffect, useRef } from 'react'
import type { Settings } from '../lib/settings'
import { formatMs } from '../lib/time'

interface Props {
  start?: number
  display: string
  settings: Settings
  className: string
  active?: boolean
}

/** The clock owns this text node. A frame never renders the timer page or changes the measured result. */
export function TimerDigits({ start, display, settings, className, active }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const { decimals, timerUpdate, performanceMode } = settings
  useLayoutEffect(() => {
    sendClock(start != null && timerUpdate === 'hidden' ? 'solve' : display, timerUpdate === 'hidden' ? undefined : start, decimals)
    const el = ref.current!
    const node = el.firstChild ?? el.appendChild(document.createTextNode(''))
    let previous = node.textContent ?? ''
    const draw = (text: string) => {
      if (text === previous) return
      if (text.length !== previous.length) el.style.setProperty('--digits', String(text.length))
      node.nodeValue = text
      previous = text
    }
    if (start == null || timerUpdate === 'hidden') {
      draw(start == null ? display : 'solve')
      return
    }

    // Only wake up when the next visible second or tenth is due. Live uses the screen refresh rate.
    const interval = timerUpdate === 'seconds' ? 1000 : performanceMode ? 100 : 0
    let handle = 0
    const tick = () => {
      const ms = Math.max(0, performance.now() - start)
      if (interval === 1000) draw(String(Math.floor(ms / 1000)))
      else if (interval === 100) draw(formatMs(ms, 2).slice(0, -1))
      else draw(formatMs(ms, decimals))
      handle = interval ? window.setTimeout(tick, Math.ceil(interval - ms % interval)) : requestAnimationFrame(tick)
    }
    tick()
    return () => interval ? clearTimeout(handle) : cancelAnimationFrame(handle)
  }, [start, display, decimals, timerUpdate, performanceMode])
  return <div ref={ref} className={className} aria-live={active || start != null ? 'off' : 'polite'} />
}
