import { lazy, Suspense, useEffect, useState } from 'react'
import { useSessionData } from '../hooks/useSessionData'
import { interactiveExample, resolveLesson, type Pack } from '../lib/lessons'
import { downloadJSON, extensionURL } from '../lib/catalogue'
import { toast } from '../lib/toast'
import { ExtensionLibrary } from './ExtensionLibrary'
import { download, install } from '../lib/installation'
import { limit, permission, validateExtension, type Extra } from '../lib/extensions'
import { LayoutEditor } from './LayoutEditor'
import { configure, enabled, tools, usePuzzleChoices, useWorkshop, type Tool } from '../lib/workshop'
import { Switch } from './Bits'
import { Dialog } from './Dialog'

const Player = lazy(() => import('./LessonPlayer').then(m => ({ default: m.LessonPlayer })))

const descriptions: Partial<Record<Tool, string>> = {
  cross: 'Plan a 3×3 or one-handed cross in 15 seconds. Compare your moves with the shortest solution.',
  studio: 'Review recorded pauses move by move or enter your own solution. Browse algorithms and installed lessons.',
  stream: 'Open a separate window for OBS Window Capture. It shows the clock on a green background.',
  previous: 'Race one of your last 12 solves or try to beat your median over five attempts.',
  competition: 'Start a round of three or five attempts. Timed attempts use inspection where the event allows it.',
  metric: 'Choose a mean, average, median or success rate below the timer. Set the sample size under Custom average.',
}

const tabs = { tools: 'Timer tools', library: 'Library', import: 'Add or share' }

export function ExtensionsPage() {
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const read = () => setHash(location.hash)
    window.addEventListener('hashchange', read)
    return () => window.removeEventListener('hashchange', read)
  }, [])
  const [path, query] = hash.split('?')
  const tab = path === '#/extensions/import' ? 'import' : path === '#/extensions/library' ? 'library' : 'tools'
  const params = new URLSearchParams(query)
  const source = params.get(tab === 'library' ? 'library' : 'url') ?? ''
  return <div className="page extensions-page">
    <div className="pagehead"><h1>Extensions</h1></div>
    <nav className="extension-tabs" aria-label="Extension sections">
      {Object.entries(tabs).map(([id, label]) => <a key={id} href={'#/extensions/' + id} aria-current={tab === id ? 'page' : undefined}>{label}</a>)}
    </nav>
    <Workshop key={source} section="extensions" tab={tab} source={source} />
  </div>
}

export function Workshop({ section, tab, source = '' }: { section: 'layout' | 'extensions'; tab?: keyof typeof tabs; source?: string }) {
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
  const [link, setLink] = useState(source)
  const [origin, setOrigin] = useState('')
  const inspect = async (file: Blob | string) => {
    checking(true)
    fail('')
    try {
      if (typeof file !== 'string' && file.size > limit) throw Error('Use a pack under 64 KB.')
      setOrigin(typeof file === 'string' ? new URL(extensionURL(file)).origin : '')
      const raw = typeof file === 'string' ? await downloadJSON(file) : await file.text()
      const pack = await validateExtension(raw)
      if ([...p.packs, ...p.extras].some(x => x.id === pack.id)) throw Error('Remove the existing pack with this ID first.')
      if ('kind' in pack) return setExtra(pack)
      select(0)
      show(pack)
    } catch (e) { fail(e instanceof SyntaxError ? 'Choose a valid JSON file.' : (e as Error).message) }
    finally { checking(false) }
  }
  const add = (pack: Pack | Extra) => {
    try {
      install(pack)
      if ('kind' in pack) toast('Added ' + pack.title, { label: 'Open library', run: () => location.assign('#/extensions/library') })
    } catch (e) { fail((e as Error).message) }
    show(undefined)
    setExtra(undefined)
  }
  return <div className="workshop">
    {tab !== 'import' && <div className="study-actions">
      <select aria-label="Puzzle" value={event} onChange={e => choose(e.target.value)}>
        {section === 'extensions' && <option value="all">All puzzles</option>}
        {choices.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
      </select>
    </div>}
    {section === 'layout' ? <LayoutEditor event={event} /> : <>
      {(!tab || tab === 'tools') && <>
        <p className="dim">Show the Extensions widget in your timer layout to use these tools. Puzzle settings override the defaults for all puzzles. Numeric settings apply everywhere.</p>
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
      </>}
      {(!tab || tab === 'library') && <ExtensionLibrary event={event} source={tab === 'library' ? source : ''} />}
      {(!tab || tab === 'import') && <>
        <p>Have a collection? <a href="#/extensions/library">Add a library</a> or <a href="https://github.com/Serendeep/cadence-extensions/fork" target="_blank" rel="noreferrer">fork the starter library</a>.</p>
        <h3>Install from a link</h3>
        <p>Paste a public GitHub file link or a direct HTTPS link to a JSON extension. Preview contacts the host. Installed copies work offline and never update automatically.</p>
        <form className="pack-form" onSubmit={e => { e.preventDefault(); void inspect(link) }}>
          <label>Extension URL<input type="url" required disabled={busy} value={link} placeholder="https://example.org/theme.json" onChange={e => setLink(e.target.value)} /></label>
          <div className="study-actions">
            <button className="btn primary" disabled={!link || busy}>Preview extension</button>
            <button type="button" className="btn" disabled={!link || busy} onClick={async () => {
              fail('')
              try {
                const url = extensionURL(link)
                await navigator.clipboard.writeText('https://timer.serendeep.app/#/extensions/import?url=' + encodeURIComponent(url))
                toast('Copied preview link')
              } catch (e) { fail((e as Error).message) }
            }}>Copy preview link</button>
          </div>
        </form>
        <p><a href="https://github.com/Serendeep/cadence-extensions/fork" target="_blank" rel="noreferrer">Fork the library</a> or <a href="https://github.com/Serendeep/cadence/fork" target="_blank" rel="noreferrer">fork Cadence</a> to adapt a <a href="https://github.com/Serendeep/cadence/tree/main/src/catalogue/examples" target="_blank" rel="noreferrer">theme or puzzle example</a>. Give your version a unique ID and paste its file link above.</p>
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
      </>}
      {busy && <p role="status">Checking extension…</p>}
      {error && <p role="alert" className="bad">{error}</p>}
      {extra && <Dialog title={extra.title} onClose={() => setExtra(undefined)}>
        {origin && <p>{origin}</p>}
        <p>{permission(extra)}</p>
        <p>{extra.kind === 'theme' ? extra.base + ' · ' + extra.accent : extra.generator ? 'Local scramble generator' : extra.scrambles?.length + ' scrambles'}</p>
        <button className="btn primary" onClick={() => add(extra)}>Install pack</button>
      </Dialog>}
      {preview && <Dialog title={preview.title} onClose={() => show(undefined)}>
        <div className="pack-preview">
          {origin && <p>{origin}</p>}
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
