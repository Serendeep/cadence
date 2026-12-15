import { expect, it } from 'vitest'
import { libraryURL, matchesExtension, parseLibrary } from './libraries'
import tide from '../catalogue/examples/tide.json'
import { interactiveExample } from './lessons'

const entry = { release: '1.0.0', description: 'Dark theme', pack: tide }
const library = { version: 1, name: 'My library', author: 'Creator', profile: 'https://example.com/creator', entries: [entry] }

it('accepts repository roots, branch files and self-hosted manifests', () => {
  expect(libraryURL('https://github.com/me/my-packs/')).toBe('https://raw.githubusercontent.com/me/my-packs/main/library.json')
  expect(libraryURL('https://github.com/me/my-packs/blob/test/path/lib.json')).toBe('https://raw.githubusercontent.com/me/my-packs/test/path/lib.json')
  expect(libraryURL('https://example.org/lib.json')).toBe('https://example.org/lib.json')
})

it('validates the whole library before saving and never executes untrusted fields', async () => {
  const valid = await parseLibrary(JSON.stringify({ ...library, entries: [entry, { ...entry, pack: interactiveExample }] }))
  expect(valid.entries).toHaveLength(2)
  expect(matchesExtension(valid.entries[1].pack, 'corner')).toBe(true)
  for (const invalid of [
    { profile: 'javascript:alert(1)' }, { entries: [entry, entry] }, { entries: [] }, { version: 3 },
    { entries: [{ ...entry, release: 'latest' }] }, { entries: [{ ...entry, screenshot: '../secret.png' }] },
    { entries: [{ ...entry, pack: { ...tide, script: 'x' } }] }, { entries: [{ ...entry, description: 'x'.repeat(65536) }] },
  ]) await expect(parseLibrary(JSON.stringify({ ...library, ...invalid }))).rejects.toThrow()
})
