import { glide, ways, arriving } from './glide.js'
import { burst, rehearse, wave, WAVE } from './blocks.js'

const root = document.documentElement
const night = matchMedia('(prefers-color-scheme: dark)')
const store = (key, value) => {
  try { value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value) } catch {}
}

// Light and dark mode
const isDark = () => root.dataset.theme ? root.dataset.theme === 'dark' : night.matches
const modes = document.querySelectorAll('.modes button')
const label = () => {
  for (const mode of modes) mode.setAttribute('aria-pressed', mode.dataset.mode === (root.dataset.theme || 'system'))
  document.querySelector('.theme').setAttribute('aria-label', `Switch to ${isDark() ? 'light' : 'dark'} mode`)
}

const clamp = (low, x, high) => Math.min(high, Math.max(low, x))
const appear = [{ opacity: 0, translate: '0 12px' }, { opacity: 1, translate: '0 0' }]
const rise = (element, delay = 0, duration = 360) => element.animate(appear, { duration, delay, easing: 'cubic-bezier(.23, 1, .32, 1)', fill: 'backwards' })

// Pictures come in two lights. The ones for the current mode load early, the others when the mode button is pointed at.
const ART = ['bridge', 'first', 'logo', 'pair', 'receive', 'resume', 'sealed', 'windows']
const fetched = new Set()
const warm = dark => {
  for (const name of [...ART.map(art => dark ? `${art}-night` : art), ...document.querySelector('.hero') ? [dark ? 'dusk' : 'dawn'] : []]) {
    if (!fetched.has(name)) new Image().src = new URL(`assets/${name}.webp`, import.meta.url)
    fetched.add(name)
  }
}
const decoded = () => Promise.race([
  Promise.all([...document.querySelectorAll(isDark() ? 'img.night' : 'img.day')].filter(image => {
    const box = image.getBoundingClientRect()
    return box.width && box.bottom > 0 && box.top < innerHeight
  }).map(image => { image.loading = 'eager'; return image.decode().catch(() => {}) })),
  new Promise(done => setTimeout(done, 250)),
])
let change
const choose = (mode, from) => {
  const apply = () => {
    if (mode === 'system') delete root.dataset.theme
    else root.dataset.theme = mode
    store('skiet-theme', mode === 'system' ? null : mode)
    label()
    dispatchEvent(new Event('themechange'))
  }
  const before = isDark(), after = mode === 'system' ? night.matches : mode === 'dark'
  if (before === after || !document.startViewTransition) return apply()
  const box = from.getBoundingClientRect()
  const { canvas, play, outlines } = wave(box.left + box.width / 2, box.top + box.height / 2, after)
  document.querySelector('.wave')?.remove()
  root.classList.add('swapping')
  const mine = change = document.startViewTransition(() => {
    apply()
    document.body.append(canvas)
    return decoded()
  })
  mine.ready.then(() => {
    root.animate({ clipPath: outlines }, { duration: WAVE, fill: 'both', pseudoElement: '::view-transition-new(root)' })
    play()
  }).catch(() => {})
  mine.finished.finally(() => {
    canvas.remove()
    if (mine !== change) return
    change = null
    root.classList.remove('swapping')
  })
}
// The browser shows pictures of the page during the change, so a click would miss. Finish early and pass it on.
root.addEventListener('click', event => {
  if (!change || event.target !== root) return
  change.finished.then(() => document.elementFromPoint(event.clientX, event.clientY)?.closest('a, button')?.click())
  change.skipTransition()
})
for (const mode of modes) mode.addEventListener('click', () => choose(mode.dataset.mode, mode))
const switcher = document.querySelector('.theme')
for (const name of ['pointerenter', 'focus']) switcher.addEventListener(name, () => warm(!isDark()))
switcher.addEventListener('click', event => {
  const next = isDark() ? 'light' : 'dark'
  choose(next === (night.matches ? 'dark' : 'light') ? 'system' : next, event.currentTarget)
})
night.addEventListener('change', label)
label()

// Buttons lean towards the pointer, and a light follows it across them.
for (const button of document.querySelectorAll('.button, .round')) {
  let box
  button.addEventListener('pointerenter', () => { box = button.getBoundingClientRect() })
  button.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch' || !box) return
    const x = event.clientX - box.left, y = event.clientY - box.top
    button.style.setProperty('--x', `${x}px`)
    button.style.setProperty('--y', `${y}px`)
    button.style.translate = `${clamp(-6, (x - box.width / 2) * .14, 6)}px ${clamp(-4, (y - box.height / 2) * .2, 4)}px`
  })
  button.addEventListener('pointerleave', () => { button.style.translate = '' })
}

// Blocks fly only for the main button and when something in a preview succeeds.
const cheer = button => { const box = button.getBoundingClientRect(); burst(box.left + box.width / 2, box.top + box.height / 2) }
document.querySelector('.hero .button:not(.line)')?.addEventListener('click', event => cheer(event.currentTarget))

// Holding a finger on something doesn't open menus, and nothing can be dragged off the page.
let touched = false
addEventListener('pointerdown', event => { touched = event.pointerType === 'touch' }, { capture: true, passive: true })
addEventListener('contextmenu', event => (touched || event.target.closest?.('button, img, canvas')) && event.preventDefault())
addEventListener('dragstart', event => event.preventDefault())

// Once this page is ready, fetch what the visitor is likely to open next.
addEventListener('load', () => setTimeout(() => {
  rehearse()
  if (navigator.connection?.saveData) return
  warm(isDark())
  for (const image of document.querySelectorAll(isDark() ? 'img.night' : 'img.day')) image.loading = 'eager'
  const here = location.pathname.replace(/index\.html$/, '')
  const next = new Set([...document.querySelectorAll('.bar a')].filter(link => link.origin === location.origin).map(link => link.pathname).filter(path => path.replace(/index\.html$/, '') !== here))
  for (const href of next) document.head.append(Object.assign(document.createElement('link'), { rel: 'prefetch', href }))
}, 1800))

// Close an open menu after following a link within the page
for (const menu of document.querySelectorAll('.mega')) {
  menu.addEventListener('click', event => event.target.closest('a') && menu.hidePopover())
}

// The notice stays closed once dismissed
const notice = document.querySelector('#notice')
if (notice) {
  let seen
  try { seen = localStorage.getItem('skiet-notice') } catch {}
  notice.hidden = seen === 'alpha'
  notice.querySelector('button').addEventListener('click', () => {
    notice.hidden = true
    store('skiet-notice', 'alpha')
    document.querySelector('.logo').focus()
  })
}

// Sliding panels. Touch and trackpads scroll them as usual.
// On the roadmap in a large window, the page's own scroll moves them instead.
const track = document.querySelector('.track')
if (track) {
  const slides = [...track.children]
  const picks = [...document.querySelectorAll('.show-head .tabs button, .picks a')]
  const moves = [...document.querySelectorAll('[data-move]')]
  const run = document.querySelector('.plan-run')
  const pinned = () => run && getComputedStyle(track).overflowX === 'clip'
  let at = 0
  const show = (index, instant) => {
    const box = run?.getBoundingClientRect(), along = pinned()
    const place = along ? scrollY + box.top + index / (slides.length - 1) * (box.height - innerHeight) : slides[index].offsetLeft - slides[0].offsetLeft
    if (instant) (along ? root : track).scrollTo({ [along ? 'top' : 'left']: place, behavior: 'instant' })
    else return along ? glide(place) : glide(place, track, 'left')
  }
  const mark = index => {
    at = index
    picks.forEach((pick, i) => i === at ? pick.setAttribute('aria-current', 'true') : pick.removeAttribute('aria-current'))
    for (const move of moves) move.disabled = !slides[at + +move.dataset.move]
    const bar = picks[at].parentElement
    bar.scrollTo({ left: picks[at].offsetLeft - bar.clientWidth / 2 + picks[at].offsetWidth / 2, behavior: 'smooth' })
  }
  picks.forEach((pick, i) => pick.addEventListener('click', event => {
    event.preventDefault()
    if (pick.hash) history.replaceState(null, '', pick.hash)
    show(i)
  }))
  for (const move of moves) move.addEventListener('click', () => show(at + +move.dataset.move))
  for (const link of track.querySelectorAll('[data-to]')) link.addEventListener('click', () => show(+link.dataset.to))
  // Tabbing to a link in a panel that is off screen brings the panel in.
  track.addEventListener('focusin', event => {
    const index = slides.findIndex(slide => slide.contains(event.target))
    if (pinned() && index >= 0 && index !== at && event.target.matches(':focus-visible')) show(index, true)
  })
  const watch = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) mark(slides.indexOf(entry.target))
  }, { root: track, threshold: .6 })
  slides.forEach(slide => watch.observe(slide))
  const arrive = () => scrollY + run.getBoundingClientRect().top - parseFloat(getComputedStyle(root).scrollPaddingTop)
  slides.forEach((slide, i) => slide.id && ways.set(`#${slide.id}`, async () => (pinned() || await glide(arrive())) && show(i)))
  const linked = arriving ? -1 : slides.findIndex(slide => slide.id && `#${slide.id}` === location.hash)
  if (linked >= 0) addEventListener('load', () => requestAnimationFrame(() => {
    if (!pinned()) scrollTo({ top: arrive(), behavior: 'instant' })
    show(linked, true)
  }))
}

// The app previews. Nothing is sent, and every one can be played again.
const preview = (name, setup) => {
  const app = document.querySelector(`[data-app="${name}"]`)
  if (app) setup(app, app.querySelector('.win-title'), app.querySelector('small'), [...app.querySelectorAll('.act button')])
}

const say = (element, text) => {
  if (element.textContent === text) return
  element.textContent = text
  rise(element)
}

preview('transfer', (app, title, detail, [pause, cancel]) => {
  const file = 'Alpine.mov'
  let saved = 19.2, state = 'sending', near = false
  const lines = {
    sending: `Sending ${file} to Desk-PC`, paused: `Paused ${file}`,
    cancelled: `Cancelled ${file}`, sent: `Sent ${file} to Desk-PC`,
  }
  const show = next => {
    if (next !== state) say(title, lines[state = next])
    app.dataset.state = state
    const over = state === 'sent' || state === 'cancelled'
    pause.textContent = over ? 'Start again' : state === 'paused' ? 'Resume' : 'Pause'
    cancel.disabled = over
    detail.textContent = state === 'cancelled' ? 'No unfinished file was left on Desk-PC.'
      : state === 'sent' ? '30 GB, every piece checked' : `${saved.toFixed(1)} GB of 30 GB saved`
    app.style.setProperty('--saved', state === 'cancelled' ? 0 : saved / 30)
  }
  pause.addEventListener('click', () => {
    if (state === 'sent' || state === 'cancelled') saved = 0
    show(state === 'sending' ? 'paused' : 'sending')
  })
  cancel.addEventListener('click', () => { show('cancelled'); pause.focus() })
  show('sending')
  new IntersectionObserver(([entry]) => { near = entry.isIntersecting }, { threshold: .6 }).observe(app)
  setInterval(() => {
    if (!near || document.hidden || state !== 'sending') return
    saved = Math.min(30, saved + .3)
    show(saved === 30 ? 'sent' : 'sending')
  }, 400)
})

preview('pair', (app, title, detail, [yes, no]) => {
  const code = app.querySelector('.code'), words = app.querySelector('.words')
  const steps = {
    code: ['Type this code on Desk-PC', 'It links the two computers for the first time.', 'Code entered', 'Cancel'],
    words: ['Do these words match on both computers?', 'Pairing with Desk-PC', 'They match', "They're different"],
    paired: ['Paired with Desk-PC', 'They will find each other on this network from now on.', 'Start again'],
    stopped: ['Pairing stopped', "Different words can mean another device is posing as Desk-PC. Nothing was shared.", 'Start again'],
    cancelled: ['Pairing cancelled', 'Desk-PC was not added.', 'Start again'],
  }
  let step = 'words'
  const go = next => {
    step = next
    const [heading, text, main, other] = steps[step]
    say(title, heading)
    say(detail, text)
    yes.textContent = main
    no.hidden = !other
    no.textContent = other || ''
    code.hidden = step !== 'code'
    words.hidden = step !== 'words'
  }
  words.querySelectorAll('span').forEach((word, i) => word.style.setProperty('--i', i))
  yes.addEventListener('click', () => {
    go({ code: 'words', words: 'paired' }[step] || 'code')
    if (step === 'paired') cheer(yes)
  })
  no.addEventListener('click', () => { go(step === 'code' ? 'cancelled' : 'stopped'); yes.focus() })
})

preview('request', (app, title, detail, [accept, decline]) => {
  const all = app.elements.all
  const files = [...app.querySelectorAll('input[value]')].filter(input => input !== all)
  let over = false
  const count = () => {
    const picked = files.filter(input => input.checked)
    const size = picked.reduce((sum, input) => sum + +input.value, 0)
    all.checked = picked.length === files.length
    all.indeterminate = picked.length > 0 && !all.checked
    accept.disabled = !picked.length
    detail.textContent = picked.length ? `${picked.length} of ${files.length} selected, ${size.toFixed(1)} GB` : 'Choose at least one file.'
    return picked.length
  }
  const end = text => {
    over = true
    say(title, text)
    for (const input of app.querySelectorAll('input')) input.disabled = true
    accept.disabled = false
    accept.textContent = 'Start again'
    decline.hidden = true
  }
  app.addEventListener('change', event => {
    if (event.target === all) for (const input of files) input.checked = all.checked
    count()
  })
  app.addEventListener('submit', event => {
    event.preventDefault()
    if (!over) {
      const picked = count()
      cheer(accept)
      return end(`Receiving ${picked} ${picked === 1 ? 'file' : 'files'} from Studio`)
    }
    over = false
    for (const input of app.querySelectorAll('input')) { input.disabled = false; input.checked = true }
    say(title, 'Studio wants to send 3 files')
    accept.textContent = 'Accept selected'
    decline.hidden = false
    count()
  })
  decline.addEventListener('click', () => {
    end('Declined. Nothing was saved.')
    detail.textContent = 'Studio was told you said no.'
    accept.focus()
  })
})

// Art and app windows lean towards the pointer, and a light follows it across every card
if (matchMedia('(hover: hover)').matches) {
  for (const item of document.querySelectorAll('[data-lean], .box, .needs li')) {
    const lean = (x, y) => { item.style.setProperty('--x', x); item.style.setProperty('--y', y) }
    item.addEventListener('pointermove', event => {
      const box = item.getBoundingClientRect(), x = event.clientX - box.left, y = event.clientY - box.top
      lean((x / box.width * 2 - 1).toFixed(3), (y / box.height * 2 - 1).toFixed(3))
      item.style.setProperty('--px', `${x.toFixed(0)}px`)
      item.style.setProperty('--py', `${y.toFixed(0)}px`)
    }, { passive: true })
    item.addEventListener('pointerleave', () => lean(0, 0))
  }
}

// Words in the large statement brighten in reading order, and words in headings rise one by one
for (const line of document.querySelectorAll('.statement, .section > h2, .section > .split h2, .show-head h2, #road-title')) {
  line.replaceChildren(...line.textContent.split(/(\s+)/).map((word, i) => {
    if (i % 2) return word
    const span = document.createElement('span')
    span.textContent = word
    span.style.setProperty('--i', i / 2)
    return span
  }))
}

// Section index beside long pages
const index = [...document.querySelectorAll('.index a')], stage = document.querySelector('.stage')
if (index.length) {
  const seen = new Set()
  const spy = new IntersectionObserver(entries => {
    for (const entry of entries) seen[entry.isIntersecting ? 'add' : 'delete'](`#${entry.target.id}`)
    const current = index.findLast(link => seen.has(link.hash))
    for (const link of index) {
      if (link === current) link.setAttribute('aria-current', 'true')
      else link.removeAttribute('aria-current')
    }
    // The art next to a tour takes on the colour of the part that is being read.
    if (stage && current) {
      const tint = document.querySelector(current.hash).classList[1]
      stage.classList.remove('violet', 'cyan', 'orange')
      stage.classList.add(tint)
      const list = current.closest('ul')
      list.scrollTo({ left: current.offsetLeft - list.clientWidth / 2 + current.offsetWidth / 2, behavior: 'smooth' })
    }
  }, { rootMargin: `0px 0px -${stage ? innerWidth > 760 ? 50 : 32 : 60}%` })
  for (const link of index) spy.observe(document.querySelector(link.hash))
}

// Filter on the features page
const filter = document.querySelector('.filter .tabs')
if (filter) {
  filter.addEventListener('click', event => {
    const pick = event.target.closest('button')
    if (!pick) return
    for (const button of filter.children) button.setAttribute('aria-pressed', button === pick)
    let order = 0
    for (const entry of document.querySelectorAll('.needs [data-need]')) {
      entry.hidden = pick.value !== 'all' && entry.dataset.need !== pick.value
      if (!entry.hidden) rise(entry, Math.min(order++, 12) * 35, 420)
    }
    for (const group of document.querySelectorAll('.group')) {
      group.hidden = !group.querySelector('.needs [data-need]:not([hidden])')
    }
  })
}

// Matching and mismatching pairing words on the security page
const compare = document.querySelector('#compare')
if (compare) {
  const other = compare.querySelectorAll('.box')[1]
  compare.querySelector('.tabs').addEventListener('click', event => {
    const pick = event.target.closest('button')
    if (!pick) return
    for (const button of pick.parentElement.children) button.setAttribute('aria-pressed', button === pick)
    const caught = pick.value === 'caught'
    const list = caught ? ['velvet', 'anchor', 'maple'] : ['lantern', 'river', 'copper']
    // Each word turns over to show the new one.
    other.querySelectorAll('.words span').forEach((word, i) => {
      const half = { duration: 150, delay: i * 70, fill: 'both', easing: 'ease-in' }
      word.getAnimations().forEach(turn => turn.cancel())
      word.animate([{ transform: 'none' }, { transform: 'rotateX(90deg)' }], half).finished.then(turn => {
        word.textContent = list[i]
        turn.cancel()
        word.animate([{ transform: 'rotateX(-90deg)' }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.23, 1, .32, 1)' })
      }).catch(() => {})
    })
    other.classList.toggle('wrong', caught)
    compare.classList.toggle('caught', caught)
    say(compare.querySelector('.verdict'), caught
      ? "The words differ. Cancel, because someone may be posing as Desk-PC."
      : "The words match. You're connected to the right computer.")
  })
}

// What other people on the network can see, on the security page. It turns over by itself the first time.
const seal = document.querySelector('#seal')
if (seal) {
  const picks = [...seal.querySelectorAll('.tabs button')]
  let shown = false
  const pick = value => {
    shown = true
    seal.dataset.at = value
    for (const button of picks) button.setAttribute('aria-pressed', button.value === value)
    say(seal.querySelector('p'), value === '1' ? "Anyone else on the network sees pieces that mean nothing." : 'Your own two computers see the picture.')
  }
  for (const button of picks) button.addEventListener('click', () => pick(button.value))
  new IntersectionObserver(([entry], watch) => {
    if (!entry.isIntersecting) return
    watch.disconnect()
    setTimeout(() => shown || pick('1'), 1900)
  }, { threshold: .7 }).observe(seal)
}

// Search on the help page
const find = document.querySelector('#find')
if (find) {
  const answers = [...document.querySelectorAll('.faq details')], words = answers.map(answer => answer.textContent.toLowerCase())
  const status = document.querySelector('.search [role="status"]')
  find.addEventListener('input', () => {
    const asked = find.value.toLowerCase().split(/\s+/).filter(Boolean)
    let found = 0
    answers.forEach((answer, i) => {
      answer.hidden = !asked.every(word => words[i].includes(word))
      if (!answer.hidden) found++
    })
    for (const group of document.querySelectorAll('.faq .group')) {
      group.hidden = !group.querySelector('details:not([hidden])')
      index.find(link => link.hash === `#${group.id}`).parentElement.hidden = group.hidden
    }
    status.textContent = !asked.length ? '' : found ? `${found} ${found === 1 ? 'answer' : 'answers'}` : 'Nothing found. Try another word, or ask on GitHub.'
  })
  find.addEventListener('keydown', event => {
    if (event.key === 'Enter') glide(document.querySelector('.faq').getBoundingClientRect().top + scrollY - 88)
  })
}

// Suggest the visitor's own system on the download page
const systems = document.querySelector('#systems')
if (systems) {
  const pick = name => {
    for (const button of systems.children) button.setAttribute('aria-pressed', button.value === name)
    systems.closest('[data-art]').dataset.at = [...systems.children].findIndex(button => button.value === name)
    for (const panel of document.querySelectorAll('[data-system]')) {
      panel.hidden = panel.dataset.system !== name
      if (!panel.hidden) rise(panel)
    }
  }
  systems.addEventListener('click', event => event.target.value && pick(event.target.value))
  const agent = navigator.userAgent
  pick(/Mac|iPhone|iPad/.test(agent) ? 'macos' : /Linux|Android/.test(agent) ? 'linux' : 'windows')
}

// Answers slide open. Browsers that can do this in CSS don't need the help.
if (!CSS.supports('interpolate-size', 'allow-keywords')) for (const item of document.querySelectorAll('.faq details')) {
  const summary = item.querySelector('summary')
  let moving, opening = item.open
  summary.addEventListener('click', event => {
    event.preventDefault()
    const from = item.offsetHeight
    moving?.cancel()
    opening = !opening
    item.open = true
    item.classList.toggle('closing', !opening)
    const to = opening ? item.offsetHeight : summary.offsetHeight + item.offsetHeight - item.clientHeight
    item.style.overflow = 'clip'
    if (opening) rise(summary.nextElementSibling, 40)
    moving = item.animate({ height: [`${from}px`, `${to}px`] }, { duration: 340, easing: 'cubic-bezier(.23, 1, .32, 1)' })
    moving.onfinish = () => { item.open = opening; item.classList.remove('closing'); item.style.overflow = ''; moving = null }
  })
}

// Extras that only some pages need
if (document.querySelector('[data-art]')) import('./art.js')
if (document.querySelector('[data-milestone]')) import('./progress.js')
const lost = document.querySelector('.missing .name')
if (lost) import('./pieces.js').then(({ number }) => number(lost))

// The hero photo is made of pieces. A few go missing and are sent again, left to right,
// the way a transfer recovers. The photo and the title also follow the pointer a little.
const hero = document.querySelector('.hero')
if (hero) {
  import('./pieces.js').then(({ edge }) => edge(hero))
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  hero.append(canvas)
  const draw = canvas.getContext('2d')
  const colours = ['#7868f5', '#32cbdd', '#ff795c']
  const missing = new Map()
  let size, columns, sky, frame = 0, visible = true

  const measure = () => {
    const ratio = Math.min(devicePixelRatio, 2)
    canvas.width = hero.clientWidth * ratio
    canvas.height = hero.clientHeight * ratio
    draw.setTransform(ratio, 0, 0, ratio, 0, 0)
    size = hero.clientWidth < 700 ? 16 : 24
    columns = Math.ceil(hero.clientWidth / size)
    sky = getComputedStyle(hero).backgroundColor
  }
  const paint = now => {
    frame = 0
    draw.clearRect(0, 0, hero.clientWidth, hero.clientHeight)
    for (const [key, piece] of missing) {
      const age = now - piece.start
      if (age < 0) continue
      const back = (age - piece.wait) / 260
      if (back >= 1) { missing.delete(key); continue }
      const x = key % columns * size
      const y = Math.floor(key / columns) * size
      draw.globalAlpha = back > 0 ? 1 - back : Math.min(age / 90, 1)
      draw.fillStyle = back > 0 ? piece.colour : sky
      draw.fillRect(x, y, size, size)
    }
    draw.globalAlpha = 1
    if (missing.size && visible) frame = requestAnimationFrame(paint)
  }
  const lose = (column, row, start, wait) => {
    const key = row * columns + column
    if (column < 0 || column >= columns || row < 0 || missing.has(key)) return
    missing.set(key, { start, wait, colour: colours[(column + row) % 3] })
    if (!frame) frame = requestAnimationFrame(paint)
  }
  const drop = () => {
    const rows = Math.ceil(hero.clientHeight / size)
    const start = performance.now() + 700
    for (let column = 0; column < columns; column++) {
      for (let row = Math.floor(rows * .56); row < rows; row++) {
        const centre = rows * (.78 - .06 * Math.sin(column / columns * 6))
        const near = 1 - Math.abs(row - centre) / (rows * .2)
        if (Math.random() < near * .3) {
          lose(column, row, start + Math.random() * 200, 420 + column / columns * 900 + Math.random() * 200)
        }
      }
    }
  }
  measure()
  let width = hero.clientWidth
  new ResizeObserver(() => {
    if (hero.clientWidth === width && canvas.height) return
    width = hero.clientWidth
    missing.clear()
    measure()
  }).observe(hero)
  addEventListener('themechange', measure)
  night.addEventListener('change', measure)
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    if (visible && missing.size && !frame) frame = requestAnimationFrame(paint)
  }).observe(hero)

  let played
  try { played = sessionStorage.getItem('skiet-hero'); sessionStorage.setItem('skiet-hero', '1') } catch {}
  if (!played) drop()

  if (matchMedia('(hover: hover)').matches) {
    let last = ''
    hero.addEventListener('pointermove', event => {
      const box = canvas.getBoundingClientRect()
      const column = Math.floor((event.clientX - box.left) / size)
      const row = Math.floor((event.clientY - box.top) / size)
      if (`${column},${row}` === last) return
      last = `${column},${row}`
      const now = performance.now()
      for (const [x, y] of [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1]]) {
        if (Math.random() < (x || y ? .12 : .5)) lose(column + x, row + y, now, 300 + Math.random() * 260)
      }
    }, { passive: true })

    const photo = hero.querySelector('.photo'), letters = [...hero.querySelectorAll('.name span')]
    const aim = { x: 0, y: 0 }, at = { x: 0, y: 0 }
    let middles = [], moving = 0, then = 0
    const follow = now => {
      const share = 1 - Math.exp(-Math.min(now - then, 50) / 140)
      then = now
      at.x += (aim.x - at.x) * share; at.y += (aim.y - at.y) * share
      const settled = Math.hypot(aim.x - at.x, aim.y - at.y) < .001
      photo.style.translate = `${(at.x * -14).toFixed(2)}px ${(at.y * -7).toFixed(2)}px`
      letters.forEach((letter, i) => {
        const [x, y, width] = middles[i], away = [x - (at.x + 1) / 2 * innerWidth, y - (at.y + 1) / 2 * innerHeight]
        const push = aim.on ? Math.max(0, 1 - Math.hypot(...away) / (width * 2.2)) ** 2 : 0
        letter.style.translate = `${(at.x * 5 + Math.sign(away[0]) * push * 10).toFixed(2)}px ${(at.y * 3 - push * 16).toFixed(2)}px`
      })
      moving = settled || !visible ? 0 : requestAnimationFrame(follow)
    }
    const steer = (x, y, on) => {
      Object.assign(aim, { x, y, on })
      if (moving) return
      middles = letters.map(letter => {
        const box = letter.getBoundingClientRect(), [dx = 0, dy = 0] = (letter.style.translate || '0 0').split(' ').map(parseFloat)
        return [box.left + box.width / 2 - dx, box.top + box.height / 2 - dy, box.width]
      })
      then = performance.now()
      moving = requestAnimationFrame(follow)
    }
    hero.addEventListener('pointermove', event => {
      if (event.pointerType !== 'touch') steer(event.clientX / innerWidth * 2 - 1, event.clientY / innerHeight * 2 - 1, true)
    }, { passive: true })
    hero.addEventListener('pointerleave', () => steer(0, 0, false))
  }
}
