import { createRequire } from 'node:module'
import { expect, test } from 'vitest'

const { updateMode } = createRequire(import.meta.url)('./updateMode.cjs') as { updateMode: (p: string, a?: string) => string }

test('only Windows and AppImage builds install updates themselves', () => {
  expect(updateMode('win32')).toBe('install')
  expect(updateMode('linux', '/home/u/Cadence.AppImage')).toBe('install')
  expect(updateMode('linux')).toBe('notify')
  expect(updateMode('darwin')).toBe('notify')
})

type Status = { kind: string; version?: string }
type Result = { isUpdateAvailable: boolean; updateInfo?: { version: string }; downloadPromise?: Promise<void> }
const { createUpdateChecker } = createRequire(import.meta.url)('./updateMode.cjs') as {
  createUpdateChecker: (updater: object, mode: string, publish: (state: Status) => void) => {
    check: () => Promise<void>; status: () => Status
  }
}

function setup(mode: string, checkForUpdates: () => Promise<Result | null>) {
  const events: string[] = []
  const updater = { on() {}, autoDownload: false, checkForUpdates }
  const checker = createUpdateChecker(updater, mode, state => events.push(state.kind))
  return { ...checker, events, updater }
}

const available = { isUpdateAvailable: true, updateInfo: { version: '0.3.0' } }

test('a late renderer can recover a downloaded update, including after another check', async () => {
  let finish!: () => void
  const downloadPromise = new Promise<void>(resolve => { finish = resolve })
  const checker = setup('install', async () => ({ ...available, downloadPromise }))
  const first = checker.check()
  expect(checker.check()).toBe(first)
  await Promise.resolve()
  expect(checker.status().kind).toBe('downloading')
  expect(checker.updater.autoDownload).toBe(true)
  finish()
  await first
  await checker.check()
  expect(checker.status()).toEqual({ kind: 'ready', version: '0.3.0' })
  expect(checker.events).toEqual(['checking', 'downloading', 'ready'])
})

test('notify-only packages provide a download link without trying to install', async () => {
  const checker = setup('notify', async () => available)
  await checker.check()
  expect(checker.updater.autoDownload).toBe(false)
  await checker.check()
  expect(checker.events).toEqual(['checking', 'available'])
  expect(checker.status()).toEqual({ kind: 'available', version: '0.3.0' })
})

test('failed checks and downloads can be retried and inactive updaters never claim success', async () => {
  let attempt = 0
  const checker = setup('install', async () => {
    if (++attempt === 1) throw Error('offline')
    if (attempt === 2) return { ...available, downloadPromise: Promise.reject(Error('interrupted')) }
    if (attempt === 3) return null
    return { isUpdateAvailable: false }
  })
  for (const kind of ['error', 'error', 'unsupported', 'current']) {
    await checker.check()
    expect(checker.status().kind).toBe(kind)
  }
})
