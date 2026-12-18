import { goalInput, goalProgress, validGoal } from '../lib/sessionGoal'
import { CollectScrambles } from '../components/CollectScrambles'
import { Accuracy, MoveSummary } from '../components/PuzzleResults'
import { blindPhases, moveLabel, moveScore, moveStats } from '../lib/puzzleTiming'
import { Dialog } from '../components/Dialog'
import { SolveDrawer } from '../components/SolveDrawer'
import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useMemo, useState } from 'react'
import { phaseNames } from '../lib/cfop'
import { Menu } from '../components/Menu'
import { useSessionCounts, useSessionData } from '../hooks/useSessionData'
import { phaseDurations } from '../lib/cfop'
import { createSession, deleteSession, mergeSession, updateSession } from '../lib/db'
import { eventById, isBlind } from '../lib/events'
import { setSettings, useSettings } from '../lib/settings'
import { mean, rollingAverage } from '../lib/stats'
import { formatMs, formatSolve } from '../lib/time'
import { toast } from '../lib/toast'
import type { Solve } from '../lib/types'

const PAGE = 50

const timeOfDay = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' })
const dayKey = (t: number) => new Date(t).toDateString()

/** "Today", "Yesterday", "2 Nov", or "2 Nov 2025" outside the current year. */
function dayLabel(t: number, now = Date.now()): string {
  const key = dayKey(t)
  if (key === dayKey(now)) return 'Today'
  if (key === dayKey(now - 86400000)) return 'Yesterday'
  const d = new Date(t)
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', ...(d.getFullYear() !== new Date(now).getFullYear() && { year: 'numeric' }) })
}

const dayHeader = (label: string, day: { count: number; mean: number | null } | undefined, dec: 2 | 3) =>
  day ? `${label} · ${day.count.toLocaleString()} ${day.count === 1 ? 'solve' : 'solves'} · mean ${formatMs(day.mean, dec)}` : label

const splitsTitle = (s: Solve) =>
  s.splits && s.splits.length > 1 ? phaseDurations(s.splits).map((d, i) => `${phaseNames(s.splits!.length, s.method)[i]} ${formatMs(d)}`).join(' · ') : undefined

export function SolvesPage() {
  const { sessions, session, solves, values, stats, loading } = useSessionData()
  const settings = useSettings()
  const fmc = session?.event === '333fm'
  const blind = isBlind(session?.event ?? '')
  const bestMoves = useMemo(() => fmc ? moveStats(solves).best : null, [fmc, solves])
  // how many rows to show, remembered per session so switching sessions starts again at one page
  const [paging, setPaging] = useState({ session: session?.id, shown: PAGE })
  const shown = paging.session === session?.id ? paging.shown : PAGE
  const [openId, setOpenId] = useState<number | null>(null)
  const [editingGoal, editGoal] = useState(false)
  const [collecting, collect] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [mergeTarget, setMergeTarget] = useState<number | null>(null)
  const counts = useSessionCounts()
  // Include enough history for the oldest visible row's ao12.
  const offset = Math.max(0, values.length - shown - 11)
  const windowValues = useMemo(() => values.slice(offset), [values, offset])
  const ao5 = useMemo(() => rollingAverage(windowValues, 5), [windowValues])
  const ao12 = useMemo(() => rollingAverage(windowValues, 12), [windowValues])
  const days = useMemo(() => {
    const byDay = new Map<string, number[]>()
    // Stop at midnight before the oldest displayed solve. Include the full first day.
    const oldest = solves[Math.max(0, solves.length - shown)]
    const start = oldest ? new Date(oldest.date).setHours(0, 0, 0, 0) : 0
    for (let i = solves.length - 1; i >= 0 && solves[i].date >= start; i--) {
      const k = dayKey(solves[i].date)
      const group = byDay.get(k)
      if (group) group.push(values[i])
      else byDay.set(k, [values[i]])
    }
    return new Map([...byDay].map(([k, v]) => [k, { count: v.length, mean: mean(v) }]))
  }, [solves, values, shown])
  const rows = useMemo(() => solves.slice(-shown).reverse().map((s, index) => ({ s, i: solves.length - index - 1 })), [solves, shown])
  const hasComments = rows.some(({ s }) => s.comment)
  const openIndex = openId == null ? -1 : solves.findIndex((s) => s.id === openId)
  const open = openIndex >= 0 ? solves[openIndex] : null
  const step = useCallback((delta: number) => setOpenId((id) => solves[solves.findIndex((s) => s.id === id) + delta]?.id ?? id), [solves])
  const dec = settings.decimals

  const importCs = () => (location.hash = '/settings?import')
  const mergeCandidates = sessions.filter((s) => s.id !== session?.id && s.event === session?.event)
  const target = sessions.find((s) => s.id === mergeTarget)
  if (loading) return <div className="page dim" role="status">Loading session…</div>
  const moreItems = [
    { key: 'goal', label: 'Session goal', onSelect: () => editGoal(true) },
    ...(solves.length ? [{ key: 'collect', label: 'Collect scrambles', onSelect: () => collect(true) }] : []),
    session?.archived
      ? { key: 'unarchive', label: 'Unarchive', onSelect: () => void updateSession(session.id!, { archived: false }) }
      : { key: 'archive', label: 'Archive', onSelect: () => session?.id != null && void updateSession(session.id, { archived: true }) },
    ...(mergeCandidates.length ? [{ key: 'merge', label: 'Merge into…', onSelect: () => setMergeTarget(mergeCandidates[0].id!) }] : []),
  ]
  const merge = () => {
    setMergeTarget(null)
    if (session?.id == null || target?.id == null) return
    mergeSession(session.id, target.id)
      .then(() => setSettings({ sessionId: target.id! }))
      .catch((e: unknown) => toast(`Could not merge: ${e instanceof Error ? e.message : 'unknown error'}`))
  }
  const newSession = () => void createSession(`Session ${sessions.length + 1}`, session?.event ?? '333').then((id) => setSettings({ sessionId: id }))

  return (
    <div className="page" style={{ maxWidth: 1100 }}>
      {editingGoal && session?.id != null && <Dialog title="Session goal" onClose={() => editGoal(false)}>
        <form className="pack-form" onSubmit={e => {
          e.preventDefault()
          const value = new FormData(e.currentTarget).get('goal')
          const goal = validGoal(session.event, Number(value))
          if (value && goal == null) return
          void updateSession(session.id!, { goal }).then(() => editGoal(false), () => toast('Could not save your goal.'))
        }}>
          <label>{goalInput(session.event).label}
            <input type="number" name="goal" defaultValue={session.goal} min={goalInput(session.event).min}
              max={goalInput(session.event).max} step={goalInput(session.event).step} />
          </label>
          <small>Track the last five attempts in this session. Leave blank to clear the goal.</small>
          <button className="btn primary">Save goal</button>
        </form>
      </Dialog>}
      {collecting && session && <CollectScrambles key={session.id} solves={solves} event={session.event} close={() => collect(false)} />}
      <div className="pagehead">
        <div>
          {renaming && session?.id != null ? (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                const name = new FormData(e.currentTarget).get('name')?.toString().trim()
                if (name) void updateSession(session.id!, { name })
                setRenaming(false)
              }}
            >
              <label className="visually-hidden" htmlFor="sess-name">Session name</label>
              <input id="sess-name" name="name" type="text" defaultValue={session.name} autoFocus onBlur={(e) => e.currentTarget.form?.requestSubmit()} maxLength={40} />
            </form>
          ) : (
            <h1>{session?.name ?? 'Solves'}</h1>
          )}
          <p>
            {eventById(session?.event ?? '333').name} · {stats.count.toLocaleString()} {stats.count === 1 ? 'solve' : 'solves'}
            {fmc && <><br /><MoveSummary solves={solves} /></>}
            {blind && solves.length > 0 && <> · <Accuracy solves={solves} /></>}
            {!fmc && stats.count > 0 && <> · mean {formatMs(stats.mean, dec)} · best {formatMs(stats.best, dec)}</>}
          </p>
          {session?.goal != null && <button className="textbtn" onClick={() => editGoal(true)}>Goal · {goalProgress(session, solves)}</button>}
        </div>
        <div className="actions">
          <select aria-label="Session" value={session?.id ?? ''} onChange={(e) => setSettings({ sessionId: Number(e.target.value) })}>
            {sessions.map((s) => (
              <option key={s.id} value={s.id}>{s.archived ? `${s.name} (archived)` : s.name}</option>
            ))}
          </select>
          <div className="wide-only">
            <button type="button" className="btn" onClick={importCs}>Import from csTimer</button>
            <button type="button" className="btn text" onClick={() => setRenaming(true)}>Rename</button>
            <button type="button" className="btn text" onClick={newSession}>New session</button>
            <button type="button" className="btn text danger" onClick={() => setConfirmDelete(true)} disabled={sessions.length <= 1}>
              Delete session
            </button>
            <Menu label="More session actions" trigger={<span className="btn text">More</span>} items={moreItems} />
          </div>
          <Menu
            className="narrow-only"
            label="Session actions"
            trigger={<span className="btn">More</span>}
            items={[
              { key: 'import', label: 'Import from csTimer', onSelect: importCs },
              { key: 'rename', label: 'Rename session', onSelect: () => setRenaming(true) },
              { key: 'new', label: 'New session', onSelect: newSession },
              ...moreItems,
              ...(sessions.length > 1 ? ['sep' as const, { key: 'delete', label: 'Delete session', onSelect: () => setConfirmDelete(true) }] : []),
            ]}
          />
        </div>
      </div>

      {solves.length === 0 ? (
        <div className="empty">
          No solves in this session yet. They appear here as you time them, or{' '}
          <button type="button" className="textbtn" style={{ color: 'var(--acc)' }} onClick={() => (location.hash = '/settings?import')}>
            import your csTimer history
          </button>
          .
        </div>
      ) : (
        <>
          <table className="solves-table">
            <thead>
              <tr>
                <th className="n idx">#</th>
                <th className="lead">{fmc ? 'Moves' : 'Time'}</th>
                <th className="n">{fmc ? 'Time' : blind ? 'Memo' : 'ao5'}</th>
                <th className="n hide-sm">{fmc ? 'Solution' : blind ? 'Execution' : 'ao12'}</th>
                {hasComments && <th className="hide-sm" style={{ paddingLeft: 32 }}>Comment</th>}
                <th className="n hide-sm">Time of day</th>
              </tr>
            </thead>
            <tbody>
              <AnimatePresence initial={false}>
                {rows.flatMap(({ s, i }, k) => [
                  ...(k === 0 || dayKey(rows[k - 1].s.date) !== dayKey(s.date)
                    ? [
                        <motion.tr key={`day-${dayKey(s.date)}`} className="dayrow" layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                          <td colSpan={hasComments ? 6 : 5}>{fmc ? dayLabel(s.date) : dayHeader(dayLabel(s.date), days.get(dayKey(s.date)), dec)}</td>
                        </motion.tr>,
                      ]
                    : []),
                  <motion.tr
                    key={s.id}
                    layout="position"
                    initial={{ opacity: 0, backgroundColor: 'var(--surface)' }}
                    animate={{ opacity: 1, backgroundColor: 'rgba(0,0,0,0)' }}
                    exit={{ opacity: 0, scaleY: 0.6 }}
                    transition={{ duration: 0.14 }}
                    onClick={() => setOpenId(s.id ?? null)}
                    tabIndex={0}
                    title={blind ? undefined : splitsTitle(s)}
                    onKeyDown={(e) => e.key === 'Enter' && setOpenId(s.id ?? null)}
                  >
                    <td className="n idx">{i + 1}</td>
                    {fmc ? <>
                      <td className={`t lead ${bestMoves != null && moveScore(s) === bestMoves ? 'best' : ''}`}>{moveLabel(s)}</td>
                      <td className="n">{s.solution ? formatMs(s.time, dec) : formatSolve(s)}</td>
                      <td className="comment n hide-sm">{s.solution}</td>
                    </> : <>
                      <td className={`t lead ${values[i] === stats.best ? 'best' : ''}`}>{formatSolve(s)}</td>
                      <td className="n">{formatMs(blind ? blindPhases(s)?.memo : ao5[i - offset], dec)}</td>
                      <td className="n hide-sm">{formatMs(blind ? blindPhases(s)?.execution : ao12[i - offset], dec)}</td>
                    </>}
                    {hasComments && <td className="comment hide-sm" style={{ paddingLeft: 32 }}>{s.comment ?? ''}</td>}
                    <td className="n dim hide-sm">{timeOfDay.format(s.date)}</td>
                  </motion.tr>,
                ])}
              </AnimatePresence>
            </tbody>
          </table>
          {shown < solves.length && (
            <div style={{ display: 'flex', gap: 16, alignItems: 'center', marginTop: 16 }}>
              <span className="dim num" style={{ fontSize: 14 }}>
                1–{shown.toLocaleString()} of {solves.length.toLocaleString()}
              </span>
              <button type="button" className="btn" onClick={() => setPaging({ session: session?.id, shown: shown + PAGE })}>Show {Math.min(PAGE, solves.length - shown)} more</button>
            </div>
          )}
        </>
      )}

      <AnimatePresence>
        {open && (
          <SolveDrawer
            key="drawer"
            solve={open}
            index={openIndex}
            onClose={() => setOpenId(null)}
            decimals={dec}
            onNewer={openIndex < solves.length - 1 ? () => step(1) : undefined}
            onOlder={openIndex > 0 ? () => step(-1) : undefined}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {target && session && (
          <Dialog title="Merge sessions" onClose={() => setMergeTarget(null)}>
            <label className="visually-hidden" htmlFor="merge-target">Merge into</label>
            <select id="merge-target" value={target.id} onChange={(e) => setMergeTarget(Number(e.target.value))}>
              {mergeCandidates.map((s) => (
                <option key={s.id} value={s.id}>{s.name} · {(counts.get(s.id!) ?? 0).toLocaleString()}</option>
              ))}
            </select>
            <p className="dim">
              Move {solves.length.toLocaleString()} solves from {session.name} into {target.name}? {session.name} is then deleted.
            </p>
            <div className="row">
              <button type="button" className="btn" onClick={() => setMergeTarget(null)}>Cancel</button>
              <button type="button" className="btn primary" onClick={merge}>Merge</button>
            </div>
          </Dialog>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {confirmDelete && session && (
          <Dialog title={`Delete "${session.name}"?`} onClose={() => setConfirmDelete(false)}>
            <p className="dim">This removes the session and its {stats.count.toLocaleString()} solves. Export a backup first if you might want them back.</p>
            <div className="row">
              <button type="button" className="btn" onClick={() => setConfirmDelete(false)}>Keep it</button>
              <button
                type="button"
                className="btn danger"
                onClick={() => {
                  setConfirmDelete(false)
                  if (session.id != null) void deleteSession(session.id).then(() => setSettings({ sessionId: null }))
                }}
              >
                Delete {stats.count.toLocaleString()} solves
              </button>
            </div>
          </Dialog>
        )}
      </AnimatePresence>
    </div>
  )
}
