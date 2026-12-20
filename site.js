const root = document.documentElement
const calm = matchMedia('(prefers-reduced-motion: reduce)')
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
const choose = (mode, from) => {
  const apply = () => {
    if (mode === 'system') delete root.dataset.theme
    else root.dataset.theme = mode
    store('skiet-theme', mode === 'system' ? null : mode)
    label()
    dispatchEvent(new Event('themechange'))
  }
  if (!document.startViewTransition || calm.matches) return apply()
  const box = from.getBoundingClientRect()
  root.style.setProperty('--from', `${box.left + box.width / 2}px ${box.top + box.height / 2}px`)
  root.classList.add('swapping')
  document.startViewTransition(apply).finished.finally(() => root.classList.remove('swapping'))
}
for (const mode of modes) mode.addEventListener('click', () => choose(mode.dataset.mode, mode))
document.querySelector('.theme').addEventListener('click', event => {
  const next = isDark() ? 'light' : 'dark'
  choose(next === (night.matches ? 'dark' : 'light') ? 'system' : next, event.currentTarget)
})
night.addEventListener('change', label)
label()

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

// Sliding panels. The browser does the scrolling, so touch and trackpads work as usual.
// On the roadmap in a large window, the page's own scroll moves them instead.
const track = document.querySelector('.track')
if (track) {
  const slides = [...track.children]
  const picks = [...document.querySelectorAll('.show-head .tabs button, .picks a')]
  const moves = [...document.querySelectorAll('[data-move]')]
  const run = document.querySelector('.plan-run')
  const pinned = () => run && getComputedStyle(track).overflowX === 'clip'
  let at = 0
  const show = (index, behavior = calm.matches ? 'instant' : 'smooth') => {
    if (!pinned()) return track.scrollTo({ left: slides[index].offsetLeft - slides[0].offsetLeft, behavior })
    const box = run.getBoundingClientRect()
    scrollTo({ top: scrollY + box.top + index / (slides.length - 1) * (box.height - innerHeight), behavior })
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
    if (pinned() && index >= 0 && index !== at && event.target.matches(':focus-visible')) show(index, 'instant')
  })
  const watch = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) mark(slides.indexOf(entry.target))
  }, { root: track, threshold: .6 })
  slides.forEach(slide => watch.observe(slide))
  const linked = slides.findIndex(slide => slide.id && `#${slide.id}` === location.hash)
  if (linked >= 0) addEventListener('load', () => requestAnimationFrame(() => {
    if (!pinned()) run.scrollIntoView({ behavior: 'instant' })
    show(linked, 'instant')
  }))
}

// The app previews. Nothing is sent, and every one can be played again.
const preview = (name, setup) => {
  const app = document.querySelector(`[data-app="${name}"]`)
  if (app) setup(app, app.querySelector('.win-title'), app.querySelector('small'), [...app.querySelectorAll('.act button')])
}

preview('transfer', (app, title, detail, [pause, cancel]) => {
  const file = 'Alpine.mov'
  let saved = 19.2, state = 'sending', near = false
  const say = {
    sending: `Sending ${file} to Desk-PC`, paused: `Paused ${file}`,
    cancelled: `Cancelled ${file}`, sent: `Sent ${file} to Desk-PC`,
  }
  const show = next => {
    if (next !== state) title.textContent = say[state = next]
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
    title.textContent = heading
    detail.textContent = text
    yes.textContent = main
    no.hidden = !other
    no.textContent = other || ''
    code.hidden = step !== 'code'
    words.hidden = step !== 'words'
  }
  yes.addEventListener('click', () => go({ code: 'words', words: 'paired' }[step] || 'code'))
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
    title.textContent = text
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
      return end(`Receiving ${picked} ${picked === 1 ? 'file' : 'files'} from Studio`)
    }
    over = false
    for (const input of app.querySelectorAll('input')) { input.disabled = false; input.checked = true }
    title.textContent = 'Studio wants to send 3 files'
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

// Art and app windows lean towards the pointer
if (matchMedia('(hover: hover)').matches && !calm.matches) {
  for (const item of document.querySelectorAll('[data-lean]')) {
    const lean = (x, y) => { item.style.setProperty('--x', x); item.style.setProperty('--y', y) }
    item.addEventListener('pointermove', event => {
      const box = item.getBoundingClientRect()
      lean(((event.clientX - box.left) / box.width * 2 - 1).toFixed(3), ((event.clientY - box.top) / box.height * 2 - 1).toFixed(3))
    }, { passive: true })
    item.addEventListener('pointerleave', () => lean(0, 0))
  }
}

// Words in the large statement brighten in reading order
const statement = document.querySelector('.statement')
if (statement) {
  statement.replaceChildren(...statement.textContent.split(/(\s+)/).map((word, i) => {
    if (i % 2) return word
    const span = document.createElement('span')
    span.textContent = word
    span.style.setProperty('--i', i / 2)
    return span
  }))
}

// Section index beside long pages
const index = [...document.querySelectorAll('.index a')]
if (index.length) {
  const seen = new Set()
  const spy = new IntersectionObserver(entries => {
    for (const entry of entries) seen[entry.isIntersecting ? 'add' : 'delete'](`#${entry.target.id}`)
    const current = index.findLast(link => seen.has(link.hash))
    for (const link of index) {
      if (link === current) link.setAttribute('aria-current', 'true')
      else link.removeAttribute('aria-current')
    }
  }, { rootMargin: '0px 0px -60%' })
  for (const link of index) spy.observe(document.querySelector(link.hash))
}

// Filter on the features page
const filter = document.querySelector('.filter .tabs')
if (filter) {
  filter.addEventListener('click', event => {
    const pick = event.target.closest('button')
    if (!pick) return
    for (const button of filter.children) button.setAttribute('aria-pressed', button === pick)
    for (const entry of document.querySelectorAll('.entries [data-need]')) {
      entry.hidden = pick.value !== 'all' && entry.dataset.need !== pick.value
    }
    for (const group of document.querySelectorAll('.group')) {
      group.hidden = !group.querySelector('.entries [data-need]:not([hidden])')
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
    other.querySelectorAll('.words span').forEach((word, i) => { word.textContent = list[i] })
    other.classList.toggle('wrong', caught)
    compare.querySelector('.verdict').textContent = caught
      ? "The words differ. Cancel, because someone may be posing as Desk-PC."
      : "The words match. You're connected to the right computer."
  })
}

// Suggest the visitor's own system on the download page
const systems = document.querySelector('#systems')
if (systems) {
  const pick = name => {
    for (const button of systems.children) button.setAttribute('aria-pressed', button.value === name)
    for (const panel of document.querySelectorAll('[data-system]')) panel.hidden = panel.dataset.system !== name
  }
  systems.addEventListener('click', event => event.target.value && pick(event.target.value))
  const agent = navigator.userAgent
  pick(/Mac|iPhone|iPad/.test(agent) ? 'macos' : /Linux|Android/.test(agent) ? 'linux' : 'windows')
}

// The hero photo is made of pieces. A few go missing and are sent again,
// left to right, the way a transfer recovers. Pointers can knock more loose.
const hero = document.querySelector('.hero')
if (hero && !calm.matches) {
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
    size = hero.clientWidth < 700 ? 22 : 34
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
    const start = performance.now() + 500
    for (let column = 0; column < columns; column++) {
      for (let row = Math.floor(rows * .56); row < rows; row++) {
        const centre = rows * (.78 - .06 * Math.sin(column / columns * 6))
        const near = 1 - Math.abs(row - centre) / (rows * .2)
        if (Math.random() < near * .9) {
          lose(column, row, start + Math.random() * 260, 900 + column / columns * 1100 + Math.random() * 240)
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
        if (!x && !y || Math.random() < .45) lose(column + x, row + y, now, 420 + Math.random() * 260)
      }
    }, { passive: true })
  }
}
