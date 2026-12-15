// Run after npm run build. A real browser is needed for native Space activation.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const server = await preview({ preview: { host: '127.0.0.1', port: 4195 } })
try {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium' })
  try {
    const page = await browser.newPage()
    page.setDefaultTimeout(5000)
    await page.goto(server.resolvedUrls.local[0] + '#/timer')
    const button = name => page.getByRole('button', { name, exact: true })
    const next = button('Next scramble')
    const start = async () => {
      await page.keyboard.down('Space')
      await page.waitForSelector('.clock.ready')
      await page.keyboard.up('Space')
      await page.waitForSelector('.clock.running')
    }

    // Keyboard users can still activate a focused button with Space.
    await button('Previous scramble').focus()
    await page.keyboard.press('Tab')
    assert.ok(await next.evaluate(el => el === document.activeElement))
    await next.evaluate(el => el.addEventListener('click', () => window.clicks = (window.clicks || 0) + 1))
    await page.keyboard.press('Space')
    assert.equal(await page.evaluate(() => window.clicks), 1)
    await next.click()
    await page.keyboard.press('Space')
    assert.equal(await page.evaluate(() => window.clicks), 2, 'Space repeated Next scramble')
    await page.waitForSelector('.scramble-text:not([aria-label*="Generating"])')
    await start()
    await page.keyboard.press('Space')
    await button('+2').click()
    await start()
    await page.keyboard.press('Escape')

    await button('Settings').click()
    await button('Timer').click()
    await page.waitForSelector('.clock.idle')
    await start()
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: /inspection off/i }).click()
    await page.keyboard.press('Space')
    await page.waitForSelector('.clock.inspecting')
    console.log('Timer Space checks passed')
  } finally {
    await browser.close()
  }
} finally {
  await server.close()
}
