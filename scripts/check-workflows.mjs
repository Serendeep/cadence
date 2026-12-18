// Run against a production build in fresh profiles. Keep device data and network out of the checks.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { Alg } from 'cubing/alg'

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium' })
const server = await preview({ preview: { host: '127.0.0.1', port: 4245 } })
const url = server.resolvedUrls.local[0] + '#/'
const ready = '.scramble-text:not([aria-label*="Generating"]):not([aria-label*="Could not"])'
const button = (page, name) => page.getByRole('button', { name, exact: true })
async function profile(width) {
  const page = await browser.newPage({ viewport: { width, height: 800 }, serviceWorkers: 'block' })
  page.setDefaultTimeout(10000)
  await page.route(/^https?:/, route => route.request().url().startsWith(server.resolvedUrls.local[0]) ? route.continue() : route.abort())
  return page
}

async function compactTimer() {
  const page = await profile(390)
  await page.goto(url + 'timer')
  await page.waitForSelector('.firstrun')
  await page.evaluate(async () => {
    const all = { competition: true, previous: true, metric: true, cross: true, studio: true, stream: true }
    localStorage.setItem('cadence:workshop:1', JSON.stringify({ enabled: { all } }))
    const { sessionId } = JSON.parse(localStorage.getItem('better-cstimer:settings'))
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open('better-cstimer')
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    const tx = db.transaction('solves', 'readwrite')
    for (let i = 0; i < 12; i++) {
      tx.objectStore('solves').add({ sessionId, event: '333', date: Date.now() - i * 60000,
        moves: i === 0 ? [{ m: "R'", t: 0 }, { m: "U'", t: 800 }, { m: "F'", t: 900 }] : undefined,
        time: 16000 + i * 100, penalty: 'ok', scramble: 'F U R', uid: 'layout-' + i, updated: 1 })
    }
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve
      tx.onabort = () => reject(tx.error)
    })
    db.close()
  })
  await page.reload()
  await page.waitForSelector(ready)
  await page.waitForSelector('.lastsolve .delta')
  await page.waitForSelector('.timer-tools')
  await page.getByLabel('Race a previous solve').selectOption('median')
  await page.getByText(/Beat 16.55.*0\/5/).waitFor()
  await button(page, 'End race').click()
  await button(page, 'Move studio').click()
  await button(page, 'Next pause').click()
  await page.getByText(/800 ms since previous turn/).waitFor()
  await button(page, 'Next').click()
  await page.getByText(/100 ms since previous turn/).waitFor()
  await button(page, 'Pin for comparison').click()
  await page.locator('.move-studio textarea').last().fill("R' U'")
  await page.getByLabel('Comparison move').press('End')
  await page.getByText('Pinned · 3/3').waitFor()
  await page.getByText('Current · 2/2').waitFor()
  assert.equal(await page.locator('.replay-pair').getByText(/gaps ≥/).count(), 1)
  await button(page, 'Stop comparing').click()
  await button(page, 'Next pause').waitFor({ state: 'detached' })
  await button(page, 'Close').click()
  await button(page, 'Plan cross').click()
  await button(page, 'Inspect for 15 seconds').click()
  await button(page, 'Hide cube').click()
  const solution = new Alg(await page.locator(ready).innerText()).invert().toString()
  await page.getByLabel('Your cross').fill(solution)
  await button(page, 'Check cross').click()
  await page.getByText(/over shortest|Shortest cross/).waitFor()
  await button(page, 'Try again').click()
  await button(page, 'Show solutions').click()
  await button(page, 'Close').click()
  for (const [width, height] of [[390, 844], [667, 375], [568, 320], [1024, 768], [320, 568]]) {
    await page.setViewportSize({ width, height })
    const main = await page.locator('main').boundingBox()
    const result = await page.locator('.lastsolve').boundingBox()
    assert.ok(result.y + result.height <= main.y + main.height, 'Result cut off at ' + width)
  }

  await page.locator('.widget-group').dispatchEvent('pointerdown', { pointerType: 'touch' })
  await page.waitForSelector('.clock.idle')
  const clock = page.locator('.clock')
  await clock.dispatchEvent('pointerdown', { pointerType: 'touch' })
  await page.waitForSelector('.clock.ready')
  await clock.dispatchEvent('pointercancel', { pointerType: 'touch' })
  await page.waitForSelector('.clock.idle')
  await page.locator('main').evaluate(el => { el.scrollTop = el.scrollHeight })
  await page.keyboard.down('Space')
  await page.waitForSelector('.clock.ready')
  assert.ok((await clock.boundingBox()).y >= 0, 'Keyboard start left the timer offscreen')
  await page.keyboard.up('Space')
  await page.keyboard.press('Escape')

  await page.goto(url + 'learn?event=333&solve=1')
  await button(page, 'Next step').click()
  await page.getByText('Step 2 of 3').waitFor()
  await page.goto(url + 'timer')
  await page.waitForSelector('.lastsolve')
  await page.goto(url + 'learn')
  await page.getByText('Step 2 of 3').waitFor()
  await page.getByText(/Previous scrambles · Chapter/).waitFor()

  await page.goto(url + 'solves')
  await button(page, 'Session actions').click()
  await page.getByText('Session goal', { exact: true }).click()
  await page.getByLabel('Under this many seconds').fill('16.3')
  await button(page, 'Save goal').click()
  await page.getByText('Goal · under 16.3s · 3 of last 5').waitFor()
  await page.reload()
  await page.getByText('Goal · under 16.3s · 3 of last 5').waitFor()
  await button(page, 'Session actions').click()
  await page.getByText('Collect scrambles', { exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Collection name').fill('Slow & tricky')
  await dialog.getByRole('checkbox').first().check()
  await dialog.getByRole('checkbox').nth(1).check()
  await button(page, 'Open in Learn · 2').click()
  await page.reload()
  await page.getByRole('button', { name: /Browse lessons/ }).click()
  assert.equal(await page.getByLabel('Filter by collection').inputValue(), '@Slow & tricky')
  assert.equal(await page.locator('.syllabus button').count(), 2)

  await page.setViewportSize({ width: 768, height: 1024 })
  await page.goto(url + 'settings/timing')
  await page.waitForSelector('.setting .seg')
  assert.ok(await page.locator('.setting .ctl').evaluateAll(rows =>
    rows.every(row => row.getBoundingClientRect().right <= innerWidth)), 'Timing controls clipped')
  await page.close()
}

async function puzzles() {
  const page = await profile(1280)
  await page.goto(url + 'timer')
  await page.waitForSelector(ready)
  async function choose(name) {
    await button(page, 'Puzzle').click()
    await page.getByRole('menuitemradio', { name, exact: true }).click()
    await page.getByRole('menu').waitFor({ state: 'hidden' })
    await page.waitForSelector(ready)
  }
  await choose('3x3x3 Blindfolded')
  await page.keyboard.down('Space')
  await page.waitForSelector('.clock.ready')
  await page.keyboard.up('Space')
  await page.waitForSelector('.clock.running')
  await page.keyboard.press('Space')
  await page.getByText('Execution', { exact: true }).first().waitFor()
  await page.keyboard.press('Space')
  await page.waitForSelector('.lastsolve')
  await choose('Clock')
  await button(page, 'Flip Clock').click()
  await button(page, 'Previous Clock move').click()
  await choose('3x3x3 Fewest Moves')
  await button(page, 'Start attempt').click()
  await page.waitForSelector('.shell.focused')
  assert.ok(await page.locator('.rail').evaluate(nav => nav.inert))
  assert.equal(await page.locator('.scramble').evaluate(el => getComputedStyle(el).opacity), '1')
  const scramble = await page.locator('.scramble-text').getAttribute('aria-label')
  await page.locator('#solution').fill(new Alg(scramble).invert().toString())
  await button(page, 'Check and save').click()
  await page.getByText(/Last attempt/).waitFor()
  await page.waitForSelector('.shell:not(.focused)')
  await page.goto(url + 'settings/layout')
  await page.getByText(/dedicated solution editor/).waitFor()
  await page.getByLabel('Puzzle', { exact: true }).selectOption('333bf')
  assert.equal(await page.getByLabel('Timer view').count(), 0)
  await page.goto(url + 'learn?event=333fm')
  const counter = page.getByPlaceholder("R U R' …")
  await counter.fill("R2' x Uw")
  await page.getByText(/2 face or wide turns/).waitFor()
  await page.close()
}

async function lessonPack() {
  const page = await profile(390)
  const extensions = url + 'settings/extensions'
  await page.goto(extensions)
  const item = { id: 'keep-me', title: 'Personal lesson', event: '333', version: 1,
    lessons: [{ id: 'one', title: 'Sample chapter', steps: ['Try it'] }] }
  await page.locator('.workshop input[type=file][accept*="json"]').setInputFiles({
    name: 'keep.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(item)),
  })
  await button(page, 'Install pack').click()
  const row = page.locator('.extension-row').filter({ hasText: item.title })
  await row.getByRole('switch').click()
  await page.reload()
  assert.equal(await row.getByRole('switch').getAttribute('aria-checked'), 'false')
  await page.goto(url + 'learn?event=333&pack=keep-me')
  assert.notEqual(await page.locator('.lesson-title h2').textContent(), 'Sample chapter')
  await page.goto(extensions)
  await row.getByRole('switch').click()
  await row.getByRole('link').click()
  await page.getByRole('heading', { name: 'Sample chapter' }).waitFor()
  await page.goto(extensions)
  await button(row, 'Remove').click()
  await button(page, 'Keep').click()
  await button(row, 'Remove').click()
  await button(page.getByRole('dialog'), 'Remove').click()
  await row.waitFor({ state: 'detached' })
  await page.close()
}

async function restore() {
  const page = await profile(360)
  await page.goto(url + 'settings/extensions')
  const theme = page.locator('.extension-row').filter({ hasText: 'Tide' })
  await button(theme, 'Install').click()
  await button(theme, 'Apply').click()
  await page.reload()
  await button(theme, 'Reset').waitFor()
  assert.equal(await page.evaluate(() => document.documentElement.style.getPropertyValue('--acc')), '#55d9ca')
  await page.getByLabel('Puzzle', { exact: true }).selectOption('all')
  await button(theme, 'Apply').waitFor()
  await page.getByLabel('Puzzle', { exact: true }).selectOption('333')
  await button(theme, 'Reset').waitFor()
  await page.goto(url + 'learn?event=333&lesson=pair')
  const guide = page.locator('.solve-guide summary')
  await guide.click()
  await page.locator('.solve-guide li').last().scrollIntoViewIfNeeded()
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await guide.click()
  await button(page, 'Next step').click()
  await page.getByText(/Step 2 of/).waitFor()
  await page.goto(url + 'settings/data')
  const [backup] = await Promise.all([page.waitForEvent('download'), button(page, 'Backup (.json)').click()])
  const other = await profile(1280)
  await other.goto(url + 'settings/data')
  await other.locator('#import-file').setInputFiles(await backup.path())
  const box = other.getByRole('checkbox', { name: /Restore layouts/ })
  assert.equal(await box.isChecked(), false)
  await box.check()
  await button(other, 'Restore').click()
  await other.goto(url + 'learn')
  await other.getByText(/Step 2 of/).waitFor()
  assert.equal(await other.locator('.lesson-title h2').textContent(), 'Follow a pair')
  assert.equal(await other.evaluate(() => document.documentElement.style.getPropertyValue('--acc')), '#55d9ca')
}

async function savedLibrary() {
  const page = await profile(390)
  const source = 'https://github.com/me/my-library'
  let requests = 0
  let release = '1.0.0'
  await page.route('https://raw.githubusercontent.com/me/my-library/main/library.json', route => {
    requests++
    return route.fulfill({ json: {
      version: 1, name: 'Team practice', author: 'My club',
      entries: [{ release, description: 'Our club colours', pack: { kind: 'theme', version: 1, id: 'club', title: 'Club ' + release, base: 'paper', accent: '#006655' } }],
    } })
  })
  await page.goto(url + 'extensions/library?library=' + encodeURIComponent(source))
  await page.getByLabel('Library URL').waitFor()
  assert.equal(requests, 0)
  await button(page, 'Preview library').click()
  await button(page, 'Save library').click()
  await page.getByLabel('Search extensions').fill('my club')
  await button(page, 'Review').click()
  await button(page, 'Install extension').click()
  await page.getByText('Create a library', { exact: true }).click()
  await page.getByLabel('Library name').fill('Our library')
  await page.getByLabel('Author', { exact: true }).fill('Team')
  await page.getByRole('checkbox', { name: 'Club 1.0.0' }).check()
  const file = page.waitForEvent('download')
  await button(page, 'Download library').click()
  const { readFile } = await import('node:fs/promises')
  const exported = JSON.parse(await readFile(await (await file).path(), 'utf8'))
  assert.equal(exported.entries.length, 1)
  assert.equal(exported.entries[0].pack.id, 'club')
  await page.reload()
  await page.getByText('Team practice', { exact: true }).waitFor()
  assert.equal(requests, 1)
  release = '2.0.0'
  await button(page, 'Refresh').click()
  await button(page, 'Refresh library').click()
  await button(page, 'Compare').click()
  await page.getByText(/Replace Club 1.0.0/).waitFor()
  await button(page, 'Replace installed copy').click()
  await button(page, 'Remove library').click()
  await page.reload()
  await page.locator('.extension-row').filter({ hasText: 'Club 2.0.0' }).waitFor()
  assert.equal(requests, 2)
  await page.close()
}

async function practiceSets() {
  const page = await profile(320)
  await page.goto(url + 'learn?event=333')
  await page.getByRole('link', { name: 'F2L pair practice' }).click()
  await button(page, 'Start recognition').click()
  await page.keyboard.press('Space')
  await button(page, 'Inserted').click()
  await button(page, 'Repeat case').click()
  await button(page, 'Start recognition').click()
  await button(page, 'Recognised').click()
  await button(page, 'Missed').click()
  await page.getByText('1 of 2 clean on this case.', { exact: false }).waitFor()
  await page.reload()
  assert.deepEqual(await page.evaluate(() => Object.values(JSON.parse(localStorage['cadence:reviews:333']))
    .flatMap(review => review.pairResults?.map(r => r.clean) ?? [])), [true, false])

  await page.goto(url + 'learn?event=333bf')
  await page.getByRole('link', { name: 'Blindfold memo' }).click()
  await button(page, 'Edges').click()
  const scheme = 'XWVUTSRQPONMLKJIHGFEDCBA'
  const field = page.getByLabel('Letter scheme', { exact: false })
  await field.fill('AAAA')
  assert.ok(await button(page, 'Start memo').isDisabled())
  await field.fill(scheme)
  await button(page, 'Save scheme').click()
  await page.reload()
  await button(page, 'Edges').click()
  assert.equal(await field.inputValue(), scheme)
  assert.ok(await page.locator('main').evaluate(el => el.scrollWidth <= innerWidth))
  await page.getByLabel('Memo length').selectOption('2')
  await button(page, 'Start memo').click()
  const letters = []
  for (const action of ['Next sticker', 'Recall letters']) {
    const target = await page.locator('.memo-face .target').evaluate(el => {
      const face = el.parentElement
      const slot = [1, 5, 7, 3].indexOf([...face.children].indexOf(el))
      return [...face.parentElement.children].indexOf(face) * 4 + slot
    })
    letters.push(scheme[target])
    await button(page, action).click()
  }
  await page.getByLabel('Your letters').fill(letters.join(' ').toLowerCase())
  await button(page, 'Check recall').click()
  await page.getByText('2 of 2 letters correct').waitFor()
  await page.goto(url + 'learn?event=444bf&practice=memo')
  await page.getByText('Read the corners', { exact: false }).waitFor()
  assert.equal(await button(page, 'Edges').count(), 0)
  await page.close()
}

async function missedCases() {
  const page = await profile(390)
  await page.goto(url + 'timer')
  await page.waitForSelector('.firstrun')
  await page.evaluate(() => localStorage.setItem('cadence:reviews:333', JSON.stringify({ PLLT: { recognition: [false] } })))
  await page.goto(url + 'learn?event=333&lesson=PLLT')
  await button(page, 'Recognition quiz').click()
  const wrong = page.locator('.quiz-options button').filter({ hasNotText: 'PLL T' })
  for (let i = 0; i < 5; i++) {
    await wrong.first().click()
    if (i < 4) await button(page, 'Next question').click()
  }
  const missed = await page.evaluate(() => Object.entries(JSON.parse(localStorage.getItem('cadence:reviews:333')))
    .filter(([, review]) => review.recognition?.at(-1) === false).map(([id]) => id.slice(3)).sort())
  assert.ok(missed.includes('T'))
  await button(page, 'Time missed cases · ' + missed.length).click()
  await page.waitForSelector('.drill-banner')
  assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('better-cstimer:settings')).drill.cases.sort()), missed)
  await page.close()
}

async function themeEditor() {
  const page = await profile(320)
  await page.goto(url + 'settings/appearance')
  await button(page, 'Edit theme').click()
  const editor = page.locator('.theme-editor')
  for (const preset of await editor.locator('.theme-presets button').all()) {
    await preset.click()
    assert.ok(await button(editor, 'Save theme').isEnabled(), await preset.innerText())
  }
  await button(editor, 'OLED').click()
  await page.getByLabel('Preview across settings').check()
  const preview = () => page.locator('body').evaluate(el => el.style.getPropertyValue('--bg'))
  assert.equal(await preview(), '#000000')
  await page.waitForFunction(() => getComputedStyle(document.body).backgroundColor === 'rgb(0, 0, 0)')
  await button(editor, 'Cancel').click()
  assert.equal(await preview(), '')
  await button(page, 'Edit theme').click()
  await button(editor, 'Mocha').click()
  await editor.locator('summary').click()
  await page.getByLabel('Timer font').selectOption('Mono')
  await page.getByLabel('Theme name').fill('Evening')
  await page.getByLabel('Apply to').selectOption('333')
  assert.ok(await page.locator('main').evaluate(el => el.scrollWidth <= innerWidth))
  await button(editor, 'Save theme').click()
  await page.reload()
  await button(page, 'Edit theme').click()
  await button(editor, 'Export JSON').waitFor()
  assert.equal(await page.getByLabel('Theme name').inputValue(), 'Evening')
  const download = page.waitForEvent('download')
  await button(editor, 'Export JSON').click()
  const { readFile } = await import('node:fs/promises')
  const pack = JSON.parse(await readFile(await (await download).path(), 'utf8'))
  assert.equal(pack.design.font, 'Mono')
  await page.getByLabel('Theme name').fill('Copy')
  await button(editor, 'Save a copy').click()
  await page.goto(url + 'extensions/library')
  for (const title of ['Evening', 'Copy']) await page.locator('.extension-row').filter({ hasText: title }).first().waitFor()
  await page.close()
}

async function discovery() {
  const page = await profile(390)
  const base = server.resolvedUrls.local[0]
  for (const [slug, short] of [['pyraminx', 'Pyra'], ['2x2x2', '2x2'], ['pyraminx', 'Pyra']]) {
    await page.goto(base + 'timers/' + slug + '/')
    await page.locator('.action').click()
    await page.locator('.cfg b').filter({ hasText: short }).first().waitFor()
    await page.waitForSelector(ready)
    assert.equal(new URL(page.url()).hash, '#/timer')
  }
  await page.goto(base + 'algorithms/')
  assert.equal(await page.locator('li').count(), 78)
  await page.getByRole('searchbox').fill('oll21')
  assert.equal(await page.locator('li:visible').count(), 1)
  await page.locator('li:visible a').click()
  await page.getByRole('heading', { name: 'OLL 21', exact: true }).waitFor()
  await page.goto(base + 'extensions/cross-ladder/')
  await page.locator('.action').click()
  await page.locator('.extension-row').filter({ hasText: 'Cross ladder' }).waitFor()
  assert.equal(await page.locator('.extension-row').count(), 1)
  await page.close()
}

async function publicGuides() {
  const page = await browser.newPage({ javaScriptEnabled: false })
  const base = server.resolvedUrls.local[0]
  const robots = await (await page.request.get(base + 'robots.txt')).text()
  assert.match(robots, /Sitemap: https:\/\/timer.serendeep.app\/sitemap.xml/)
  const xml = await (await page.request.get(base + 'sitemap.xml')).text()
  const urls = Array.from(xml.matchAll(/<loc>(.*?)<\/loc>/g), m => m[1])
  assert.equal(new Set(urls).size, 52)
  for (const canonical of urls) {
    await page.goto(base + new URL(canonical).pathname.slice(1))
    assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'), canonical)
    assert.equal(await page.locator('h1').count(), 1)
  }
  await page.close()
}

async function linkedExtension() {
  const page = await profile(320)
  let downloads = 0
  await page.route('https://raw.githubusercontent.com/me/packs/main/theme.json', route => {
    downloads++
    return route.fulfill({ json: { version: 1, kind: 'theme', id: 'my-theme', title: 'My theme', base: 'paper', accent: '#006655' } })
  })
  await page.goto(url + 'timer')
  await button(page, 'Extensions').click()
  await page.getByText('Timer tools', { exact: true }).waitFor()
  assert.ok(await page.locator('.rail').evaluate(el => el.scrollWidth <= innerWidth))
  const source = 'https://github.com/me/packs/blob/main/theme.json'
  await page.goto(url + 'extensions/import?url=' + encodeURIComponent(source))
  await page.getByLabel('Extension URL').waitFor()
  assert.equal(await page.getByLabel('Extension URL').inputValue(), source)
  assert.equal(downloads, 0)
  await button(page, 'Preview extension').click()
  await button(page, 'Install pack').click()
  assert.equal(downloads, 1)
  await page.getByRole('link', { name: 'Library', exact: true }).click()
  await page.reload()
  await page.locator('.extension-row').filter({ hasText: 'My theme' }).waitFor()
  assert.equal(downloads, 1)
  assert.ok(await page.locator('main').evaluate(el => el.scrollWidth <= innerWidth))
  await page.close()
}

try {
  await practiceSets()
  await missedCases()
  await themeEditor()
  await discovery()
  await savedLibrary()
  await publicGuides()
  await linkedExtension()
  await compactTimer()
  await puzzles()
  await lessonPack()
  await restore()
  console.log('Public guides, linked extensions, compact layout, puzzle timing, lessons and cross-device restore passed')
} finally {
  await browser.close()
  await server.close()
}
