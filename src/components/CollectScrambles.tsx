import { useState } from 'react'
import { formatSolve } from '../lib/time'
import type { Solve } from '../lib/types'
import { useReviews } from '../lib/workshop'
import { Dialog } from './Dialog'

export function CollectScrambles({ solves, event, close }: { solves: Solve[]; event: string; close: () => void }) {
  const { reviews, updateMany } = useReviews(event)
  const [name, rename] = useState('')
  const [page, change] = useState(0)
  const [selected, select] = useState<number[]>([])
  const names = new Set(Object.values(reviews).flatMap(r => r.collections ?? []))
  const end = solves.length - page * 20
  const rows = solves.slice(Math.max(0, end - 20), end).reverse()
  const tag = name.trim()
  return <Dialog title="Collect scrambles" onClose={close}>
    <form className="pack-form" onSubmit={e => {
      e.preventDefault()
      if (!tag || !selected.length) return
      const entries = selected.map(id => 'solve-' + id)
      const changes = Object.fromEntries(entries.map(key => [key, {
        ...reviews[key], collections: [...new Set([...(reviews[key]?.collections ?? []), tag])],
      }]))
      if (updateMany(changes)) location.hash = '/learn?' + new URLSearchParams({ event, collection: tag, lesson: entries[0] })
    }}>
      <label>Collection name<input type="text" list="existing-tags" maxLength={40} value={name} onChange={e => rename(e.target.value)} /></label>
      <datalist id="existing-tags">{[...names].map(n => <option key={n}>{n}</option>)}</datalist>
      <button className="btn primary" disabled={!tag || !selected.length}>Open in Learn · {selected.length}</button>
      {rows.map(row => {
        const id = row.id!
        return <label key={id} style={{ overflowWrap: 'anywhere' }}>
          <input type="checkbox" checked={selected.includes(id)} disabled={!row.scramble || row.event !== event}
            onChange={e => select(e.target.checked ? [...selected, id] : selected.filter(n => n !== id))} />
          {' '}{formatSolve(row)} · {new Date(row.date).toLocaleString()}
          <div className="mono dim">{row.scramble}</div>
        </label>
      })}
      <div className="study-actions">
        <button type="button" className="textbtn" disabled={!page} onClick={() => change(page - 1)}>Newer</button>
        <button type="button" className="textbtn" disabled={end <= 20} onClick={() => change(page + 1)}>Older</button>
      </div>
    </form>
  </Dialog>
}
