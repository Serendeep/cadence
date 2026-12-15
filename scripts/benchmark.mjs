import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { setTimeout as wait } from 'node:timers/promises'

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium' })
const server = await preview({ preview: { host: '127.0.0.1', port: 4173 } })
const url = server.resolvedUrls.local[0]
const median = (a) => [...a].sort((a, b) => a - b)[Math.floor(a.length / 2)]

async function sample(name, settings) {
  const page = await browser.newPage()
  const external = !settings
  if (settings) await page.addInitScript((s) => localStorage.setItem('better-cstimer:settings', JSON.stringify(s)), settings)
  await page.goto(external ? 'https://cstimer.net/' : url, { waitUntil: 'domcontentloaded' })
  const selector = external ? '#lcd' : '.clock'
  await page.waitForSelector(selector)
  await wait(3000)
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Performance.enable')
  const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]))
  await page.keyboard.down('Space')
  await wait(750)
  await page.keyboard.up('Space')
  await wait(950)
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
  console.log(name, { updatesPerSecond: median(rate), taskMsPerSecond: median(work), scriptMsPerSecond: median(script), result })
  await page.close()
}

// Populate a fresh, isolated browser context. Never touch an existing browser profile.
async function largeSession() {
  const page = await browser.newPage()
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
        table.add({ sessionId, date: start + j * 90000, time: 10000 + j % 7171, event: '333',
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
  console.log('100,000 solves', { latestMs, historyMs: Date.now() - start })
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
  console.log('Keydown to clock DOM update', { medianMs: median(latencies), maxMs: Math.max(...latencies), longTasks })
  for (const [name, selector] of [['Solves', 'tbody tr'], ['Insights', '.chart-cursor'], ['Timer', '.clock']]) {
    const elapsed = await page.evaluate(([name, selector]) => new Promise((resolve) => {
      const start = performance.now()
      const listener = new MutationObserver(() => {
        if (!document.querySelector(selector)) return
        listener.disconnect()
        resolve(Math.round(performance.now() - start))
      })
      listener.observe(document.querySelector('#root'), { childList: true, subtree: true })
      document.querySelector(`nav [aria-label="${name}"]`).click()
    }), [name, selector])
    console.log(`${name} content ready in ${elapsed} ms`)
    await wait(400)
  }
  await page.close()
}

try {
  if (process.argv.includes('--large')) await largeSession()
  await sample('Cadence', {})
  await sample('Cadence performance', { performanceMode: true })
  await sample('Cadence hidden', { timerUpdate: 'hidden' })
  if (process.argv.includes('--compare')) await sample('csTimer', null)
} finally {
  await browser.close()
  server.httpServer.close()
}
