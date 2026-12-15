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

try {
  await compactTimer()
  await puzzles()
  await lessonPack()
  await restore()
  console.log('Compact layout, puzzle timing, lessons and cross-device restore passed')
} finally {
  await browser.close()
  await server.close()
}
