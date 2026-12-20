// Moving around the site. Section links and the mouse wheel glide here, because a computer
// with window animations switched off also switches off the browser's own smooth scrolling.
const root = document.documentElement
const clamp = (low, x, high) => Math.min(high, Math.max(low, x))

// Starts slowly, gathers speed most of the way and lands softly.
const PEAK = .7, RISE = 1 / (PEAK ** 2 * (1.5 - PEAK / 2))
const rush = t => t < PEAK ? RISE * t ** 3 : 1 - 1.5 * RISE * PEAK ** 2 * (1 - t) ** 2 / (1 - PEAK)

let stop = () => {}
// Resolves to true on arrival, or to false if the visitor scrolls somewhere else first.
export const glide = (to, box = root, side = 'top') => new Promise(done => {
  stop()
  const down = side === 'top', from = down ? box.scrollTop : box.scrollLeft
  const far = clamp(0, to, down ? box.scrollHeight - box.clientHeight : box.scrollWidth - box.clientWidth) - from
  const time = (down ? 1 : .62) * clamp(500, 440 + Math.sqrt(Math.abs(far)) * 17, 1900), start = performance.now()
  const put = place => box.scrollTo({ [side]: place, behavior: 'instant' })
  let frame
  box.style.scrollSnapType = 'none'
  const end = arrived => { cancelAnimationFrame(frame); box.style.scrollSnapType = ''; stop = () => {}; done(arrived) }
  stop = () => end(false)
  const step = now => {
    const t = clamp(0, (now - start) / time, 1)
    put(from + far * rush(t))
    if (t < 1) frame = requestAnimationFrame(step); else end(true)
  }
  if (Math.abs(far) < 1) end(true); else frame = requestAnimationFrame(step)
})
for (const name of ['wheel', 'touchstart', 'pointerdown', 'keydown']) addEventListener(name, () => stop(), { passive: true, capture: true })

// Where an element sits on the page, without the effects that move it while scrolling
const placeOf = element => {
  let top = -(parseFloat(getComputedStyle(element).scrollMarginTop) || 0) - (parseFloat(getComputedStyle(root).scrollPaddingTop) || 0)
  for (let box = element; box; box = box.offsetParent) top += box.offsetTop
  return top
}
// Sections with their own way of being shown, such as the panels on the roadmap
export const ways = new Map()
const visit = async hash => {
  const target = document.getElementById(hash.slice(1))
  if (!target) return
  if (!await (ways.get(hash) || (() => glide(placeOf(target))))()) return
  // The keyboard continues from here too.
  if (!target.hasAttribute('tabindex')) target.tabIndex = -1
  target.focus({ preventScroll: true })
}

const pageOf = path => path.replace(/(index)?\.html$/, '')
addEventListener('click', event => {
  const link = event.target.closest?.('a[href*="#"]:not(.skip)')
  if (!link || event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || link.origin !== location.origin || !link.hash) return
  if (pageOf(link.pathname) === pageOf(location.pathname)) {
    event.preventDefault()
    if (link.hash !== location.hash) history.pushState(null, '', link.hash)
    return visit(link.hash)
  }
  // Another page opens at its top and then glides down to the section.
  try { sessionStorage.setItem('skiet-to', link.hash) } catch { return }
  event.preventDefault()
  location.href = link.href.split('#')[0]
})
export let arriving
try { arriving = sessionStorage.getItem('skiet-to'); sessionStorage.removeItem('skiet-to') } catch {}
if (arriving) {
  history.replaceState(null, '', arriving)
  const go = () => setTimeout(visit, 420, arriving)
  if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true })
}

// Without smooth scrolling every notch of a mouse wheel is a jump. This turns the notches into one even movement.
// Browsers that scroll smoothly by themselves only need it inside the recovery scene, which holds on a little.
{
  const jumps = matchMedia('(prefers-reduced-motion: reduce)'), scene = document.querySelector('.story-run')
  let aim = 0, place = 0, speed = 0, frame = 0, last = 0
  const step = now => {
    const gap = Math.min(now - last, 40) / 1000, pull = 12, fade = Math.exp(-pull * gap)
    last = now
    if (Math.abs(scrollY - place) > 3) { frame = 0; return } // something else moved the page
    const away = place - aim, push = (speed + pull * away) * gap
    place = aim + (away + push) * fade
    speed = (speed - pull * push) * fade
    const over = Math.abs(place - aim) < .4 && Math.abs(speed) < 8
    if (over) place = aim
    scrollTo({ top: place, behavior: 'instant' })
    frame = over ? 0 : requestAnimationFrame(step)
    if (over) speed = 0
  }
  addEventListener('wheel', event => {
    const notch = event.wheelDeltaY
    if (event.defaultPrevented || event.ctrlKey || event.shiftKey || event.deltaX || !notch || notch % 120) return // a zoom, a touchpad or a sideways wheel
    for (let box = event.target; box && box !== document.body && box !== root; box = box.parentElement) {
      if (box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(box).overflowY)) return
    }
    const box = scene?.getBoundingClientRect(), inside = box && box.top < 1 && box.bottom > innerHeight + 1
    if (!inside && !jumps.matches) return
    event.preventDefault()
    if (!frame) { aim = place = scrollY; speed = 0; last = performance.now(); frame = requestAnimationFrame(step) }
    if (Math.sign(aim - place) === -Math.sign(event.deltaY)) aim = place
    aim += Math.sign(event.deltaY) * Math.max(100, Math.abs(event.deltaY))
    // The scene holds on. However hard the wheel is spun, the page moves no faster than the film plays.
    if (inside) {
      const ahead = (scene.behind || 0) * Math.sign(event.deltaY), reach = ahead > .45 ? 20 : 260
      aim = clamp(place - reach, aim, place + reach)
    }
    aim = clamp(0, aim, root.scrollHeight - innerHeight)
  }, { passive: false })
}
