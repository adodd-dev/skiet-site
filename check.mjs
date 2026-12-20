// Run "node check.mjs" after editing a page.
// Copies the header and footer from index.html to the other pages, then checks them.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'

const base = '/skiet-site/'
const menus = {
  'product-menu': ['features.html', 'security.html', 'download.html'],
  'project-menu': ['roadmap.html', 'news.html', 'open-source.html'],
}
const pages = readdirSync('.').filter(name => name.endsWith('.html'))
const parts = [/<header class="mast">[\s\S]*?<\/header>/, /<footer>[\s\S]*?<\/footer>/]
const home = readFileSync('index.html', 'utf8')
const problems = []

for (const name of pages.filter(name => name !== 'index.html')) {
  let html = readFileSync(name, 'utf8')
  for (const part of parts) {
    const link = `href="${name.replace('.html', '')}"`
    let shared = home.match(part)[0].replaceAll(link, `${link} aria-current="page"`)
    for (const [id, names] of Object.entries(menus)) {
      if (names.includes(name)) shared = shared.replace(`popovertarget="${id}"`, `$& aria-current="true"`)
    }
    // The 404 page can appear at any address, so its links start from the site root.
    if (name === '404.html') shared = shared.replace(/(href|src)="(?!https?:|#)(?:\.\/)?/g, `$1="${base}`)
    html = html.replace(part, () => shared)
  }
  if (html !== readFileSync(name, 'utf8')) writeFileSync(name, html)
}

const ids = Object.fromEntries(pages.map(name =>
  [name, [...readFileSync(name, 'utf8').matchAll(/\sid="([^"]+)"/g)].map(match => match[1])]))

for (const name of pages) {
  const html = readFileSync(name, 'utf8')
  const report = text => problems.push(`${name}: ${text}`)
  if ((html.match(/<h1[\s>]/g) || []).length !== 1) report('needs exactly one h1')
  if (!/<title>.+<\/title>/.test(html)) report('has no title')
  for (const id of ids[name]) if (ids[name].indexOf(id) !== ids[name].lastIndexOf(id)) report(`repeats the id ${id}`)
  let level = 0
  for (const [, next] of html.match(/<main[\s\S]*<\/main>/)[0].matchAll(/<h([1-6])/g)) {
    if (next > level + 1) report(`jumps from h${level} to h${next}`)
    level = +next
  }
  for (const [, link] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (/^(https?:|mailto:)/.test(link)) continue
    // GitHub Pages opens features.html at /features, so links leave the ending out.
    const [address, hash] = link.replace(base, './').split('#'), path = address.replace('./', '')
    if (/\.html$/.test(path)) report(`links to ${link}, which should leave out .html`)
    const file = !address ? name : !path ? 'index.html' : existsSync(`${path}.html`) ? `${path}.html` : path
    if (!existsSync(file)) report(`links to ${link}, which doesn't exist`)
    else if (hash && file.endsWith('.html') && !ids[file].includes(hash)) report(`links to ${link}, which has no such section`)
    else if (hash && file.endsWith('.svg') && !readFileSync(file, 'utf8').includes(`id="${hash}"`)) report(`uses a missing icon, ${hash}`)
  }
}

if (problems.length) {
  console.error(problems.join('\n'))
  process.exit(1)
}
console.log(`${pages.length} pages are in step and every local link works.`)
