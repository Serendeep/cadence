import { useRef, useState } from 'react'
import { useDevices } from '../lib/deviceStore'
import { supportsSmartTimer } from '../lib/events'
import { arrange, defaultLayout, layoutKey, moveSlot, presets, slotOrder, validateLayout, widgets, type Layout, type Screen, type Slot, type Widget } from '../lib/layouts'
import { useSettings } from '../lib/settings'
import { toast } from '../lib/toast'
import { configure, useScreen, useWorkshop } from '../lib/workshop'
import '../styles/layouts.css'

export function LayoutEditor({ event }: { event: string }) {
  const screen = useScreen()
  const [size, setSize] = useState<Screen>(screen)
  const { cube } = useDevices()
  const [lab, setLab] = useState(!!cube)
  const smart = lab && supportsSmartTimer(event)
  const id = layoutKey(event, size, smart)
  const { layouts } = useWorkshop()
  const layout = layouts[id] ?? defaultLayout(size, smart, event)
  const save = (next: Layout) => configure({ layouts: { ...layouts, [id]: next } })
  if (event === '333fm') return <p className="dim">Fewest Moves uses a dedicated solution editor with a move counter and attempt history.</p>
  return <>
    <div className="study-actions">
      <select aria-label="Screen size" value={size} onChange={e => setSize(e.target.value as Screen)}>
        <option value="wide">Desktop</option><option value="compact">Compact</option>
      </select>
      {supportsSmartTimer(event) && <select aria-label="Timer view" value={smart ? 'lab' : 'timer'} onChange={e => setLab(e.target.value === 'lab')}>
        <option value="timer">Timer</option><option value="lab">Smart cube</option>
      </select>}
    </div>
    <div className="study-actions">{Object.entries(presets).map(([name, value]) => {
      const preset = name === 'Balanced' ? defaultLayout(size, smart, event) : value
      return <button key={name} className="btn" aria-pressed={JSON.stringify(preset) === JSON.stringify(layout)} onClick={() => save(preset)}>{name}</button>
    })}</div>
    <Board key={id} layout={layout} sides={size === 'wide' && !smart} smart={smart} save={save} />
    <Transfer key={'file' + id} layout={layout} save={save} />
    <a className="btn" href="#/timer">Return to timer</a>
  </>
}

function Board({ layout, sides, smart, save }: {
  layout: Layout; sides: boolean; smart: boolean; save: (next: Layout) => void
}) {
  const { scramblePreview } = useSettings()
  const { seconds } = useWorkshop()
  const [selection, select] = useState<Widget>()
  const [over, hover] = useState<Slot>()
  const board = useRef<HTMLDivElement>(null)
  const { before, after } = arrange(layout, scramblePreview, sides)
  const shown = [...before, ...after]
  const selected = selection && shown.includes(selection) ? selection : shown[0]
  const order = slotOrder(layout)
  const sequence: Slot[] = sides ? [...before, 'timer', ...after] : shown
  const position = sequence.indexOf(selected)
  const large = layout.large ?? []
  const samples = { recent: layout.recent + ' solves', averages: 'ao5  13.02', stats: 'Best  11.76', goals: 'Under ' + seconds + 's', preview: '2D', extensions: 'Enabled tools', trend: 'Last 50' }

  function move(slot: Widget, target?: Slot) {
    if (!target || target === slot) return
    select(slot)
    save({ ...layout, order: moveSlot(order, slot, target) })
    requestAnimationFrame(() => board.current?.querySelector<HTMLButtonElement>('[data-slot="' + slot + '"]')?.focus())
  }
  function toggle(slot: Widget, show: boolean) {
    select(show ? slot : undefined)
    // Older layouts used the averages switch for both widgets.
    save({ ...layout, stats: layout.stats ?? layout.averages, [slot]: slot === 'recent' ? (show ? 10 : 0) : show })
  }
  function dropTarget(x: number, y: number) {
    const target = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-slot]')
    if (target && board.current?.contains(target)) return target.dataset.slot as Slot
  }
  function tile(slot: Widget) {
    return <button key={slot} data-slot={slot} className={large.includes(slot) ? 'large' : ''}
      aria-pressed={slot === selected} data-over={slot === over} onClick={() => select(slot)}
      onPointerDown={e => {
        if (e.button !== 0) return
        e.currentTarget.setPointerCapture(e.pointerId)
        select(slot)
      }}
      onPointerMove={e => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
        hover(dropTarget(e.clientX, e.clientY))
      }}
      onPointerCancel={() => hover(undefined)}
      onPointerUp={e => { move(slot, dropTarget(e.clientX, e.clientY)); hover(undefined) }}
      onKeyDown={e => {
        const step = e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : 0
        if (!step) return
        e.preventDefault()
        move(slot, sequence[sequence.indexOf(slot) + step])
      }}>
      {widgets[slot]}<small>{samples[slot]}</small>
    </button>
  }
  return <>
    <p>Drag a widget or use its arrow keys to move it. Changes save on this device.</p>
    <div ref={board} className={'layout-board' + (sides ? ' sides' : '')} role="group" aria-label="Layout preview">
      {sides && <div>{before.map(tile)}</div>}
      <b className="num" data-slot="timer" data-over={over === 'timer'}>{smart && <small>Live cube</small>}12.48</b>
      <div>{after.map(tile)}</div>
    </div>
    {selected && <div className="study-actions">
      <span role="status">{widgets[selected]} · {before.includes(selected) ? 'Left' : sides ? 'Right' : 'Below'} · {shown.indexOf(selected) + 1} of {shown.length}</span>
      <button className="btn" disabled={!position} onClick={() => move(selected, sequence[position - 1])}>Earlier</button>
      <button className="btn" disabled={position === sequence.length - 1} onClick={() => move(selected, sequence[position + 1])}>Later</button>
      <button className="btn" aria-pressed={large.includes(selected)} onClick={() => save({ ...layout, large: large.includes(selected) ? large.filter(w => w !== selected) : [...large, selected] })}>Large</button>
      {selected === 'recent' && <select aria-label="Recent solves" value={layout.recent} onChange={e => save({ ...layout, recent: Number(e.target.value) })}>
        {[5, 10, 12].map(n => <option value={n} key={n}>{n}</option>)}
      </select>}
      <button className="btn" onClick={() => toggle(selected, false)}>Hide</button>
    </div>}
    <div className="study-actions">{order.map(slot => slot !== 'timer' && !shown.includes(slot) &&
      <button key={slot} className="btn ghost" onClick={() => toggle(slot, true)}>+ {widgets[slot]}</button>)}</div>
  </>
}

function Transfer({ layout, save }: { layout: Layout; save: (next: Layout) => void }) {
  const [text, setText] = useState('')
  const [error, fail] = useState('')
  const { scramblePreview } = useSettings()
  const json = JSON.stringify({ ...layout, preview: layout.preview ?? scramblePreview })
  function download() {
    const link = document.createElement('a')
    link.download = 'cadence-layout.json'
    link.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }
  async function share() {
    try {
      await navigator.clipboard.writeText(json)
      toast('Layout copied.')
    } catch { setText(json); fail('Copy the layout text below.') }
  }
  function apply() {
    try {
      save(validateLayout(JSON.parse(text)))
      setText('')
      fail('')
      toast('Layout imported.')
    } catch (e) { fail(e instanceof SyntaxError ? 'Enter valid JSON.' : (e as Error).message) }
  }
  return <details className="layout-transfer">
    <summary>Import, export or share</summary>
    <div className="study-actions">
      <button className="btn" onClick={download}>Export file</button>
      <button className="btn" onClick={share}>Copy to share</button>
      <label className="btn">Choose file<input type="file" accept=".json,application/json" className="visually-hidden" onChange={async e => {
        const file = e.target.files?.[0]
        e.target.value = ''
        if (!file) return
        setText('')
        fail('')
        if (file.size > 8192) return fail('Choose a file under 8 KB.')
        try { setText(await file.text()) } catch { fail('Cannot read this file.') }
      }} /></label>
    </div>
    <textarea aria-label="Layout JSON" placeholder="Paste a shared layout" maxLength={8192} value={text} onChange={e => { setText(e.target.value); fail('') }} />
    {error && <p role="alert">{error}</p>}
    <button className="btn" disabled={!text.trim()} onClick={apply}>Replace selected layout</button>
  </details>
}
