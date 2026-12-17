import type { Plugin } from 'vite'
import { EVENTS } from '../src/lib/events.ts'
import { solveGuides } from '../src/lib/solveGuides.ts'

import { discoveryPages, escape, extensionPages, guidePath, timerPath } from './discovery.ts'

const site = 'https://timer.serendeep.app'
function pages() {
  const files = new Map<string, string>()
  const paths = ['/']
  function page(path: string, title: string, description: string, body: string) {
    paths.push(path)
    files.set(path + 'index.html', `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)} | Cadence</title>
<meta name="description" content="${escape(description)}">
<link rel="canonical" href="${site + path}">
<link rel="icon" href="/favicon.svg">
<meta property="og:title" content="${escape(title)}">
<meta property="og:description" content="${escape(description)}">
<meta property="og:type" content="article">
<meta property="og:url" content="${site + path}">
<meta property="og:image" content="${site}/icons/icon-512.png">
<style>
body{color-scheme:dark;background:#141416;color:#e9e9ee;font:17px/1.65 system-ui;margin:auto;padding:2rem 6vw 5rem;max-width:42rem}
input,.action{display:block;font:inherit;color:inherit;background:#26262a;border:1px solid #52525a;border-radius:10px;padding:.6rem 1rem;margin-block:.6rem;width:100%;box-sizing:border-box}.action{width:fit-content;color:#97c5ff}code{overflow-wrap:anywhere}nav{display:flex;gap:1.2rem;flex-wrap:wrap;font-size:.95rem}nav a:first-child{margin-right:auto;font-weight:650;color:inherit}
a{color:#97c5ff;text-underline-offset:.2em}a:hover{color:white}h1,h2{line-height:1.2;letter-spacing:-.03em}
h1{font-size:clamp(2rem,6vw,3rem);margin:3rem 0 1rem}h2{font-size:1.3rem;margin-top:2rem}
p{color:#c6c6d0}li{margin-block:.45rem}ul{padding-left:1.2rem}
</style></head>
<body><nav><a href="/">Cadence</a><a href="/timers/">Timers</a><a href="/algorithms/">Algorithms</a><a href="/guides/">Guides</a><a href="/extensions/">Extensions</a></nav>
<main><h1>${escape(title)}</h1><p>${escape(description)}</p>${body}</main></body></html>`)
  }

  discoveryPages(page)
  const packs = extensionPages(page)
  page('/guides/', 'Speedcubing guides', 'Choose a puzzle to read the steps or practise in Cadence. You can start without an account or a smart cube.',
    '<ul>' + EVENTS.map(({ name }) => `<li><a href="${guidePath(name)}">${name}</a></li>`).join('') +
    '</ul><h2>Using Cadence</h2><a href="/guides/cstimer-import/">Import your csTimer sessions</a><br><a href="/guides/cstimer-comparison/">Cadence and csTimer compared</a><br><a href="/guides/glossary/">Glossary and FAQ</a>')
  for (const { id, name } of EVENTS) {
    const steps = solveGuides[id]
    page(guidePath(name), name + ' practice guide',
      `Practise ${name} in ${steps.length} steps, from “${steps[0].title}” to “${steps.at(-1)!.title}”.`,
      `<a href="/#/learn?event=${id}">Open ${name} in Learn</a> · <a href="${timerPath(name)}">${name} timer</a>` +
      steps.map((step, i) => `<h2>${i + 1}. ${escape(step.title)}</h2><p>${escape(step.instructions)}</p>`).join('') +
      '<a href="/guides/">All puzzle guides</a>')
  }
  page('/guides/cstimer-import/', 'How to import csTimer solves into Cadence',
    'Export your sessions from csTimer as a file, then open Your data in Cadence to review and import them.',
    `<ol><li>In csTimer, open Export and choose Export to file.</li>
    <li>In <a href="/#/settings/data">Settings → Your data</a>, choose your file under Import from csTimer.</li>
    <li>Review the sessions and confirm the import. Open <a href="/#/solves">Solves</a> to check your times.</li></ol>
    <h2>What happens if I import twice?</h2><p>Cadence skips solves with the same finish time, solve time and scramble. It matches sessions by name and event.</p>
    <h2>Can I export my history again?</h2><p>Yes. Choose Export in Your data for a csTimer file or a Cadence backup. The Cadence backup also includes layouts, extensions and private lesson notes.</p>`)
  page('/extensions/', 'Speedcubing timer extensions',
    'Cadence includes optional timer tools, offline lesson packs, themes and puzzle scramblers. Choose a puzzle or set defaults for all puzzles.',
    `<h2>What should I practise?</h2><ul>
    <li>For consistency, enable Race a previous solve. After 12 solves, try to beat your median five times.</li>
    <li>For 3x3 inspection, use Cross planner to inspect for 15 seconds and compare your plan with the shortest solution.</li>
    <li>For smart cube recordings, open Move studio and choose Next pause to replay the turn after a gap.</li>
    <li>For competition practice, use Competition simulator to run three or five attempts.</li></ul>
    <a href="/#/extensions">Choose timer tools</a>
    <h2>Browse packs</h2><ul>${packs}</ul><h2>How do I install a pack?</h2><p>Open the <a href="/#/extensions/library">extension library</a>, check what a pack can do and choose Install. Lesson packs appear in Learn. Apply themes and start puzzle practice from the library.</p>
    <h2>Can I create my own library?</h2><p>Yes. In the <a href="/#/extensions/library">library</a>, choose Create a library, select your packs and download library.json. Publish it on an HTTPS host or in the main branch of a GitHub repository. Others can paste the link into Add a library and review the collection. Refresh checks for changes on request.</p>
    <h2>How do I share my own extension?</h2><p><a href="https://github.com/Serendeep/cadence-extensions/fork">Fork the starter library</a> or adapt a <a href="https://github.com/Serendeep/cadence/tree/main/src/catalogue/examples">puzzle or theme</a>. Change the ID and title. Paste the public JSON file link into <a href="/#/extensions/import">Add or share</a> and choose Copy preview link.</p>
    <p>Recipients review the source and permissions before installing a local copy. Custom links cannot run scripts or update automatically.</p>`)
  files.set('/robots.txt', 'User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ' + site + '/sitemap.xml\n')
  files.set('/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map(path => '<url><loc>' + site + path + '</loc></url>').join('\n')}
</urlset>`)
  return files
}

export function publicPages(): Plugin {
  return {
    name: 'cadence-guides',
    transformIndexHtml() {
      const tags = [
        ['google-site-verification', process.env.GOOGLE_SITE_VERIFICATION],
        ['msvalidate.01', process.env.BING_SITE_VERIFICATION],
      ]
      return tags.flatMap(([name, content]) => {
        if (!content) return []
        if (!/^[a-zA-Z0-9_-]+$/.test(content)) throw Error('Expected only the verification token for ' + name)
        return [{ tag: 'meta', attrs: { name: name!, content } }]
      })
    },
    generateBundle() {
      for (const [path, source] of pages()) this.emitFile({ type: 'asset', fileName: path.slice(1), source })
    },
    configureServer(server) {
      const files = pages()
      server.middlewares.use((req, res, next) => {
        const path = req.url?.split('?')[0] ?? ''
        const html = files.get(path.endsWith('/') ? path + 'index.html' : path)
        if (!html) return next()
        res.setHeader('Content-Type', path.endsWith('.xml') ? 'application/xml' : path.endsWith('.txt') ? 'text/plain' : 'text/html; charset=utf-8')
        res.end(html)
      })
    },
  }
}
