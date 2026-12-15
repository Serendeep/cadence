import { Accuracy, BlindTimes } from './PuzzleResults'
import { isBlind } from '../lib/events'
import { memo } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { updateSolve } from '../lib/db'
import { removeSolveWithUndo } from '../lib/solveActions'
import type { SessionStats } from '../lib/stats'
import { DNF, formatMs, solveValue } from '../lib/time'
import type { Penalty, Solve } from '../lib/types'
import { AnimatedTime, PhaseBar } from './Bits'
import { TrashIcon } from './icons'

const PENALTIES: { value: Penalty; label: string }[] = [
  { value: 'ok', label: 'OK' },
  { value: '+2', label: '+2' },
  { value: 'dnf', label: 'DNF' },
]

/** How the last solve compares with the current ao12 (or ao5 early in a session). */
function Delta({ last, stats }: { last: Solve; stats: SessionStats }) {
  const ref = stats.current[12] ?? stats.current[5]
  const v = solveValue(last)
  if (ref == null || ref === DNF || v === DNF) return null
  const diff = v - ref
  // The comparison is displayed in hundredths. Avoid signed zero for smaller gaps.
  if (Math.abs(diff) < 10) return null
  const name = stats.current[12] != null ? 'ao12' : 'ao5'
  return (
    <span className="delta num">
      <span className={diff <= 0 ? 'good' : 'bad'}>{diff <= 0 ? '−' : '+'}{formatMs(Math.abs(diff))}</span> against your {name}
    </span>
  )
}

interface ResultsProps {
  solves: Solve[]
  stats: SessionStats
  decimals: 2 | 3
  /** Hide the per-solve controls, e.g. while the next solve is in progress */
  compact?: boolean
  personalBest: boolean
}

export const Results = memo(function Results({ solves, stats, decimals, compact, personalBest }: ResultsProps) {
  const last = solves[solves.length - 1]
  return (
    <div className="results">
      {last && isBlind(last.event) && <Accuracy solves={solves} />}
      <AnimatePresence mode="wait">
        {last?.splits && last.splits.length > 1 && (
          <motion.div key={`ph${last.id}`} className="phasewrap" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }}>
            {isBlind(last.event) && last.splits.length === 2 ? <BlindTimes solve={last} decimals={decimals} /> : <PhaseBar splits={last.splits} method={last.method} />}
          </motion.div>
        )}
      </AnimatePresence>
      <div className="statrow">
        {stats.current[5] != null && (
          <div className="stat-pair">
            <div className="stat">ao5<b><AnimatedTime value={stats.current[5]} decimals={decimals} /></b></div>
            {stats.current[12] != null && <div className="stat">ao12<b><AnimatedTime value={stats.current[12]} decimals={decimals} /></b></div>}
          </div>
        )}
        <div className="stat-pair">
          <div className="stat">best<b><AnimatedTime value={stats.best} decimals={decimals} /></b></div>
          <div className="stat quiet">mean<b><AnimatedTime value={stats.mean} decimals={decimals} /></b></div>
        </div>
        <div className="stat quiet count">solves<b className="num">{stats.count}</b></div>
      </div>
      {last && !compact && <LastSolveControls personalBest={personalBest} last={last} stats={stats} />}
    </div>
  )
})

/** OK / +2 / DNF and delete for the last solve. */
export function LastSolveControls({ last, stats, personalBest }: { last: Solve; stats: SessionStats; personalBest: boolean }) {
  return (
    <div className="lastsolve">
      {personalBest ? <span className="delta pb-flash" role="status">Session best</span> : <Delta last={last} stats={stats} />}
      <div className="penalties" role="group" aria-label="Penalty">
        {PENALTIES.map((p) => (
          <button
            key={p.value}
            type="button"
            className="btn"
            aria-pressed={last.penalty === p.value}
            onClick={() => last.id != null && updateSolve(last.id, { penalty: p.value })}
          >
            {last.penalty === p.value && <motion.span aria-hidden className="penalty-active" layoutId="penalty-active" transition={{ duration: 0.14, ease: 'easeOut' }} />}
            {p.label}
          </button>
        ))}
      </div>
      <button type="button" className="btn ghost iconbtn" aria-label="Delete last solve" onClick={() => removeSolveWithUndo(last)}>
        <TrashIcon />
      </button>
    </div>
  )
}
