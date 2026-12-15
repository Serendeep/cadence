import { useState } from 'react'
import { Twisty } from './Cube'
import type { Lesson } from '../lib/lessons'
import { startingMoves } from '../lib/packMoves'

export function LessonPlayer({ event, item }: { event: string; item: Lesson }) {
  const [speed, setSpeed] = useState(1)
  const [hidden, hide] = useState(false)
  const [view, setView] = useState(item.alg ? 'Algorithm' : 'Position')
  const [flat, setFlat] = useState(false)
  const [focus, setFocus] = useState(false)
  const mask = pieceFocus(event, item.id)
  const setup = startingMoves(item)
  if (setup === undefined) return null
  const flatOnly = event === 'clock' || event === 'sq1'
  const modes = [...(setup ? ['Setup'] : []), ...(item.alg ? ['Algorithm', 'Result'] : ['Position'])]
  const moves = view === 'Setup' ? setup : view === 'Algorithm' ? item.alg : undefined
  const start = view === 'Setup' ? '' : view === 'Result' ? [setup, item.alg].filter(Boolean).join(' ') : setup
  return <div className="demonstration">
    <div className="lesson-views">
      {modes.map(mode => <button key={mode} type="button" className="textbtn" aria-pressed={mode === view} onClick={() => setView(mode)}>{mode}</button>)}
      {mask && <button type="button" className="textbtn" aria-pressed={focus} onClick={() => setFocus(!focus)}>Highlight pieces</button>}
      {!flatOnly && <button type="button" className="textbtn" onClick={() => setFlat(!flat)}>{flat ? 'Show 3D' : 'Show net'}</button>}
    </div>
    <Twisty key={view + focus + flat} stickering={focus ? mask : undefined} event={event} setup={start} alg={moves} controls={moves ? 'lesson' : false} speed={speed} visualization={flatOnly || flat ? '2D' : '3D'} label={item.title + ' · ' + view} />
    {moves && <div className="study-actions">
      <button type="button" className="textbtn" onClick={() => hide(!hidden)}>{hidden ? 'Show moves' : 'Hide moves'}</button>
      <select aria-label="Playback speed" value={speed} onChange={e => setSpeed(Number(e.target.value))}>{[0.5, 1, 1.5, 2].map(n => <option value={n} key={n}>{n}×</option>)}</select>
    </div>}
    {view !== 'Result' && <div className="mono" style={{ visibility: hidden && moves ? 'hidden' : 'visible' }}>{moves || setup || 'Solved'}</div>}
  </div>
}

const masks: Record<string, string> = {
  cross: 'Cross', pair: 'F2L', corner: 'F2L', lookahead: 'F2L', last: 'OLL',
  roux: 'SecondBlock', cmll: 'CMLL', lse: 'L6E', zz: 'EO', eoline: 'EOline',
  cll: 'CLL', ortega: 'OCLL', pbl: 'PBL', eg: 'PBL',
}

function pieceFocus(event: string, id: string) {
  if (id.includes('/')) return
  if (id === 'centres' && ['444', '555', '666', '777'].includes(event)) return 'centers-only'
  if (!['222', '333', '333oh'].includes(event)) return
  if (id.startsWith('OLL') || id === 'oll') return 'OLL'
  if (id.startsWith('PLL') || id === 'pll') return 'PLL'
  return masks[id]
}
