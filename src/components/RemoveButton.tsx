import { useState } from 'react'
import { Dialog } from './Dialog'

export function RemoveButton({ title, remove, disabled }: { title: string; remove: () => void; disabled?: boolean }) {
  const [confirm, setConfirm] = useState(false)
  return <>
    <button className="textbtn" disabled={disabled} onClick={() => setConfirm(true)}>Remove</button>
    {confirm && <Dialog title={title} onClose={() => setConfirm(false)}>
      <div className="row">
        <button className="btn" onClick={() => setConfirm(false)}>Keep</button>
        <button className="btn danger" disabled={disabled} onClick={() => { setConfirm(false); remove() }}>Remove</button>
      </div>
    </Dialog>}
  </>
}
