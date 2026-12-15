import { blindAccuracy, blindPhases, moveStats } from '../lib/puzzleTiming'
import { DNF, formatMs } from '../lib/time'
import type { Solve } from '../lib/types'

export function MoveSummary({ solves }: { solves: Solve[] }) {
  const { best, mean, mo3 } = moveStats(solves)
  if (best == null) return null
  return <>Best {best} moves · Mean {mean?.toFixed(2)}{mo3 != null && <> · Mean of 3 {mo3 === DNF ? 'DNF' : mo3.toFixed(2)}</>}</>
}

export function Accuracy({ solves }: { solves: Solve[] }) {
  const accuracy = blindAccuracy(solves)
  return accuracy == null ? null : <span className="blind-accuracy">Accuracy {accuracy}%</span>
}

export function BlindTimes({ solve, decimals }: { solve: Solve; decimals: 2 | 3 }) {
  const phases = blindPhases(solve)
  return phases && <div className="num blind-times">Memo {formatMs(phases.memo, decimals)} · Execution {formatMs(phases.execution, decimals)}</div>
}
