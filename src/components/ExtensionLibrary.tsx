import { useEffect, useRef, useState } from 'react'
import { catalogue, fetchUpdate, updateStatus } from '../lib/catalogue'
import { permission, validateExtension, type Extension, type PuzzlePack } from '../lib/extensions'
import { configure, getWorkshop, useWorkshop } from '../lib/workshop'
import { createSession, db } from '../lib/db'
import { setSettings } from '../lib/settings'
import { download, install, learnLink, remove } from '../lib/installation'
import type { Pack } from '../lib/lessons'
import { RemoveButton } from './RemoveButton'
import metadata from '../catalogue/collection.json'
import { Dialog } from './Dialog'
import { Libraries } from './Libraries'
import { matchesExtension } from '../lib/libraries'
import { Switch } from './Bits'
import ladder from '../catalogue/examples/cross-ladder.json?raw'
import tracking from '../catalogue/examples/pair-tracking.json?raw'
import ortega from '../catalogue/examples/ortega-faces.json?raw'
import octahedron from '../catalogue/examples/fto.json?raw'
import redi from '../catalogue/examples/redi_cube.json?raw'
import kilo from '../catalogue/examples/kilominx.json?raw'
import tide from '../catalogue/examples/tide.json?raw'
import pocket from '../catalogue/examples/pocket.json?raw'
import '../styles/extensions.css'

const screenshots = import.meta.glob<string>('../catalogue/screenshots/*.png', { eager: true, import: 'default' })
const details = new Map(metadata.entries.map(e => [e.file.split('/').pop()!.slice(0, -5), e]))
const examples = [tracking, ortega, ladder, tide, pocket, octahedron, redi, kilo].map(raw => ({ raw, pack: JSON.parse(raw) as Extension }))
async function practice(pack: PuzzlePack) {
  const active = getWorkshop().practice
  const existing = active?.id === pack.id && await db.sessions.get(active.sessionId)
  const sessionId = existing && existing.event === pack.event ? active.sessionId : await createSession(pack.title, pack.event)
  configure({ practice: { id: pack.id, sessionId } })
  setSettings({ sessionId })
  location.assign('#/timer')
}

export function ExtensionLibrary({ event, source }: { event: string; source: string }) {
  const [image, setImage] = useState<{ title: string; url: string }>()
  const [search, setSearch] = useState(() => new URLSearchParams(location.hash.split('?')[1]).get('search') ?? '')
  const p = useWorkshop()
  const selectedTheme = event === 'all' ? p.themePack : p.themes?.[event]
  function toggleTheme(id: string) {
    const next = selectedTheme === id ? undefined : id
    if (event === 'all') return configure({ themePack: next })
    const themes = { ...p.themes }
    if (next) themes[event] = next
    else delete themes[event]
    configure({ themes })
  }
  const [busy, setBusy] = useState('')
  const [message, report] = useState('')
  const [review, setReview] = useState<{ current: Pack; next: Pack }>()
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])
  const uninstall = (item: Extension) => { remove(item); setReview(undefined); report('') }
  const installed = [...p.packs, ...p.extras]
  const run = async (id: string, action: (signal: AbortSignal) => Promise<void>) => {
    const controller = new AbortController()
    request.current = controller
    report('')
    setBusy(id)
    try { await action(controller.signal) }
    catch (error) { report((error as Error).message) }
    finally { setBusy('') }
  }
  const replace = (current: Pack, next: Pack) => {
    const { packs } = getWorkshop()
    if (!packs.includes(current)) return report('The installed copy changed. Check again.')
    configure({ packs: packs.map(x => x === current ? next : x) })
    report('Updated ' + next.title)
  }
  const available = (entries: { raw: string; pack: Extension }[], community: boolean) =>
    entries.map(({ raw, pack }) => {
      const info = details.get(pack.id)
      if (installed.some(x => x.id === pack.id) || !matchesExtension(pack, search, info ? metadata.author + ' ' + info.description : '')) return null
      const url = info?.screenshot && screenshots['../catalogue/screenshots/' + info.screenshot]
      return <div className="extension-row" key={pack.id}>
        <span>{pack.title}{info && <small>{info.description} · v{info.release}</small>}<small>{permission(pack)}</small></span>
        {url && <button className="textbtn" onClick={() => setImage({ title: pack.title, url })}>Screenshot</button>}
        {!community && <button className="textbtn" onClick={() => download(pack)}>Example</button>}
        <button className="btn" disabled={!!busy} onClick={() => void run(pack.id, async signal => {
          const item = await validateExtension(raw)
          if (!signal.aborted) install(item, community)
        })}>{busy === pack.id ? 'Checking…' : 'Install'}</button>
      </div>
    })
  return <section className="extensions">
    {image && <Dialog title={image.title} onClose={() => setImage(undefined)}>
      <img src={image.url} alt={image.title + ' in Learn'} style={{ width: '100%' }} />
      <button className="btn" onClick={() => setImage(undefined)}>Close</button>
    </Dialog>}
    <label className="pack-form">Search extensions<input type="text" placeholder="Name, puzzle, author or type" value={search} onChange={e => setSearch(e.target.value)} /></label>
    <Libraries source={source} search={search} />
    <h3>Installed</h3>
    <p className="dim">Packs stay on this device. They cannot run code, read solves or contact other sites.</p>
    {p.packs.length > 0 && <p className="dim">Switch off a lesson pack to hide it in Learn and Move studio. Your notes stay saved.</p>}
    {!installed.length && <p className="dim">No packs installed.</p>}
    {installed.filter(item => matchesExtension(item, search)).map(item => <div className="extension-row" key={item.id}>
      <span>{'lessons' in item && !p.hiddenPacks?.includes(item.id) ? <a href={learnLink(item)}>{item.title}</a> : item.title}
        <small>{permission(item)}</small></span>
      {'lessons' in item && <Switch label={'Show ' + item.title + ' in Learn'} checked={!p.hiddenPacks?.includes(item.id)}
        onChange={show => configure({ hiddenPacks: show ? p.hiddenPacks?.filter(id => id !== item.id) : [...(p.hiddenPacks ?? []), item.id] })} />}
      {'lessons' in item && p.community.includes(item.id) && <button className="textbtn" disabled={!!busy}
        onClick={() => void run(item.id, async signal => {
          setReview(undefined)
          const next = await fetchUpdate(item, signal)
          const status = updateStatus(item, next)
          if (status === 'same') report(item.title + ' is up to date.')
          else if (status === 'review') setReview({ current: item, next })
          else replace(item, next)
        })}>{busy === item.id ? 'Checking…' : 'Check for updates'}</button>}
      {'kind' in item && item.kind === 'theme' && <button className="textbtn" onClick={() =>
        toggleTheme(item.id)}>{selectedTheme === item.id ? 'Reset' : 'Apply'}</button>}
      {'kind' in item && item.kind === 'puzzle' && <button className="textbtn" disabled={!!busy} onClick={() =>
        void run(item.id, () => practice(item))}>Practice</button>}
      <button className="textbtn" onClick={() => download(item)}>Export</button>
      {p.community.includes(item.id) || examples.some(e => JSON.stringify(e.pack) === JSON.stringify(item))
        ? <button className="textbtn" disabled={!!busy} onClick={() => uninstall(item)}>Remove</button>
        : <RemoveButton title={`Remove “${item.title}” from this device?`} disabled={!!busy} remove={() => uninstall(item)} />}
    </div>)}
    {review && <div className="extension-row">
      <span>{review.next.title} requests a change<small>Current access · {permission(review.current)}</small>
        <small>New access · {permission(review.next)}</small></span>
      <button className="textbtn" onClick={() => setReview(undefined)}>Keep current</button>
      <button className="btn" onClick={() => { replace(review.current, review.next); setReview(undefined) }}>Allow and update</button>
    </div>}
    <p role="status">{message}</p>
    <h3>Community lessons</h3>
    <a target="_blank" rel="noreferrer" href={metadata.profile}>{metadata.author}</a>
    <p className="dim">Updates download installed community packs from <a target="_blank" rel="noreferrer" href="https://github.com/Serendeep/cadence-extensions">Serendeep/cadence-extensions</a>. Cadence asks before changing access.</p>
    <div className="work-row">Automatic updates<Switch label="Automatic updates" checked={p.autoUpdate} onChange={autoUpdate => configure({ autoUpdate })} /></div>
    {available(catalogue, true)}
    <h3>Practice packs, themes and puzzles</h3>
    <p className="dim">Practice uses a separate session. Starting another pack returns the previous session to regular scrambles. Saved solves stay in the session.</p>
    {available(examples, false)}
  </section>
}
