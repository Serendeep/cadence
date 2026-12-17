import { Alg } from 'cubing/alg'
import { existsSync, readFileSync } from 'node:fs'
import { EVENTS, eventById } from '../src/lib/events.ts'
import { OLL_CASES, OLL_GROUPS, PLL_CASES } from '../src/lib/algorithmCases.ts'

type Listing = { id: string; title: string } & (
  | { event: string; states?: Record<string, string>; lessons: {title: string; steps: string[]; state?: string; setup?: string; alg?: string}[] }
  | { kind: 'theme'; base: string; accent: string }
  | { kind: 'puzzle'; event: string; scrambles: string[] }
)

export const escape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const slug = (name: string) => name.toLowerCase().replaceAll(' ', '-')
export const guidePath = (name: string) => '/guides/' + slug(name) + '/'
export const timerPath = (name: string) => '/timers/' + slug(name) + '/'

const practice: Record<string, string> = {
  '222': 'Plan the first face before starting. After five attempts, check whether you can consistently finish it without a pause.',
  '333': 'Plan the cross during inspection. Enable Cross planner in Extensions to compare your opening with a shortest solution.',
  '444': 'Try a centre-first solve and a Yau solve. Note when you build the first three cross edges and how that affects pairing.',
  '555': 'Build centre bars without breaking completed ones. Record how often you need to search for the last piece of a bar.',
  '666': 'Separate inner and outer wing pairing in your plan. Review the last four edges before making a slice.',
  '777': 'Choose a consistent order for the middle bars of each centre. Track how often you rotate to look for matching pieces.',
  '333oh': 'Try five slow solves with the same hand. Flag each regrip that interrupts a pair insertion and practise that transition.',
  '333fm': 'Enter your solution and check it against the scramble. Compare move counts after cancelling adjacent turns.',
  '333bf': 'Compare successful attempts with DNFs before chasing a faster time. Record the memo split to separate memorisation from execution.',
  '444bf': 'Keep separate memo groups for wings and centres. Note which group you lost after each unsuccessful attempt.',
  '555bf': 'Separate middle edges from wings in your memo. Track accuracy over several attempts before shortening recall time.',
  pyram: 'Plan the first layer and note which tips need turns. Check for an overlooked back tip before stopping.',
  skewb: 'Identify the first corner and predict where the next matching corner will land after one turn.',
  minx: 'Build the star with its side colours matched. Track the next pair while inserting the current one.',
  sq1: 'Find the gaps that allow a legal slice. Compare the number of slices you need to return to cube shape.',
  clock: 'Check the pins and dial positions before starting. Use the dial view to compare your puzzle with the scramble.',
}

type Page = (path: string, title: string, description: string, body: string) => void

export function discoveryPages(page: Page) {
  page('/timers/', 'Speedcubing timers by event', 'Choose an event to open its timer and scrambles. Cadence keeps your results in separate sessions.',
    '<ul>' + EVENTS.map(e => `<li><a href="${timerPath(e.name)}">${e.name}</a></li>`).join('') + '</ul>')
  for (const { id, name } of EVENTS) {
    const fmc = id === '333fm'
    page(timerPath(name), name + (fmc ? ' solution editor' : ' timer'), practice[id],
      `<a class="action" href="/#/timer?event=${id}">Open ${name} ${fmc ? 'editor' : 'timer'}</a>
      <h2>Getting started</h2><p>${fmc ? 'Copy the scramble onto your cube, then type the solution in move notation. The result is scored in moves.' : 'Apply the scramble. With keyboard input, hold Space until ready and release to start. Press a key to stop.'} Opening this event reuses an available session or creates one. You can practise without an account.</p>
      <h2>Review your attempts</h2><p>After recording results, open <a href="/#/solves">Solves</a> to review the session or <a href="/#/insights">Insights</a> to compare results.</p>
      <a href="${guidePath(name)}">Read the ${name} practice guide</a>`)
  }

  const cases = (kind: string, list: Record<string, string>) => Object.entries(list).map(([id, alg]) => {
    const group = kind === 'OLL' ? Object.entries(OLL_GROUPS).find(([, numbers]) => numbers.includes(Number(id.slice(4))))?.[0] : ''
    return `<li><a href="/#/learn?event=333&amp;lesson=${encodeURIComponent(kind + id)}">${kind === 'PLL' ? 'PLL ' : ''}${id}</a> ${group ?? ''}<br><code>${escape(alg)}</code></li>`
  }).join('')
  page('/algorithms/', '3×3 OLL and PLL algorithms', 'Find one algorithm for each of the 57 OLL and 21 PLL cases. Select a case to open its setup and animated solution in Learn.',
    `<h2>Reading the moves</h2><p>Keep the last layer on top. R, L, U, D, F and B mean right, left, up, down, front and back. Look directly at the named face. R turns it clockwise a quarter turn, R' counterclockwise and R2 a half turn.</p>
    <label hidden>Find a case, shape or move sequence<input type="search" placeholder="OLL 21, Fish, PLL T"></label><p role="status"></p>
    <h2>OLL · Orient the last layer</h2><p>Turn the upper stickers to face up. The side colours can still be out of order.</p><ul>${cases('OLL', OLL_CASES)}</ul>
    <h2>PLL · Permute the last layer</h2><p>Move the oriented pieces to their final positions. Finish with a top turn if needed.</p><ul>${cases('PLL', PLL_CASES)}</ul>
    <script>
    const field = document.querySelector('input'), rows = [...document.querySelectorAll('li')]
    field.parentElement.hidden = false
    const normal = s => s.toLowerCase().replaceAll('’', "'").replace(/\\s/g,'')
    field.oninput = () => {
      for (const row of rows) row.hidden = !normal(row.textContent).includes(normal(field.value))
      document.querySelector('[role=status]').textContent = rows.filter(row => !row.hidden).length + ' of 78 cases'
    }
    </script>`)

  page('/guides/glossary/', 'Speedcubing glossary and timer FAQ', 'Understand the terms you see when timing solves, reading algorithms and reviewing results.',
    `<h2>What do ao5 and ao12 mean?</h2><p>The average of five or twelve attempts drops the best and worst result and averages the rest. An ao5 of 10, 11, 12, 13 and 18 seconds is 12 seconds.</p>
    <h2>What are DNF and +2?</h2><p>DNF means did not finish. A +2 adds two seconds. A single DNF counts as the worst result in an ao5. Two DNFs make the average a DNF.</p>
    <h2>What is CFOP?</h2><p>Cross, first two layers (F2L), orientation of the last layer (OLL) and permutation of the last layer (PLL). See the <a href="/algorithms/">move notation and case list</a>.</p>
    <h2>Do I need a smart cube?</h2><p>No. A keyboard or touch screen can time solves. Automatic move-by-move pause analysis needs a recording with timestamps.</p>
    <h2>Where are my times saved?</h2><p>Cadence saves results locally. Export a full backup from Settings before clearing browser storage. Account sync is optional.</p>`)
  page('/guides/cstimer-comparison/', 'Cadence and csTimer compared', 'Both timers support puzzle scrambles, session statistics and targeted practice. The choice depends on what you want to practise and how you review solves.',
    `<h2>Practising a specific case</h2><p><a href="https://cstimer.net/">csTimer’s feature guide</a> describes filtered scrambles for F2L, OLL, PLL and ZBLL, plus solvers for cross and XCross. In Cadence, choose an <a href="/algorithms/">OLL or PLL case</a> to play its moves or enter a cross plan and check it against the shortest solution.</p>
    <h2>Reviewing a session</h2><p>csTimer supports split timing and splitting or merging sessions. In Cadence, Insights compares results over time. Move studio lets you step through a recorded solve and inspect gaps between turns.</p>
    <h2>Trying both</h2><p>Keep your original file. <a href="/guides/cstimer-import/">Import a csTimer export</a> and check the sessions in Solves. You can export solve history back to csTimer. Cadence layouts and lessons require a full Cadence backup.</p>`)
}

export function extensionPages(page: Page) {
  const root = new URL('../src/catalogue/', import.meta.url)
  const read = (file: string) => JSON.parse(readFileSync(new URL(file, root), 'utf8'))
  const collection: { entries: {file: string; description: string; release: string}[] } = read('collection.json')
  return collection.entries.map(({ file, description, release }) => {
    const pack: Listing = read(existsSync(new URL(file, root)) ? file : 'examples/' + file.split('/').pop())
    const path = '/extensions/' + pack.id + '/'
    const title = escape(pack.title)
    const details = 'lessons' in pack ? pack.lessons.map(lesson => {
      const setup = lesson.state ? pack.states?.[lesson.state] : lesson.setup ?? (lesson.alg && new Alg(lesson.alg).invert().toString())
      return `<h2>${escape(lesson.title)}</h2>` +
        (setup ? `<p>Setup <code>${escape(setup)}</code></p>` : '') +
        (lesson.alg ? `<p>Algorithm <code>${escape(lesson.alg)}</code></p>` : '') +
        '<ol>' + lesson.steps.map(s => '<li>' + escape(s) + '</li>').join('') + '</ol>'
    }).join('')
      : pack.kind === 'theme' ? `<p>Apply this theme for one puzzle or all puzzles. Base colour scheme: ${pack.base}. Accent: ${pack.accent}.</p>`
        : '<ol>' + pack.scrambles.map(s => '<li><code>' + escape(s) + '</code></li>').join('') + '</ol>'
    page(path, pack.title + ' · ' + ('event' in pack ? eventById(pack.event).name : 'Theme'), description,
      `<a class="action" href="/#/extensions/library?search=${pack.id}">Find ${title} in Extensions</a>
      <p>Version ${release}. Choose Install to save this pack locally for offline use.</p>${details}<a href="/extensions/">All extensions</a>`)
    return `<li><a href="${path}">${title}</a></li>`
  }).join('')
}
