import { useLayoutEffect, useState, type CSSProperties } from 'react'
import { contrast, fonts, stickers, themeIssue, themeVariables, type Design } from '../lib/themes'
import { validateExtension, type ThemePack } from '../lib/extensions'
import { getWorkshop, replaceWorkshop, usePuzzleChoices, useWorkshop } from '../lib/workshop'
import { download } from '../lib/installation'
import { toast } from '../lib/toast'
import { solvedCube, applyAlg, type Face } from '../lib/cube'
import { CubeNet } from './Cube'
import './ThemeEditor.css'

const sample = applyAlg(solvedCube(), "R U R' U' F2")
const palettes = [
  ['Graphite', '#141416', '#1c1c1f', '#ecebe8', '#e2b714'],
  ['Mocha', '#1e1e2e', '#313244', '#cdd6f4', '#cba6f7'],
  ['Tokyo night', '#1a1b26', '#24283b', '#c0caf5', '#7aa2f7'],
  ['Nord', '#242933', '#2e3440', '#e5e9f0', '#88c0d0'],
  ['Gruvbox', '#282828', '#3c3836', '#ebdbb2', '#fabd2f'],
  ['Rosé pine', '#191724', '#26233a', '#e0def4', '#ebbcba'],
  ['OLED', '#000000', '#101010', '#ffffff', '#dddddd'],
  ['Matcha', '#1d2420', '#252e29', '#e6ede8', '#7fd19b'],
  ['Paper', '#f2f1ee', '#e8e6e1', '#1b1b1b', '#c22e35'],
  ['Solarized', '#fdf6e3', '#eee8d5', '#40575f', '#146699'],
  ['Mono light', '#ffffff', '#f3f3f3', '#111111', '#2a62c9'],
]

function preset([title, background, surface, text, accent]: string[]) {
  const base = contrast(background, '#ffffff') > contrast(background, '#000000') ? 'graphite' : 'paper'
  return {
    version: 1, kind: 'theme', id: '', title, base, accent,
    design: { background, surface, text, stickers, font: 'Sans', weight: 500, scale: 100 },
  } satisfies ThemePack
}

function editable(pack: ThemePack) {
  return { ...pack, design: pack.design ?? preset(palettes.find(p => p[0].toLowerCase() === pack.base)!).design }
}

function Colour({ label, value, change }: { label: string; value: string; change: (colour: string) => void }) {
  return <label className="theme-colour"><input type="color" value={value} onChange={e => change(e.target.value)} />
    <span>{label}<small className="mono">{value}</small></span></label>
}

export default function ThemeEditor({ event, active, close }: { event: string; active?: string; close: () => void }) {
  const p = useWorkshop()
  const choices = usePuzzleChoices(event)
  const installed = p.extras.filter(item => item.kind === 'theme')
  const [scope, setScope] = useState(p.themes?.[event] ? event : 'all')
  const [draft, setDraft] = useState(() => {
    const current = installed.find(item => item.id === active)
    const base = document.documentElement.dataset.theme?.replace('-', ' ')
    return editable(current ?? preset(palettes.find(row => row[0].toLowerCase() === base) ?? palettes[0]))
  })
  const [error, fail] = useState('')
  const [live, preview] = useState(false)
  const d = draft.design
  const issue = themeIssue(draft)
  const update = (patch: Partial<Design>) => setDraft({ ...draft, design: { ...d, ...patch } })
  const vars = themeVariables(draft)
  useLayoutEffect(() => {
    if (!live || issue) return
    const style = document.body.style
    const values = themeVariables(draft)
    values['color-scheme'] = draft.base === 'graphite' ? 'dark' : 'light'
    for (const [k,v] of Object.entries(values)) style.setProperty(k, v)
    return () => { for (const k of Object.keys(values)) style.removeProperty(k) }
  }, [live, draft, issue])

  async function save(mode: 'copy' | 'update' | 'export') {
    try {
      const item = { ...draft, title: draft.title.trim(), id: mode !== 'copy' && draft.id ? draft.id : crypto.randomUUID() }
      await validateExtension(JSON.stringify(item))
      if (mode === 'export') return download(item)
      const current = getWorkshop()
      if (mode === 'copy' && current.extras.length + current.packs.length >= 32) throw Error('Remove a pack before adding another.')
      const extras = mode === 'copy' ? [...current.extras, item] : current.extras.map(x => x.id === item.id ? item : x)
      const target = scope === 'all' ? { themePack: item.id } : { themes: { ...current.themes, [scope]: item.id } }
      replaceWorkshop({ ...current, extras, ...target })
      close()
      toast('Saved ' + item.title)
    } catch (e) { fail((e as Error).message) }
  }

  return <section className="theme-editor">
    <div className="theme-sample" style={vars as CSSProperties}>
      <div><small>3×3 · ao5 13.07</small><div className="bigtime">12.84</div><small>Personal best</small></div>
      <CubeNet state={sample} size={8} />
    </div>
    <div className="theme-presets">
      {palettes.map(row => <button key={row[0]} type="button" onClick={() => setDraft(editable(preset(row)))}
        style={{ background: row[1], color: row[3] }}><i style={{ background: row[4] }} />{row[0]}</button>)}
    </div>
    {installed.length > 0 && <label>Installed theme<select value={draft.id} onChange={e => setDraft(editable(installed.find(x => x.id === e.target.value)!))}>
      <option disabled value="">Choose a theme to edit</option>
      {installed.map(t => <option key={t.id} value={t.id}>{t.title}</option>)}
    </select></label>}
    <label>Theme name<input type="text" maxLength={60} value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })} /></label>
    <div className="theme-colours">
      {(['background','surface','text'] as const).map(key => <Colour key={key} label={key} value={d[key]} change={v => update({ [key]: v })} />)}
      <Colour label="Accent" value={draft.accent} change={accent => setDraft({ ...draft, accent })} />
    </div>
    <small role="status">{issue ?? 'Text contrast · ' + contrast(d.text, d.background).toFixed(2) + ':1 on background · ' + contrast(d.text, d.surface).toFixed(2) + ':1 on surface'}</small>
    <label className="theme-live"><input type="checkbox" checked={live} onChange={e => preview(e.target.checked)} /> Preview across settings</label>
    <details><summary>Timer and 3×3 sticker colours</summary>
      <label>Timer font<select value={d.font} onChange={e => update({ font: e.target.value as Design['font'] })}>
        {Object.keys(fonts).map(name => <option key={name}>{name}</option>)}</select></label>
      <label>Size · {d.scale}%<input type="range" min="70" max="115" step="5" value={d.scale} onChange={e => update({ scale: Number(e.target.value) })} /></label>
      <label>Weight · {d.weight}<input type="range" min="300" max="700" step="50" value={d.weight} onChange={e => update({ weight: Number(e.target.value) })} /></label>
      <div className="theme-colours">{(Object.keys(stickers) as Face[]).map(face =>
        <Colour key={face} label={face} value={d.stickers[face]} change={v => update({ stickers: { ...d.stickers, [face]: v } })} />)}</div>
    </details>
    <label>Apply to<select value={scope} onChange={e => setScope(e.target.value)}>
      <option value="all">All puzzles</option>{choices.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
    </select></label>
    {scope === 'all' && p.themes?.[event] && <small>The current puzzle keeps its own theme. Reset it in Extensions to use the global theme.</small>}
    {error && <span role="alert">{error}</span>}
    <div className="study-actions">
      <button className="btn primary" disabled={!!issue || !draft.title.trim()} onClick={() => void save('copy')}>{draft.id ? 'Save a copy' : 'Save theme'}</button>
      {draft.id && <button className="btn" disabled={!!issue || !draft.title.trim()} onClick={() => void save('update')}>Update theme</button>}
      <button className="btn" disabled={!!issue || !draft.title.trim()} onClick={() => void save('export')}>Export JSON</button>
      <button className="textbtn" onClick={close}>Cancel</button>
    </div>
  </section>
}
