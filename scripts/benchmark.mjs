import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { setTimeout as wait } from 'node:timers/promises'

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium' })
const server = await preview({ preview: { host: '127.0.0.1', port: 4173 } })
const url = server.resolvedUrls.local[0]
const median = (a) => [...a].sort((a, b) => a - b)[Math.floor(a.length / 2)]

const failures = []
function check(name, value, max, min = 0) {
  if (!Number.isFinite(value) || value < min || value > max) failures.push(`${name} was ${value}, expected ${min} to ${max}`)
}

async function localPage() {
  const page = await browser.newPage({ serviceWorkers: 'block' })
  await page.route(/^https?:/, route => route.request().url().startsWith(url) ? route.continue() : route.abort())
  return page
}

async function sample(name, settings, loaded = false) {
  const external = !settings
  const page = external ? await browser.newPage() : await localPage()
  if (settings) await page.addInitScript((s) => localStorage.setItem('better-cstimer:settings', JSON.stringify(s)), settings)
  if (loaded) await page.addInitScript(() => {
    const packs = Array.from({ length: 32 }, (_, i) => ({
      version: 1, id: 'pack-' + i, title: 'Pack ' + i, event: '333',
      lessons: Array.from({ length: 16 }, (_, j) => ({ id: 'item-' + j, title: 'Chapter ' + j, steps: ['Trace the next edge.'] })),
    }))
    const enabled = { all: { previous: true, average: true, race: true, round: true, metric: true, cross: true, studio: true, competition: true } }
    localStorage.setItem('cadence:workshop:1', JSON.stringify({ packs, enabled }))
  })
  await page.goto(external ? 'https://cstimer.net/' : url, { waitUntil: 'domcontentloaded' })
  const selector = external ? '#lcd' : '.clock'
  await page.waitForSelector(selector)
  await wait(3000)
  if (!external) await page.waitForSelector('.widget-group .net')
  if (loaded) await page.getByRole('button', { name: 'Plan cross' }).waitFor()
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Performance.enable')
  const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]))
  await page.keyboard.down('Space')
  await wait(750)
  await page.keyboard.up('Space')
  await wait(950)
  if (!external) {
    await page.waitForSelector('.clock.running')
    check('Active scramble previews', await page.locator('.widget-group .net, .widget-group .twisty-host').count(), 0)
  }
  await page.evaluate((selector) => {
    const clock = document.querySelector(selector)
    let previous = clock.textContent
    window.changes = 0
    new MutationObserver(() => {
      if (previous !== clock.textContent) window.changes++
      previous = clock.textContent
    }).observe(clock, { childList: true, subtree: true, characterData: true })
  }, selector)
  const work = [], script = [], rate = []
  for (let i = 0; i < 3; i++) {
    const before = await metrics()
    await wait(2500)
    const after = await metrics()
    const seconds = after.Timestamp - before.Timestamp
    work.push(Math.round(1000 * (after.TaskDuration - before.TaskDuration) / seconds))
    script.push(Math.round(1000 * (after.ScriptDuration - before.ScriptDuration) / seconds))
    const changes = await page.evaluate(() => {
      const count = window.changes
      window.changes = 0
      return count
    })
    rate.push(Math.round(changes / seconds))
  }
  await page.keyboard.press('Space')
  await wait(300)
  const result = await page.locator(selector).textContent()
  if (!(parseFloat(result) > 7)) throw new Error(`${name} did not complete a solve: ${result}`)
  if (!external) {
    const hidden = settings.timerUpdate === 'hidden'
    check(name + ' updates/s', median(rate), hidden ? 0 : settings.performanceMode ? 11 : 120, hidden ? 0 : settings.performanceMode ? 8 : 30)
    check(name + ' task ms/s', median(work), hidden ? 30 : settings.performanceMode ? 100 : 300)
    check(name + ' script ms/s', median(script), hidden ? 10 : 50)
  }
  console.log(name, { updatesPerSecond: median(rate), taskMsPerSecond: median(work), scriptMsPerSecond: median(script), result })
  await page.close()
}

// Populate a fresh, isolated browser context. Never touch an existing browser profile.
async function largeSession() {
  const page = await localPage()
  await page.goto(url)
  await page.waitForSelector('.firstrun')
  await page.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const open = indexedDB.open('better-cstimer')
      open.onsuccess = () => resolve(open.result)
      open.onerror = () => reject(open.error)
    })
    const { sessionId } = JSON.parse(localStorage.getItem('better-cstimer:settings'))
    const start = Date.now() - 1e10
    for (let i = 0; i < 100000; i += 5000) {
      const tx = db.transaction('solves', 'readwrite')
      const table = tx.objectStore('solves')
      for (let j = i; j < i + 5000; j++) {
        table.add({ sessionId, date: start + j * 90000, time: j >= 99997 ? 40000 : 10000 + j % 7171, event: '333',
          scramble: 'F U R', penalty: 'ok', uid: 'sample-' + j, updated: 1 })
      }
      await new Promise((resolve, reject) => {
        tx.oncomplete = resolve
        tx.onabort = () => reject(tx.error)
      })
    }
    db.close()
  })
  const start = Date.now()
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => parseFloat(document.querySelector('.clock')?.textContent) >= 10)
  const latestMs = Date.now() - start
  await page.waitForSelector('.lastsolve')
  const historyMs = Date.now() - start
  console.log('100,000 solves', { latestMs, historyMs })
  check('Latest result ms', latestMs, 1500)
  check('History ms', historyMs, 18000)
  await page.evaluate(() => {
    window.longTasks = []
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) window.longTasks.push(Math.round(e.duration))
    }).observe({ type: 'longtask' })
    window.latencies = []
    window.addEventListener('keydown', (event) => {
      const clock = document.querySelector('.clock')
      const observer = new MutationObserver(() => {
        window.latencies.push(performance.now() - event.timeStamp)
        observer.disconnect()
      })
      observer.observe(clock, { attributeFilter: ['class'] })
    }, true)
  })
  for (let i = 0; i < 5; i++) {
    await page.keyboard.down('Space')
    await page.waitForSelector('.clock.ready')
    await page.keyboard.up('Space')
    await wait(300)
    await page.keyboard.press('Space')
    await wait(300)
  }
  await page.waitForFunction(() => document.querySelector('.side .idx')?.textContent === '100005')
  const { latencies, longTasks } = await page.evaluate(() => ({ latencies: window.latencies, longTasks: window.longTasks }))
  check('Key events', latencies.length, 10, 10)
  check('Median keydown ms', median(latencies), 25)
  check('Worst keydown ms', Math.max(...latencies), 100)
  check('Longest task ms', Math.max(0, ...longTasks), 150)
  console.log('Keydown to clock DOM update', { medianMs: median(latencies), maxMs: Math.max(...latencies), longTasks })
  for (const [name, selector] of [['Solves', 'tbody tr'], ['Insights', '.chart-cursor'], ['Timer', '.clock']]) {
    const elapsed = await page.evaluate(([name, selector]) => new Promise((resolve) => {
      const start = performance.now()
      const listener = new MutationObserver(() => {
        if (!document.querySelector(selector)) return
        listener.disconnect()
        resolve(Math.round(performance.now() - start))
      })
      setTimeout(() => { listener.disconnect(); resolve(Infinity) }, 10000)
      listener.observe(document.querySelector('#root'), { childList: true, subtree: true })
      document.querySelector(`nav [aria-label="${name}"]`).click()
    }), [name, selector])
    check(name + ' ms', elapsed, name === 'Insights' ? 2000 : 800)
    console.log(`${name} content ready in ${elapsed} ms`)
    await wait(400)
    if (name === 'Insights') {
      const start = Date.now()
      await page.getByRole('button', { name: 'All 3x3', exact: true }).click()
      await page.waitForSelector('[aria-pressed=true]:has-text("All 3x3")')
      await page.waitForSelector('.chart-cursor')
      const elapsed = Date.now() - start
      console.log(`All 3x3 ready in ${elapsed} ms`)
      check('All 3x3 ms', elapsed, 2500)
      // The three slow finishes in the fixture should link straight to the pair lesson.
      await page.locator('.practice a[href="#/learn?event=333&lesson=pair"]').click()
      await page.locator('.lesson-title h2', { hasText: 'Follow a pair' }).waitFor()
      await page.locator('.twisty-host twisty-player').waitFor()
    }
  }
  await page.close()
}

try {
  if (process.argv.includes('--large')) await largeSession()
  await sample('Cadence', {})
  await sample('Cadence performance', { performanceMode: true })
  await sample('Cadence hidden', { timerUpdate: 'hidden' })
  if (process.argv.includes('--large')) await sample('Cadence with 32 packs', {}, true)
  if (failures.length) throw Error(failures.join('\n'))
  console.log('Local budgets passed')
  if (process.argv.includes('--compare')) await sample('csTimer', null)
} finally {
  await browser.close()
  server.httpServer.close()
}
