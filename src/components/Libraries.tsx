import { useEffect, useRef, useState } from 'react'
import { downloadJSON } from '../lib/catalogue'
import { limit, permission, type Extension } from '../lib/extensions'
import { downloadJSONFile, install } from '../lib/installation'
import { libraryURL, matchesExtension, parseLibrary, type Library, type LibrarySource } from '../lib/libraries'
import { getWorkshop, replaceWorkshop, useWorkshop } from '../lib/workshop'
import { toast } from '../lib/toast'
import { Dialog } from './Dialog'

interface Preview extends LibrarySource { data: Library }

function save(sub: LibrarySource, remove = false) {
  const p = getWorkshop()
  const libraries = (p.libraries ?? []).filter(s => s.url !== sub.url)
  if (!remove) libraries.push({ url: sub.url, raw: sub.raw })
  if (libraries.length > 6) throw Error('Remove a library before adding another. The limit is six.')
  replaceWorkshop({ ...p, libraries })
}

export function Libraries({ source, search }: { source: string; search: string }) {
  const { libraries } = useWorkshop()
  const [link, setLink] = useState(source)
  const [preview, show] = useState<Preview>()
  const [error, fail] = useState('')
  const [busy, checking] = useState(false)
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])
  async function inspect(input: string) {
    const controller = new AbortController()
    request.current = controller
    checking(true)
    fail('')
    try {
      const url = libraryURL(input)
      if (url.length > 2048) throw Error('Use a shorter public URL.')
      const raw = await downloadJSON(url, controller.signal)
      const data = await parseLibrary(raw, controller.signal)
      if (!controller.signal.aborted) show({ url, raw, data })
    } catch (e) { fail(e instanceof SyntaxError ? 'Expected a library JSON file.' : (e as Error).message) }
    finally { checking(false) }
  }
  const existing = libraries?.find(s => s.url === preview?.url)
  return <>
    <details open={!!source} className="practice-links">
      <summary>Add a library</summary>
      <form className="pack-form" onSubmit={e => { e.preventDefault(); void inspect(link) }}>
        <label>Library URL<input type="url" required maxLength={2048} value={link} onChange={e => setLink(e.target.value)} placeholder="https://github.com/you/cadence-extensions" /></label>
        <small>Preview contacts the host. Paste a GitHub repository with library.json on main, or a public HTTPS file. Refresh manually to check for changes.</small>
        <div className="study-actions">
          <button className="btn primary" disabled={!link || busy}>Preview library</button>
          <a target="_blank" rel="noreferrer" href="https://github.com/Serendeep/cadence-extensions/fork">Fork starter library</a>
        </div>
      </form>
    </details>
    <CreateLibrary />
    {busy && <p role="status">Checking library…</p>}
    {error && <p role="alert">{error}</p>}
    {preview && <Dialog title={preview.data.name} onClose={() => show(undefined)}>
      <div className="pack-preview">
        <p>{preview.data.author} · {preview.url}</p>
        {preview.data.entries.map(({ pack, release }) => <p key={pack.id}>{pack.title} · v{release} · {permission(pack)}</p>)}
        <p>Save the catalogue offline. Installed extensions stay unchanged.</p>
        <div className="study-actions">
          <button className="btn" onClick={() => show(undefined)}>Cancel</button>
          <button className="btn primary" onClick={() => {
            try { save(preview); setLink('') } catch (e) { fail((e as Error).message) }
            show(undefined)
          }}>{existing ? 'Refresh library' : 'Save library'}</button>
        </div>
      </div>
    </Dialog>}
    {libraries?.map(sub => <SavedLibrary key={sub.url} sub={sub} search={search} busy={busy} refresh={() => void inspect(sub.url)} />)}
  </>
}

function SavedLibrary({ sub, search, busy, refresh }: { sub: LibrarySource; search: string; busy: boolean; refresh: () => void }) {
  const p = useWorkshop()
  const [data, setData] = useState<Library>()
  const [error, fail] = useState('')
  const [review, show] = useState<Extension>()
  useEffect(() => {
    const controller = new AbortController()
    parseLibrary(sub.raw, controller.signal).then(result => {
      if (!controller.signal.aborted) { setData(result); fail('') }
    }, () => { if (!controller.signal.aborted) fail('Could not read the saved library.') })
    return () => controller.abort()
  }, [sub])
  const installed = [...p.packs, ...p.extras]
  const current = installed.find(item => item.id === review?.id)
  const apply = () => {
    if (!review) return
    try {
      if (!current) install(review)
      else {
        const state = getWorkshop()
        if (state !== p || p.community.includes(review.id)) throw Error('Check the installed copy again.')
        if ('lessons' in review && 'lessons' in current && review.event === current.event) {
          replaceWorkshop({ ...p, packs: p.packs.map(x => x === current ? review : x) })
        } else if ('kind' in review && 'kind' in current && review.kind === current.kind &&
          (review.kind === 'theme' || (current.kind === 'puzzle' && review.event === current.event))) {
          replaceWorkshop({ ...p, extras: p.extras.map(x => x === current ? review : x) })
        } else throw Error('A different extension uses this ID. Give your fork a unique ID.')
        toast('Replaced ' + current.title)
      }
      fail('')
    } catch (e) { fail((e as Error).message) }
    show(undefined)
  }
  return <section>
    <h3>{data?.name ?? 'Saved library'}</h3>
    <small>{data?.profile ? <a href={data.profile} target="_blank" rel="noreferrer">{data.author}</a> : data?.author} · {sub.url}</small>
    <div className="study-actions">
      <button className="textbtn" disabled={busy} onClick={refresh}>Refresh</button>
      <button className="textbtn" onClick={async () => {
        try {
          await navigator.clipboard.writeText('https://timer.serendeep.app/#/extensions/library?library=' + encodeURIComponent(sub.url))
          toast('Copied library link')
        } catch { fail('Copy the library URL above to share it.') }
      }}>Copy library link</button>
      <button className="textbtn" disabled={busy} onClick={() => {
        try {
          save(sub, true)
          toast('Library removed. Installed packs kept.', { label: 'Undo', run: () => {
            try { save(sub) } catch (e) { toast((e as Error).message) }
          } })
        } catch (e) { fail((e as Error).message) }
      }}>Remove library</button>
    </div>
    {error && <p role="alert">{error}</p>}
    {data?.entries.filter(e => matchesExtension(e.pack, search, [data.author, data.name, e.description].join(' '))).map(({ pack, description, release, screenshot }) => {
      const old = installed.find(x => x.id === pack.id)
      return <div key={pack.id} className="extension-row">
        <span>{pack.title} · v{release}<small>{description}</small><small>{permission(pack)}</small></span>
        {screenshot && <a target="_blank" rel="noreferrer" href={new URL(screenshot, sub.url).href}>Screenshot</a>}
        {old && JSON.stringify(old) === JSON.stringify(pack) ? <small>Installed</small>
          : p.community.includes(pack.id) ? <small>Official copy installed</small>
          : <button className="btn" onClick={() => show(pack)}>{old ? 'Compare' : 'Review'}</button>}
      </div>
    })}
    {review && <Dialog title={review.title} onClose={() => show(undefined)}>
      <p>{sub.url}</p>
      {current && <p>Replace {current.title} · {permission(current)}? Export your existing copy first to keep it.</p>}
      <p>{permission(review)}</p>
      {current && <details><summary>Installed JSON</summary><pre>{JSON.stringify(current, null, 2)}</pre></details>}
      <details><summary>View JSON</summary><pre>{JSON.stringify(review, null, 2)}</pre></details>
      <button className="btn primary" onClick={apply}>{current ? 'Replace installed copy' : 'Install extension'}</button>
    </Dialog>}
  </section>
}

function CreateLibrary() {
  const { packs, extras } = useWorkshop()
  const items = [...packs, ...extras]
  const [error, fail] = useState('')
  return <details className="practice-links">
    <summary>Create a library</summary>
    {items.length === 0 ? <p>Install a pack below or import your own in Add or share, then select which packs to include.</p>
      : <form className="pack-form" onSubmit={async e => {
        e.preventDefault()
        const form = new FormData(e.currentTarget)
        const chosen = form.getAll('extension')
        if (!chosen.length) return fail('Select at least one extension.')
        const library = {
          version: 1, name: String(form.get('name')).trim(), author: String(form.get('author')).trim(),
          entries: items.filter(item => chosen.includes(item.id)).map(pack => ({
            release: form.get('release'), description: permission(pack), pack,
          })),
        }
        try {
          const raw = JSON.stringify(library, null, 2)
          if (new TextEncoder().encode(raw).length > limit) return fail('Select fewer packs to stay within 64 KiB.')
          await parseLibrary(raw)
          downloadJSONFile('library.json', library)
          fail('')
        } catch (e) { fail((e as Error).message) }
      }}>
        <label>Library name<input name="name" type="text" required maxLength={80} /></label>
        <label>Author<input name="author" type="text" required maxLength={60} /></label>
        <label>Pack version<input name="release" type="text" required defaultValue="1.0.0" maxLength={24} pattern="[0-9]+[.][0-9]+[.][0-9]+" /></label>
        {items.map(item => <label key={item.id}><input type="checkbox" name="extension" value={item.id} /> {item.title}</label>)}
        <small>Only selected packs and the details above are included. Publish library.json on your own HTTPS host or in the root of a GitHub repository on main.</small>
        {error && <span role="alert">{error}</span>}
        <button className="btn">Download library</button>
      </form>}
  </details>
}
