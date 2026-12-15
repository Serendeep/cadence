import { useState } from 'react'
import type { Portable } from '../lib/portable'
import type { ImportedData } from '../lib/importExport'
import { eventById } from '../lib/events'
import { Dialog } from './Dialog'

export interface ImportPreview {
  portable?: Portable
  invalidPreferences?: boolean
  file: string
  data: ImportedData
  duplicates: number
  /** Per imported session: true when it tops up a session already here */
  merges: boolean[]
}

const dateRange = (dates: number[]) => {
  if (!dates.length) return ''
  const fmt = (d: number) => new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
  const [from, to] = [fmt(dates.reduce((a, b) => Math.min(a, b))), fmt(dates.reduce((a, b) => Math.max(a, b)))]
  return from === to ? `from ${from}` : `${from} to ${to}`
}

/** What a file holds, before anything is written. */
export function ImportDialog({ preview, onCancel, onConfirm }: { preview: ImportPreview; onCancel: () => void; onConfirm: (restore: boolean) => void }) {
  const { data, duplicates } = preview
  const counts = data.sessions.map((_, i) => data.solves.filter((s) => s.sessionIndex === i).length)
  const [restore, setRestore] = useState(false)
  const nothing = data.solves.length === 0
  return (
    <Dialog title={nothing ? (preview.portable ? 'Restore preferences?' : 'Nothing new to import') : `Import ${data.solves.length.toLocaleString()} solves?`} onClose={onCancel}>
      <p className="dim">
        {nothing
          ? `No new solves in ${preview.file}.`
          : `${preview.file}, solves ${dateRange(data.solves.map((s) => s.date))}.`}
        {duplicates > 0 && !nothing && ` ${duplicates.toLocaleString()} solves you already have are skipped.`}
        {data.skipped > 0 && ` ${data.skipped.toLocaleString()} unreadable rows are skipped.`}
      </p>
      {!nothing && (
        <ul className="import-list">
          {data.sessions.map((s, i) => (
            <li key={i}>
              <span>
                {s.name}
                {eventById(s.event).short !== s.name && <span className="dim"> · {eventById(s.event).short}</span>}
              </span>
              <span className="dim">{preview.merges[i] ? 'adds to yours' : 'new session'}</span>
              <b className="num">{counts[i].toLocaleString()}</b>
            </li>
          ))}
        </ul>
      )}
      {preview.invalidPreferences && <p role="alert">This backup has unreadable preferences. You can still import the solves.</p>}
      {preview.portable && <label>
        <input type="checkbox" checked={restore} onChange={e => setRestore(e.target.checked)} /> Restore layouts, extension settings, {preview.portable.preferences.packs.length + (preview.portable.preferences.extras?.length ?? 0)} packs and learning progress. This replaces matching items and notes on this device.
      </label>}
      <div className="row">
        <button type="button" className="btn" onClick={onCancel}>{nothing ? 'Close' : 'Cancel'}</button>
        {(!nothing || restore) && <button type="button" className="btn primary" onClick={() => onConfirm(restore)} autoFocus>{nothing ? 'Restore' : 'Import'}</button>}
      </div>
    </Dialog>
  )
}

