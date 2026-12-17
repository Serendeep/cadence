import { useEffect } from 'react'
import { themeVariables } from '../lib/themes'
import { useSolving } from '../lib/solving'
import { configure, getWorkshop, useWorkshop } from '../lib/workshop'
import { toast } from '../lib/toast'

let nextCheck = 0

export function useExtensions(event?: string) {
  const { extras, themePack, themes, autoUpdate, community, hiddenPacks } = useWorkshop()
  const solving = useSolving()
  const themeId = themes?.[event ?? ''] ?? themePack
  const active = extras.find(x => x.id === themeId)
  const theme = active?.kind === 'theme' ? active : undefined
  useEffect(() => {
    if (!theme) return
    const style = document.documentElement.style
    const vars = themeVariables(theme)
    for (const [name, value] of Object.entries(vars)) style.setProperty(name, value)
    return () => {
      for (const name of Object.keys(vars)) style.removeProperty(name)
    }
  }, [theme])

  useEffect(() => {
    if (solving || !autoUpdate || !community.length) return
    const controller = new AbortController()
    const { signal } = controller
    let timer: ReturnType<typeof setTimeout>
    async function check() {
      for (const id of community) {
        const current = getWorkshop().packs.find(p => p.id === id)
        if (!current || hiddenPacks?.includes(id) || signal.aborted) continue
        try {
          const { fetchUpdate, updateStatus } = await import('../lib/catalogue')
          signal.throwIfAborted()
          const next = await fetchUpdate(current, signal)
          const state = getWorkshop()
          if (signal.aborted || !state.autoUpdate || !state.community.includes(id) || !state.packs.includes(current)) continue
          const status = updateStatus(current, next)
          if (status === 'update') configure({ packs: state.packs.map(p => p === current ? next : p) })
          if (status === 'review') toast(current.title + ' needs permission. Check updates in Extensions.')
        } catch { /* Offline or invalid. Keep the installed copy. */ }
      }
      if (signal.aborted) return
      nextCheck = Date.now() + 86400000
      timer = setTimeout(check, 86400000)
    }
    timer = setTimeout(check, Math.max(3000, nextCheck - Date.now()))
    return () => { controller.abort(); clearTimeout(timer) }
  }, [autoUpdate, community, hiddenPacks, solving])
  return theme?.base
}
