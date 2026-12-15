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
  const scramble = await page.locator('.scramble-text').getAttribute('aria-label')
  await page.locator('#solution').fill(new Alg(scramble).invert().toString())
  await button(page, 'Check and save').click()
  await page.getByText(/Last attempt/).waitFor()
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
  await puzzles()
  await restore()
  console.log('Puzzle timing and cross-device restore passed')
} finally {
  await browser.close()
  await server.close()
}
