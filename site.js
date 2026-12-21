import { glide, ways, arriving } from './glide.js'
import { burst, prepareWave, rehearse, wave } from './blocks.js'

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
const ART = ['bridge', 'clock', 'first', 'logo', 'pair', 'receive', 'resume', 'sealed', 'windows']
const fetched = new Set()
// Phones only fetch what this page shows them, to save data.
const small = matchMedia('(max-width: 760px)')
const shown = dark => [...document.querySelectorAll(dark ? 'img.night' : 'img.day')].filter(image => !small.matches || !image.closest('.card'))
const warm = dark => {
  const art = small.matches ? shown(dark).map(image => image.src) : ART.map(name => `assets/${name}${dark ? '-night' : ''}.avif`)
  if (document.querySelector('.hero')) art.push(`assets/${dark ? 'dusk' : 'dawn'}${matchMedia('(max-width: 559px)').matches ? '-tall' : ''}.webp`)
  for (const path of art) {
    const { href } = new URL(path, import.meta.url)
    if (!fetched.has(href)) new Image().src = href
    fetched.add(href)
  }
}
const decoded = () => Promise.race([
  Promise.all([...document.querySelectorAll(isDark() ? 'img.night' : 'img.day')].filter(image => {
    const box = image.getBoundingClientRect()
    return box.width && box.bottom > 0 && box.top < innerHeight
  }).map(image => { image.loading = 'eager'; return image.decode().catch(() => {}) })),
  new Promise(done => setTimeout(done, 250)),
])
// The mode changes while blocks cover the page, so loading and redrawing happen out of sight.
// Pressing again before the page is covered changes what appears from under them.
let change
// Waits until the page draws quickly again, but never for long
const calm = async () => {
  let last = await new Promise(requestAnimationFrame)
  for (let quick = 0, i = 0; quick < 3 && i < 14; i++) {
    const now = await new Promise(requestAnimationFrame)
    quick = now - last < 24 ? quick + 1 : 0
    last = now
  }
}
const apply = mode => {
  if (mode === 'system') delete root.dataset.theme
  else root.dataset.theme = mode
  store('skiet-theme', mode === 'system' ? null : mode)
  label()
  dispatchEvent(new Event('themechange'))
}
const goesDark = mode => mode === 'system' ? night.matches : mode === 'dark'
const choose = async (mode, from) => {
  if (change && !change.done) { change.mode = mode; return }
  if (goesDark(mode) === isDark()) return apply(mode)
  const box = from.getBoundingClientRect(), blocks = wave(box.left + box.width / 2, box.top + box.height / 2, goesDark(mode))
  if (!blocks) return apply(mode)
  const mine = change = { mode, ...blocks }
  document.body.append(mine.canvas)
  mine.canvas.showPopover?.()
  root.classList.add('swapping')
  await mine.cover()
  mine.done = true
  root.classList.add('covered', 'at-once')
  apply(mine.mode)
  await decoded()
  await calm()
  root.classList.remove('covered', 'at-once')
  await mine.leave()
  if (mine !== change) return
  mine.canvas.remove()
  change = null
  root.classList.remove('swapping')
}
for (const mode of modes) mode.addEventListener('click', () => choose(mode.dataset.mode, mode))
const switcher = document.querySelector('.theme')
for (const name of ['pointerenter', 'focus']) switcher.addEventListener(name, () => warm(!isDark()))
switcher.addEventListener('click', event => {
  buzz(8)
  const next = (change && !change.done ? goesDark(change.mode) : isDark()) ? 'light' : 'dark'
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
const buzz = time => { try { navigator.vibrate?.(time) } catch {} }
const cheer = button => { buzz(14); const box = button.getBoundingClientRect(); burst(box.left + box.width / 2, box.top + box.height / 2) }
document.querySelector('.hero .button:not(.line)')?.addEventListener('click', event => cheer(event.currentTarget))

// Holding a finger on something doesn't open menus, and nothing can be dragged off the page.
let touched = false
addEventListener('pointerdown', event => { touched = event.pointerType === 'touch' }, { capture: true, passive: true })
addEventListener('contextmenu', event => (touched || event.target.closest?.('button, img, canvas')) && event.preventDefault())
addEventListener('dragstart', event => event.preventDefault())

// Once this page is ready, fetch what the visitor is likely to open next.
addEventListener('load', () => setTimeout(() => {
  rehearse()
  prepareWave()
  if (navigator.connection?.saveData) return
  warm(isDark())
  for (const image of shown(isDark())) image.loading = 'eager'
  const next = new Set([...document.querySelectorAll('.bar a')].filter(link => link.origin === location.origin).map(link => link.pathname).filter(path => path !== location.pathname))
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
  // Cards that have stopped sliding hold their pose, so the browser needn't work it out again for every frame.
  const cards = track.querySelectorAll('.card, .card > img, .card > video')
  let held = false, still
  const move = () => {
    if (held) for (const card of cards) card.style.animation = card.style.transform = ''
    held = false
    clearTimeout(still)
    still = setTimeout(() => {
      held = true
      const poses = [...cards].map(card => getComputedStyle(card).transform)
      cards.forEach((card, i) => { card.style.transform = poses[i]; card.style.animation = 'none' })
    }, 220)
  }
  if (cards.length) {
    track.addEventListener('scroll', move, { passive: true })
    addEventListener('resize', move)
    move()
  }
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
  if (app) setup(app, app.querySelector('.win-title'), app.querySelector('small'), [app.querySelector('.act .main'), app.querySelector('.act button:not(.main)')])
}

const say = (element, text) => {
  if (element.textContent === text) return
  element.textContent = text
  rise(element)
}

// A picture that fills in square by square as pieces are saved. Each square flies in from the left and settles.
const mosaic = canvas => {
  const pen = canvas.getContext('2d'), HIGH = 6
  const random = n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x) }
  const settled = document.createElement('canvas'), ready = settled.getContext('2d'), sized = document.createElement('canvas')
  let WIDE = 0, at, order, shown = 0
  // As many columns as make the pieces square
  const lay = () => {
    const wide = Math.max(1, Math.round(width / height * HIGH))
    if (wide === WIDE) return
    WIDE = wide
    order = Array.from({ length: WIDE * HIGH }, (_, i) => i).sort((a, b) => a % WIDE + random(a + 1) * 5 - b % WIDE - random(b + 1) * 5)
    goal = Math.round(shown * order.length)
    at = Float32Array.from(order, (_, k) => k < goal ? 1 : 0)
  }
  let picture, goal = 0, frame = 0, last = 0, width, height
  // The picture at the size it is shown, and a copy with only the squares that have arrived
  const square = i => [i % WIDE * width / WIDE, Math.floor(i / WIDE) * height / HIGH, width / WIDE, height / HIGH]
  const settle = i => {
    const [x, y, w, h] = square(i), k = sized.width / width, left = Math.round(x * k), top = Math.round(y * k), wide = Math.round((x + w) * k) - left, high = Math.round((y + h) * k) - top
    ready.clearRect(left, top, wide, high)
    ready.drawImage(sized, left, top, wide, high, left, top, wide, high)
  }
  const empty = i => {
    const k = sized.width / width, [x, y, w, h] = square(i), left = Math.round(x * k), top = Math.round(y * k), right = Math.round((x + w) * k), bottom = Math.round((y + h) * k), line = Math.max(1, Math.round(k))
    ready.clearRect(left, top, right - left, bottom - top)
    ready.fillRect(right - line, top, line, bottom - top)
    ready.fillRect(left, bottom - line, right - left, line)
  }
  const fit = () => {
    if (!picture || !width) return
    const k = canvas.width / width, scale = Math.max(width / picture.width, height / picture.height)
    for (const layer of [settled, sized]) { layer.width = canvas.width; layer.height = canvas.height }
    sized.getContext('2d').drawImage(picture, (picture.width - width / scale) / 2, (picture.height - height / scale) * .62, width / scale, height / scale, 0, 0, width * k, height * k)
    ready.fillStyle = getComputedStyle(canvas).color
    order.forEach((i, n) => at[n] === 1 ? settle(i) : empty(i))
  }
  const draw = now => {
    frame = 0
    const gap = Math.min(now - last, 40) / 1000, k = sized.width / width, flying = []
    last = now
    at.forEach((t, n) => {
      const aim = n < goal ? 1 : 0
      if (t === aim) return
      if (t === 1) empty(order[n])
      at[n] = aim ? Math.min(1, t + gap * 1.5) : Math.max(0, t - gap * 3)
      if (at[n] === 1) settle(order[n]); else if (at[n]) flying.push(n)
    })
    pen.clearRect(0, 0, width, height)
    pen.drawImage(settled, 0, 0, width, height)
    for (const n of flying) {
      const t = at[n], [x, y, w, h] = square(order[n]), away = (1 - t) ** 3, size = 1 - .65 * away + Math.sin(t * Math.PI) * .22
      pen.save()
      pen.globalAlpha = Math.min(1, t * 4)
      pen.translate(x + w / 2 - away * width * .45, y + h / 2 - Math.sin(t * Math.PI) * 26)
      pen.rotate(away * (random(n + 7) - .5) * 3)
      pen.scale(size, size)
      pen.drawImage(sized, x * k, y * k, w * k, h * k, -w / 2, -h / 2, w, h)
      pen.restore()
    }
    if (flying.length || at.some((t, n) => t !== (n < goal ? 1 : 0))) wake()
  }
  const wake = () => { if (picture && width && !frame) { if (performance.now() - last > 100) last = performance.now(); frame = requestAnimationFrame(draw) } }
  const load = async () => {
    const image = new Image()
    image.src = new URL(`assets/alpine-${isDark() ? 'night' : 'day'}.avif`, import.meta.url)
    await image.decode()
    picture = image
    fit()
    wake()
  }
  new ResizeObserver(() => {
    const ratio = Math.min(devicePixelRatio, 2)
    width = canvas.clientWidth; height = canvas.clientHeight
    canvas.width = width * ratio; canvas.height = height * ratio
    pen.setTransform(ratio, 0, 0, ratio, 0, 0)
    if (width) { lay(); fit() }
    wake()
  }).observe(canvas)
  addEventListener('themechange', load)
  return { load, show: share => { shown = share; const next = order ? Math.round(share * order.length) : 0; if (next !== goal) { goal = next; wake() } } }
}

preview('transfer', (app, title, detail, [pause, cancel]) => {
  const file = 'Alpine.mov', picture = mosaic(app.querySelector('.mosaic')), share = app.querySelector('.share')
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
      : state === 'sent' ? '30 GB, every piece checked' : `${saved.toFixed(1)} of 30 GB saved`
    const part = state === 'cancelled' ? 0 : saved / 30
    app.style.setProperty('--saved', part)
    share.textContent = `${Math.round(part * 100)}%`
    if (near) picture.show(part)
  }
  pause.addEventListener('click', () => {
    if (state === 'sent' || state === 'cancelled') saved = 0
    show(state === 'sending' ? 'paused' : 'sending')
  })
  cancel.addEventListener('click', () => { show('cancelled'); pause.focus() })
  show('sending')
  new IntersectionObserver(([entry]) => {
    near = entry.isIntersecting
    if (near) picture.load().then(() => show(state)).catch(() => {})
  }, { threshold: .3 }).observe(app)
  setInterval(() => {
    if (!near || document.hidden || state !== 'sending') return
    saved = Math.min(30, saved + .3)
    show(saved === 30 ? 'sent' : 'sending')
  }, 400)
})

preview('pair', (app, title, detail, [yes, no]) => {
  const code = app.querySelector('.code'), words = app.querySelector('.words'), list = app.querySelector('.rows')
  const steps = {
    code: ['Type this code on Desk-PC', 'It links the two computers for the first time.', 'Code entered', 'Cancel'],
    words: ['Do these words match on both computers?', 'Pairing with Desk-PC', 'They match', 'They differ'],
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
    list.hidden = !code.hidden || !words.hidden
    list.querySelector('li:last-child small').textContent = step === 'paired' ? 'Paired' : 'Not paired'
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

// Some of the pictures move. The film replaces its still picture once it is playing and pauses out of sight.
// Safari can't show the see-through parts of these films, so it keeps the still pictures.
const LOOPS = ['pair', 'receive', 'sealed']
if (!navigator.vendor.startsWith('Apple') && !navigator.connection?.saveData) {
  const films = new Map()
  const near = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting && !target.src) target.src = films.get(target)
      if (isIntersecting) target.play().catch(() => {})
      else if (target.src) target.pause()
    }
  }, { threshold: .4 })
  for (const image of document.querySelectorAll(':is(.card, .art):not([data-art]) > img')) {
    const [, name, dark] = image.src.match(/([a-z]+)(-night)?\.avif$/) || []
    if (!LOOPS.includes(name)) continue
    const film = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, preload: 'auto', className: image.className, disablePictureInPicture: true, width: image.width, height: image.height })
    film.setAttribute('aria-hidden', 'true')
    film.tabIndex = -1
    films.set(film, new URL(`assets/${name}${dark || ''}.webm`, import.meta.url).href)
    film.addEventListener('playing', () => requestAnimationFrame(() => { film.classList.add('playing'); image.classList.add('done') }), { once: true })
    image.after(film)
    near.observe(film)
  }
  // When the mode changes, the other film carries on from the same moment.
  addEventListener('themechange', () => {
    for (const film of films.keys()) {
      const twin = [...film.parentElement.querySelectorAll('video')].find(other => other !== film)
      if (!twin?.currentTime || !film.checkVisibility() || twin.checkVisibility()) continue
      if (!film.src) film.src = films.get(film)
      const carry = () => { film.currentTime = twin.currentTime % (film.duration || Infinity); film.play().catch(() => {}) }
      film.readyState ? carry() : film.addEventListener('loadedmetadata', carry, { once: true })
    }
  })
}

// On phones some lists are swiped sideways, so a keyboard has to reach them too.
const rails = () => { for (const rail of document.querySelectorAll('.rail')) small.matches ? rail.tabIndex = 0 : rail.removeAttribute('tabindex') }
rails()
small.addEventListener('change', rails)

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

// The opening picture
const hero = document.querySelector('.hero')
if (hero) {
  import('./pieces.js').then(({ edge }) => edge(hero))
  import('./hero.js').then(({ open }) => open(hero)).catch(() => {})
}
