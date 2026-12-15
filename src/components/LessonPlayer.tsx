import { useState } from 'react'
import { Twisty } from './Cube'
import type { Lesson } from '../lib/lessons'
import { startingMoves } from '../lib/packMoves'

export function LessonPlayer({ event, item }: { event: string; item: Lesson }) {
  const [speed, setSpeed] = useState(1)
  const [hidden, hide] = useState(false)
  const [view, setView] = useState(item.alg ? 'Algorithm' : 'Position')
  const [flat, setFlat] = useState(false)
  const setup = startingMoves(item)
  if (setup === undefined) return null
  const flatOnly = event === 'clock' || event === 'sq1'
  const modes = [...(setup ? ['Setup'] : []), ...(item.alg ? ['Algorithm', 'Result'] : ['Position'])]
  const moves = view === 'Setup' ? setup : view === 'Algorithm' ? item.alg : undefined
  const start = view === 'Setup' ? '' : view === 'Result' ? [setup, item.alg].filter(Boolean).join(' ') : setup
  return <div className="demonstration">
    <div className="lesson-views">
      {modes.map(mode => <button key={mode} type="button" className="textbtn" aria-pressed={mode === view} onClick={() => setView(mode)}>{mode}</button>)}
      {!flatOnly && <button type="button" className="textbtn" onClick={() => setFlat(!flat)}>{flat ? 'Show 3D' : 'Show net'}</button>}
    </div>
    <Twisty key={view} event={event} setup={start} alg={moves} controls={moves ? 'lesson' : false} speed={speed} visualization={flatOnly || flat ? '2D' : '3D'} label={item.title + ' · ' + view} />
    {moves && <div className="study-actions">
      <button type="button" className="textbtn" onClick={() => hide(!hidden)}>{hidden ? 'Show moves' : 'Hide moves'}</button>
      <select aria-label="Playback speed" value={speed} onChange={e => setSpeed(Number(e.target.value))}>{[0.5, 1, 1.5, 2].map(n => <option value={n} key={n}>{n}×</option>)}</select>
    </div>}
    {view !== 'Result' && <div className="mono" style={{ visibility: hidden && moves ? 'hidden' : 'visible' }}>{moves || setup || 'Solved'}</div>}
  </div>
}
