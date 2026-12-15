import { useState } from 'react'
import { useSessionData } from '../hooks/useSessionData'
import { EVENTS } from '../lib/events'
import { example, parsePack, type Pack } from '../lib/lessons'
import { useSettings } from '../lib/settings'
import { toast } from '../lib/toast'
import { configure, defaultLayout, enabled, presets, tools, useScreen, useWorkshop, type Layout, type Screen, type Tool } from '../lib/workshop'
import { Switch } from './Bits'

function download(pack: Pack) {
  const link = document.createElement('a')
  link.download = pack.id + '.json'
  link.href = URL.createObjectURL(new Blob([JSON.stringify(pack, null, 2)], { type: 'application/json' }))
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

export function Workshop({ section }: { section: 'layout' | 'extensions' }) {
  const { session } = useSessionData()
  const [choice, choose] = useState('')
  const event = choice || session?.event || '333'
  const screen = useScreen()
  const [size, setSize] = useState<Screen>(screen)
  const p = useWorkshop()
  const { scramblePreview } = useSettings()
  const id = event + ':' + size
  const layout = p.layouts[id] ?? defaultLayout(size)
  const set = (next: Layout) => configure({ layouts: { ...p.layouts, [id]: next } })
  const install = async (file: File) => {
    try {
      if (file.size > 65536) throw Error('Use a pack under 64 KB.')
      const pack = parsePack(await file.text())
      if (p.packs.some(x => x.id === pack.id)) throw Error('Remove the existing pack with this ID first.')
      configure({ packs: [...p.packs, pack] })
      toast('Added ' + pack.title, { label: 'Open Learn', run: () => location.assign('#/learn?event=' + pack.event) })
    } catch (e) { toast(e instanceof SyntaxError ? 'Choose a valid JSON file.' : (e as Error).message) }
  }
  return <div className="workshop">
    <div className="study-actions">
      <select aria-label="Puzzle" value={event} onChange={e => choose(e.target.value)}>
        {section === 'extensions' && <option value="all">All puzzles</option>}
        {EVENTS.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
      </select>
      {section === 'layout' && <select aria-label="Screen size" value={size} onChange={e => setSize(e.target.value as Screen)}>
        <option value="wide">Wide screen</option><option value="compact">Compact screen</option>
      </select>}
    </div>
    {section === 'layout' ? <>
      <p className="dim">Choose a preset or adjust the timer for this puzzle and screen size. Changes save on this device.</p>
      <div className="study-actions">{Object.entries(presets).map(([name, value]) => {
        const preset = name === 'Balanced' ? defaultLayout(size) : value
        return <button key={name} className="btn" aria-pressed={JSON.stringify(preset) === JSON.stringify(layout)} onClick={() => set(preset)}>{name}</button>
      })}</div>
      <div className={'layout-sample ' + size + (layout.swap ? ' reversed' : '')} aria-label="Layout preview">
        <span>{layout.recent > 0 && 'Recent'}</span><b className="num">12.48</b><span>{layout.trend && 'Trend '}{layout.averages && 'Averages'}</span>
      </div>
      <label className="work-row">Recent solves<select value={layout.recent} onChange={e => set({ ...layout, recent: Number(e.target.value) })}>
        {[0, 5, 10, 12].map(n => <option value={n} key={n}>{n || 'Off'}</option>)}
      </select></label>
      {([['averages','Averages'],['trend','Trend'],['preview','Scramble preview'],['swap',size === 'wide' ? 'Swap sides' : 'Reverse order']] as const).map(([key,label]) =>
        <div className="work-row" key={key}>{label}<Switch label={label} checked={layout[key] ?? scramblePreview} onChange={v => set({ ...layout, [key]: v })} /></div>)}
      <a className="btn" href="#/timer">Return to timer</a>
    </> : <>
      <p className="dim">Tools appear below the timer. Puzzle settings override the defaults for all puzzles. Numeric settings apply everywhere.</p>
      {(Object.keys(tools) as Tool[]).map(key => {
        const field = key === 'beat' ? 'bpm' : key === 'race' ? 'seconds' : key === 'average' ? 'average' : null
        const [min, max] = key === 'beat' ? [30, 240] : key === 'race' ? [1, 3600] : [3, 1000]
        return <div className="work-row" key={key}><span>{tools[key]}</span>
          {field && <label><input type="number" aria-label={tools[key]} min={min} max={max} defaultValue={p[field]} onBlur={e => {
            const n = Math.round(Math.max(min, Math.min(max, Number(e.target.value))))
            configure({ [field]: n })
            e.target.value = String(n)
          }} /> {key === 'beat' ? 'bpm' : key === 'race' ? 'sec' : 'solves'}</label>}
          <Switch label={tools[key]} checked={enabled(p,event,key)} onChange={v => configure({ enabled: { ...p.enabled, [event]: { ...p.enabled[event], [key]: v } } })} />
        </div>
      })}
      {event !== 'all' && <button className="textbtn" onClick={() => configure({ enabled: { ...p.enabled, [event]: {} } })}>Use all-puzzle defaults</button>}
      <h3>Lesson packs</h3>
      <p className="dim">Add plain-text lessons to Learn from a JSON file. Packs stay on this device and contain no executable code.</p>
      <div className="study-actions">
        <label className="btn primary">Add pack<input className="visually-hidden" type="file" accept=".json,application/json" onChange={e => {
          const file = e.target.files?.[0]
          if (file) void install(file)
          e.target.value = ''
        }} /></label>
        <button className="btn" onClick={() => download(example)}>Download example</button>
      </div>
      {p.packs.map(pack => <div className="work-row" key={pack.id}>
        <a href={'#/learn?event=' + pack.event}>{pack.title}</a>
        <button className="textbtn" onClick={() => download(pack)}>Export</button>
        <button className="textbtn" onClick={() => configure({ packs: p.packs.filter(x => x.id !== pack.id) })}>Remove</button>
      </div>)}
    </>}
  </div>
}
