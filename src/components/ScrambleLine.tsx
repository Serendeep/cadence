import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useSettings } from '../lib/settings'
import type { TimerViewProps } from '../pages/timerTypes'
import { toast } from '../lib/toast'
import { BackIcon, CopyIcon } from './icons'

type ScrambleLineProps = Pick<TimerViewProps, 'scramble' | 'scrambleError' | 'onNewScramble' | 'onPrevious'> & {
  /** False while another part of the screen already shows the scramble; the buttons stay */
  showText?: boolean
  keepVisible?: boolean
}

export function ScrambleLine({ scramble, scrambleError, onNewScramble, onPrevious, showText = true, keepVisible = false }: ScrambleLineProps) {
  const { performanceMode, reducedMotion } = useSettings()
  const systemReduced = useReducedMotion()
  const quiet = performanceMode || reducedMotion || systemReduced
  const text = scramble ?? (scrambleError ? 'Could not generate a scramble.' : 'Generating scramble…')
  const long = (scramble?.length ?? 0) > 120
  return (
    <div className={`scramble ${keepVisible ? '' : 'chrome'} ${long ? 'long' : ''}`} aria-live="polite">
      {showText && (quiet || long ? text : (
        <span className="scramble-text" aria-label={text}>
          <AnimatePresence initial={false} mode="popLayout">
            <motion.span key={text} initial={{ opacity: 0, y: 3 }} animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -3 }} transition={{ duration: 0.12, ease: 'easeOut' }}>
              {text}
            </motion.span>
          </AnimatePresence>
        </span>
      ))}
      <div className="tools">
        <button type="button" className="btn ghost iconbtn" aria-label="Previous scramble" onClick={onPrevious}>
          <BackIcon />
        </button>
        <button type="button" className="btn ghost" onClick={onNewScramble}>
          Next scramble
        </button>
        <button
          type="button"
          className="btn ghost iconbtn"
          aria-label="Copy scramble"
          onClick={() => scramble && navigator.clipboard.writeText(scramble).then(() => toast('Scramble copied'))}
        >
          <CopyIcon />
        </button>
      </div>
    </div>
  )
}

