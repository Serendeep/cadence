import { lazy, Suspense, useState } from 'react'
import { useSessionData } from '../hooks/useSessionData'
import { interactiveExample, resolveLesson, type Pack } from '../lib/lessons'
import { ExtensionLibrary } from './ExtensionLibrary'
import { download, install } from '../lib/installation'
import { permission, validateExtension, type Extra } from '../lib/extensions'
import { LayoutEditor } from './LayoutEditor'
import { configure, enabled, tools, usePuzzleChoices, useWorkshop, type Tool } from '../lib/workshop'
import { Switch } from './Bits'
import { Dialog } from './Dialog'

const Player = lazy(() => import('./LessonPlayer').then(m => ({ default: m.LessonPlayer })))

const descriptions: Partial<Record<Tool, string>> = {
  cross: 'Explore cross solutions for the current 3×3 or one-handed scramble.',
  studio: 'Replay your latest solve or enter moves by hand. Browse algorithms and installed lessons.',
  stream: 'Open a separate window for OBS Window Capture. It shows the clock on a green background.',
  previous: 'Select one of your last 12 results to beat.',
  competition: 'Start a round of three or five attempts. Timed attempts use inspection where the event allows it.',
  metric: 'Choose a mean, average, median or success rate below the timer. Set the sample size under Custom average.',
}

export function Workshop({ section }: { section: 'layout' | 'extensions' }) {
  const { session, latest } = useSessionData()
  const [choice, choose] = useState('')
  const event = choice || session?.event || '333'
  const choices = usePuzzleChoices(event)
  const p = useWorkshop()
  const [extra, setExtra] = useState<Extra>()
  const [preview, show] = useState<Pack>()
  const [index, select] = useState(0)
  const [busy, checking] = useState(false)
  const [error, fail] = useState('')
  const inspect = async (file: Blob) => {
    checking(true)
    fail('')
    try {
      if (file.size > 65536) throw Error('Use a pack under 64 KB.')
      const pack = await validateExtension(await file.text())
      if ([...p.packs, ...p.extras].some(x => x.id === pack.id)) throw Error('Remove the existing pack with this ID first.')
      if ('kind' in pack) return setExtra(pack)
      select(0)
      show(pack)
    } catch (e) { fail(e instanceof SyntaxError ? 'Choose a valid JSON file.' : (e as Error).message) }
    finally { checking(false) }
  }
  const add = (pack: Pack | Extra) => {
    try { install(pack) } catch (e) { fail((e as Error).message) }
    show(undefined)
    setExtra(undefined)
  }
  return <div className="workshop">
    <div className="study-actions">
      <select aria-label="Puzzle" value={event} onChange={e => choose(e.target.value)}>
        {section === 'extensions' && <option value="all">All puzzles</option>}
        {choices.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
      </select>
    </div>
    {section === 'layout' ? <LayoutEditor event={event} /> : <>
      <p className="dim">Tools appear below the timer. Puzzle settings override the defaults for all puzzles. Numeric settings apply everywhere.</p>
      {(Object.keys(tools) as Tool[]).map(key => {
        const field = key === 'beat' ? 'bpm' : key === 'race' ? 'seconds' : key === 'average' ? 'average' : null
        const [min, max] = key === 'beat' ? [30, 240] : key === 'race' ? [1, 3600] : [3, 1000]
        return <div className="work-row" key={key}><span>{tools[key]}{descriptions[key] && <small className="dim tool-description">{descriptions[key]}</small>}</span>
          {field && <label><input type="number" aria-label={tools[key]} min={min} max={max} defaultValue={p[field]} onBlur={e => {
            const n = Math.round(Math.max(min, Math.min(max, Number(e.target.value))))
            configure({ [field]: n })
            e.target.value = String(n)
          }} /> {key === 'beat' ? 'bpm' : key === 'race' ? 'sec' : 'solves'}</label>}
          <Switch label={tools[key]} checked={enabled(p,event,key)} onChange={v => configure({ enabled: { ...p.enabled, [event]: { ...p.enabled[event], [key]: v } } })} />
        </div>
      })}
      {event !== 'all' && <button className="textbtn" onClick={() => configure({ enabled: { ...p.enabled, [event]: {} } })}>Use all-puzzle defaults</button>}
      <ExtensionLibrary event={event} />
      <h3>Import or create a pack</h3>
      <p className="dim">Choose a JSON file to review its access. Imported packs never update automatically.</p>
      <div className="study-actions">
        <label className="btn primary">Add pack<input className="visually-hidden" disabled={busy} type="file" accept=".json,application/json" onChange={e => {
          const file = e.target.files?.[0]
          if (file) void inspect(file)
          e.target.value = ''
        }} /></label>
        <button className="btn" onClick={() => download(interactiveExample)}>Download example</button>
      </div>
      <details className="practice-links">
        <summary>Create a lesson</summary>
        <form className="pack-form" onSubmit={e => {
          e.preventDefault()
          const fields = new FormData(e.currentTarget)
          const value = (key: string) => String(fields.get(key) ?? '').trim()
          const title = value('title')
          const setup = value('setup')
          const alg = value('alg')
          const steps = value('steps').split(/\r?\n/).map(s => s.trim()).filter(Boolean)
          const draft: Pack = {
            version: 2, id: crypto.randomUUID(), title, event: value('puzzle'),
            lessons: [{ id: 'practice', title, steps, setup: setup || (fields.has('solved') ? '' : undefined), alg: alg || undefined }],
          }
          void inspect(new Blob([JSON.stringify(draft)]))
        }}>
          <label>Puzzle<select name="puzzle" defaultValue={event === 'all' ? session?.event : event}>
            {choices.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select></label>
          <label>Lesson title<input name="title" type="text" maxLength={60} required /></label>
          <label>Setup moves<input name="setup" type="text" className="mono" maxLength={1024} placeholder="R U' R'" /></label>
          {latest?.scramble && <button className="textbtn" type="button" onClick={e => {
            const form = e.currentTarget.form!
            const puzzle = form.elements.namedItem('puzzle') as HTMLSelectElement
            const setup = form.elements.namedItem('setup') as HTMLInputElement
            puzzle.value = latest.event
            setup.value = latest.scramble
          }}>Use last scramble · {latest.event}</button>}
          <label>Algorithm<input name="alg" type="text" className="mono" maxLength={1024} placeholder="R U R'" /></label>
          <label><input name="solved" type="checkbox" /> Start solved when setup is blank</label>
          <small className="dim">Otherwise, a blank setup uses the inverse of the algorithm. Leave the algorithm blank to study a position.</small>
          <label>Steps · one per line<textarea name="steps" maxLength={5010} required placeholder="Find the corner above the empty slot." /></label>
          <button type="submit" className="btn" disabled={busy}>Preview lesson</button>
        </form>
      </details>
      {busy && <p role="status">Checking puzzle moves…</p>}
      {error && <p role="alert" className="bad">{error}</p>}
      {extra && <Dialog title={extra.title} onClose={() => setExtra(undefined)}>
        <p>{permission(extra)}</p>
        <p>{extra.kind === 'theme' ? extra.base + ' · ' + extra.accent : extra.generator ? 'Local scramble generator' : extra.scrambles?.length + ' scrambles'}</p>
        <button className="btn primary" onClick={() => add(extra)}>Install pack</button>
      </Dialog>}
      {preview && <Dialog title={preview.title} onClose={() => show(undefined)}>
        <div className="pack-preview">
          <p>{permission(preview)} · {preview.lessons.length} {preview.lessons.length === 1 ? 'lesson' : 'lessons'}</p>
          <select aria-label="Preview lesson" value={index} onChange={e => select(Number(e.target.value))}>
            {preview.lessons.map((l,i) => <option key={l.id} value={i}>{l.title}</option>)}
          </select>
          <Suspense fallback={<p>Loading puzzle…</p>}><Player key={index} event={preview.event} item={resolveLesson(preview, preview.lessons[index])} /></Suspense>
          <ol>{preview.lessons[index].steps.map((step,i) => <li key={i}>{step}</li>)}</ol>
          <div className="row">
            <button type="button" className="btn ghost" onClick={() => show(undefined)}>Cancel</button>
            <button type="button" className="btn" onClick={() => download(preview)}>Export</button>
            <button type="button" className="btn primary" onClick={() => add(preview)}>Install pack</button>
          </div>
        </div>
      </Dialog>}
    </>}
  </div>
}
