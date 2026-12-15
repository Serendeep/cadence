import { RemoveButton } from './RemoveButton'
import { useState } from 'react'
import type { Lesson } from '../lib/lessons'
import { checkVariant } from '../lib/study'
import type { Review } from '../lib/workshop'

export function LessonNotebook({ event, item, review, change, collections, variant, play }: {
  event: string; item: Lesson; review: Review; change: (r: Review) => void
  collections: string[]; variant: string; play: (moves: string) => void
}) {
  const [name, setName] = useState('')
  const [moves, setMoves] = useState('')
  const [error, setError] = useState('')
  const [checking, setChecking] = useState(false)
  const tags = review.collections ?? []
  const variants = review.variants ?? []
  return <details className="practice-links notebook">
    <summary>My collections{item.alg && ' and algorithms'}</summary>
    <form onSubmit={e => {
      e.preventDefault()
      if (name.trim() && !tags.includes(name.trim())) change({ collections: [...tags, name.trim()] })
      setName('')
    }}>
      <input aria-label="Collection name" placeholder="Collection name" list="collection-names" maxLength={40} value={name} onChange={e => setName(e.target.value)} />
      <datalist id="collection-names">{collections.map(c => <option key={c} value={c} />)}</datalist>
      <button className="btn" disabled={!name.trim()}>Add</button>
    </form>
    {tags.map(tag => <div key={tag} className="work-row">{tag}
      <RemoveButton title={`Remove this lesson from “${tag}”?`} remove={() => change({ collections: tags.filter(t => t !== tag) })} />
    </div>)}
    {item.alg && <>
      <p className="dim">Use plain moves separated by spaces. Match the original final position.</p>
      <form onSubmit={async e => {
        e.preventDefault()
        const alg = moves.trim()
        setChecking(true)
        setError('')
        try {
          await checkVariant(event, item, alg)
          change({ variants: [...variants, alg] })
          play(alg)
          setMoves('')
        } catch (reason) {
          setError(reason instanceof Error ? reason.message : 'Check your moves.')
        } finally { setChecking(false) }
      }}>
        <input aria-label="Alternative algorithm" placeholder="Alternative algorithm" maxLength={1024} disabled={checking} value={moves} onChange={e => setMoves(e.target.value)} />
        <button className="btn" disabled={checking || !moves.trim() || [item.alg, ...variants].includes(moves.trim())}>Check and save</button>
      </form>
      {error && <p role="alert">{error}</p>}
      {variants.length > 0 && ['', ...variants].map(alg => <div key={alg} className="work-row">
        <button className="textbtn" aria-pressed={variant === alg} onClick={() => play(alg)}>{alg || 'Original'}</button>
        {alg && <RemoveButton title="Remove this saved algorithm?" disabled={checking} remove={() => {
          if (variant === alg) play('')
          change({ variants: variants.filter(v => v !== alg) })
        }} />}
      </div>)}
    </>}
  </details>
}
