// Moving 3D art on the inner pages. Every place for it has a name in data-art. The still picture
// stays until the art is ready, and without WebGL 2. Nothing is drawn while it is out of sight.
import { turn, join, move } from './scene.js'
import {
  arrange, clamp, soft, ramp, random, mix, add, shades, X, Y, Z,
  VIOLET, INDIGO, LILAC, BLUE, CYAN, TEAL, CORAL, AMBER, RED, WINE, WHITE,
} from './forms.js'

const root = document.documentElement, night = matchMedia('(prefers-color-scheme: dark)')
// How closely the camera looks at each arrangement
const CLOSE = { ribbon: 2.9, bridge: 2.75, pile: 2.7, passing: 2.6, windows: 3.3, laptop: 4.8, lock: 3.8, logo: 3.1, change: 2.9, sealed: 2.55 }
// These are the same blocks in one shape after another. forms.js has the shapes.
const SHAPES = {
  features: ['picture', 'rings', 'stream', 'stack', 'clock'], change: ['bubble', 'branch', 'tick', 'logo'],
  systems: ['desktop', 'laptop', 'prompt'], lock: ['lock'], logo: ['logo'],
}
let computers

// Every arrangement gets the time in seconds, how far the entrance has come, and the pointer from -1 to 1.
const arrangements = {
  // Plates in a row. A few lift out, as if they went missing, and settle back in.
  ribbon(slab, { time, open, pointer }) {
    const count = 29, gap = (time * .085) % 1.5 - .25, whole = turn(Y, -.28 + pointer[0] * .22)
    for (let i = 0; i < count; i++) {
      const u = i / (count - 1) * 2 - 1, come = soft(ramp(i * .018, i * .018 + .45, open))
      const out = soft(Math.max(0, 1 - Math.abs(i / count - gap) / .09)), wave = u * 2.7 + .4 + time * .55
      const place = [u * 3.3 - (1 - come) * 5, .5 * Math.sin(wave) + out * 1.25 + (1 - come) * random(i) * 3, .5 * Math.cos(u * 2.2 + time * .35)]
      const spin = join(turn(Z, .42 * Math.cos(wave) + out * .5), join(turn(X, u * 1.1 + .2 + time * .22 + out * 1.2), turn(Y, Math.PI / 2)))
      const tint = mix(shades(i / count, INDIGO, VIOLET, LILAC, CYAN), CORAL, out)
      slab(move(place, whole), join(whole, spin), [.82, .82, .042], .16, .03, tint, .22, 0, [...tint.map(n => n * out * .25), 0])
    }
  },
  // A picture in tiles that turn over, one after another, into a scramble nobody can read.
  sealed(slab, { time, open, pointer, at, touch, wide: large }) {
    const wide = 11, high = 7, size = large ? .37 : .3
    const whole = join(turn(Y, (large ? -.3 : -.1) + pointer[0] * .16), turn(X, .06 + pointer[1] * .1))
    for (let y = 0; y < high; y++) for (let x = 0; x < wide; x++) {
      const i = y * wide + x, along = (x / wide + y / high * .45) / 1.45, come = soft(ramp(along * .5, along * .5 + .5, open))
      const angle = soft(ramp(along * .62, along * .62 + .38, at)) * Math.PI, middle = Math.abs(Math.sin(angle)), hidden = Math.cos(angle) < 0
      const other = Math.floor(random(i + 4) * wide * high), [column, row] = hidden ? [other % wide, Math.floor(other / wide)] : [x, y]
      const flat = [(x - (wide - 1) / 2) * size * 2.06, ((high - 1) / 2 - y) * size * 2.06], near = Math.max(0, 1 - Math.hypot(flat[0] - touch[0], flat[1] - touch[1]) / 1.3) ** 2 * touch[2]
      const place = [...flat, middle * .8 + near * .5 + .05 * Math.sin(time * 1.2 + x * .6 + y * .5) + (1 - come) * (3 + random(i) * 4)]
      const spin = join(turn(Y, hidden ? angle - Math.PI : angle), turn(Z, (1 - come) * (random(i) - .5) * 5 + (hidden ? Math.floor(random(i + 21) * 4) * Math.PI / 2 : 0)))
      slab(move(place, whole), join(whole, spin), [size, size, .07], .07, .025, mix(VIOLET, CYAN, random(i + 9)), .18,
        [(column + .02) / wide, (row + .02) / high, .96 / wide, .96 / high], [0, 0, middle * .12, (hidden ? .3 : .97) * come])
    }
  },
  // One block for every task in the milestone that is being worked on. Finished ones are in place.
  bridge(slab, { time, open, pointer }) {
    const all = +root.dataset.tasks || 26, done = Math.min(all, +root.dataset.done || 0)
    const whole = join(turn(Y, -.38 + pointer[0] * .3), turn(X, .1 + pointer[1] * .1))
    const put = (place, spin, ...rest) => slab(move(place, whole), join(whole, spin), ...rest)
    const reach = 1.4, round = 2.75, half = Math.min(.36, reach * round / all * .92)
    for (const side of [-1, 1]) put([side * 2.95, -1.72, 0], turn(X, -Math.PI / 2), [.82, .95, .25], .14, .05, side < 0 ? INDIGO : TEAL, .25)
    for (let i = 0; i < all; i++) {
      const a = ((i + .5) / all * 2 - 1) * reach, fixed = i < done, come = soft(ramp(i / all * .6, i / all * .6 + .4, open))
      const out = round + (fixed ? 0 : .42 + .2 * Math.sin(time * 1.1 + i * 1.7) + .3 * random(i)) + (1 - come) * 3.5, rock = fixed ? 0 : Math.sin(time * .8 + i) * .28
      put([Math.sin(a) * out, Math.cos(a) * out - 1.72, fixed ? 0 : Math.sin(i * 2.3) * .3], join(turn(Z, -a + rock), turn(Y, rock * 1.5)),
        fixed ? [half, .34, .8] : [half * .8, .24, .42], .06, .04, fixed ? shades(i / all, INDIGO, VIOLET, BLUE, CYAN) : CORAL, .22, 0,
        fixed ? [0, 0, 0, 0] : [...CORAL.map(n => n * (.08 + .06 * Math.sin(time * 2 + i))), 0])
    }
  },
  // Sheets keep landing on a pile in a tray.
  pile(slab, { time, open, pointer, wide }) {
    const whole = join(turn(Y, -.55 + pointer[0] * .3), turn(X, .26 + pointer[1] * .12)), flat = turn(X, -Math.PI / 2)
    const put = (place, spin, ...rest) => slab(move(place, whole), join(whole, spin), ...rest)
    const beat = time * .62, newest = Math.floor(beat), into = beat - newest, sink = soft(ramp(.45, .95, into))
    put([0, -1.62, 0], flat, [1.95, 1.5, .1], .3, .06, WINE, .25)
    for (const side of [-1, 1]) {
      put([side * 1.87, -1.32, 0], turn(Y, Math.PI / 2), [1.3, .32, .085], .12, .05, WINE, .25)
      put([0, -1.32, side * 1.42], [0, 0, 0, 1], [1.72, .32, .085], .12, .05, WINE, .25)
    }
    for (let k = -1; k < 9; k++) {
      const id = newest - k, fall = k === -1 ? soft(ramp(.05, .6, into)) : 1, come = soft(ramp(.1 + (8 - k) * .04, .5 + (8 - k) * .05, open)), air = 1 - fall, grown = k === -1 ? soft(ramp(0, .22, into)) : 1
      const level = .62 - (k + sink) * .26
      if (level < -1.5) continue
      put([(random(id + 3) - .5) * .14 + air * 1.8, level + air * (wide ? 3.2 : 1.8) + (1 - come) * 4, (random(id + 5) - .5) * .14 - air * .5],
        join(turn(Y, (random(id) - .5) * .22 + air * 1.4), join(turn(Z, air * .6), flat)), [1.42, 1.02, .085].map(n => n * grown), .12 * grown, .05 * grown, shades(random(id + 1), RED, CORAL, AMBER), .22)
    }
  },
  // Two screens that keep passing blocks to each other
  passing(slab, { time, open, pointer }) {
    const whole = turn(Y, pointer[0] * .25), come = soft(ramp(0, .6, open))
    for (const side of [-1, 1]) {
      const face = join(whole, turn(Y, -side * (.72 + .05 * Math.sin(time * .7)))), place = move([side * (2.5 + (1 - come) * 3), 0, 0], whole)
      slab(place, face, [1.5, 1.22, .13], .17, .06, side < 0 ? INDIGO : TEAL, .22)
      slab(add(place, move([0, 0, .1], face)), face, [1.36, 1.08, .05], .11, .03, WHITE, .15, [0, 0, 1, 1], [0, 0, 0, come])
    }
    for (let i = 0; i < 12; i++) {
      const u = ((i / 12 + time * .07) % 1) * 2 - 1, way = i % 2 ? 1 : -1, size = .21 * Math.min(1, (1 - Math.abs(u)) * 6) * come
      if (size < .01) continue
      const place = [u * way * 2.1, way * 1.25 * (1 - u * u) + way * .1, .9 + .5 * (1 - u * u)], spin = join(turn(X, time * .9 + i), turn([.3, 1, 0], u * 3))
      slab(move(place, whole), join(whole, spin), [size, size, size], .06, .05, shades((u * way + 1) / 2, VIOLET, LILAC, CORAL, CYAN), .2)
    }
  },
  // Windows in a stack. The front one goes to the back.
  windows(slab, { time, open, pointer }) {
    const whole = join(turn(Y, -.5 + pointer[0] * .3), turn(X, .1 + pointer[1] * .12)), beat = time * .24, into = soft(ramp(.55, 1, beat % 1)), tints = [RED, VIOLET, TEAL]
    for (let i = 0; i < 3; i++) {
      const slot = ((i - Math.floor(beat)) % 3 + 3) % 3, at = slot ? slot - into : into * 2, hop = slot ? 0 : Math.sin(into * Math.PI), come = soft(ramp(i * .12, i * .12 + .6, open))
      const place = move([(at - 1) * .78, (at - 1) * .5 + hop * 2.4 + (1 - come) * 4, (1 - at) * 1.05], whole), face = join(whole, turn(X, hop * -.7))
      const put = (offset, ...rest) => slab(add(place, move(offset, face)), face, ...rest)
      put([0, 0, 0], [1.75, 1.2, .1], .14, .05, tints[i], .2)
      put([0, -.17, .09], [1.6, .88, .03], .07, .02, mix(tints[i], WHITE, .3), .16, [0, 0, 1, 1], [0, 0, 0, i === 1 ? .95 : 0])
      for (let dot = 0; dot < 3; dot++) put([-1.5 + dot * .24, .95, .1], [.075, .075, .04], .075, .035, WHITE, .2)
      if (i !== 1) for (let line = 0; line < 3; line++) put([-.35 - line * .14, .2 - line * .34, .13], [1 - line * .16, .075, .03], .075, .025, WHITE, .3)
    }
  },
  // A laptop that opens up and gets to work
  laptop(slab, { time, open, pointer, dark, scene, lift }) {
    const up = soft(ramp(.15, 1, open)), { laptop } = computers
    laptop.place = add([-.1, -.95, .4], lift)
    laptop.turn = join(turn(X, .2 + pointer[1] * .08), turn(Y, -.55 + pointer[0] * .35 + Math.sin(time * .5) * .06 - (1 - up) * .8))
    computers.settle()
    computers.drawLaptop(scene, { dark, angle: 1.55 - 1.85 * up, awake: ramp(.55, .95, open), breath: 0, app: soft(ramp(1.1, 1.6, time * .55)), done: (time * .11) % 1.15 })()
  },
}

// Which shape a stage should show. Beside text it follows the part that is being read.
const follow = host => {
  const tour = host.closest('.tour'), parts = [...tour?.querySelectorAll('[data-part]') || []], full = tour?.matches('.full')
  return () => {
    if (!parts.length) return +host.dataset.at || 0
    const middle = innerHeight * (innerWidth > 760 ? full ? .56 : .5 : full ? .36 : .68), shown = parts.map((part, i) => [i, part.getBoundingClientRect()]).filter(([, box]) => box.height)
    for (let n = shown.length - 1; n > 0; n--) {
      // The change happens while the top of the next part crosses the place where the text is read.
      const t = soft(ramp(middle + 190, middle - 190, shown[n][1].top))
      if (t) return shown[n - 1][0] + (shown[n][0] - shown[n - 1][0]) * t
    }
    return shown[0]?.[0] || 0
  }
}

const mount = async host => {
  const name = host.dataset.art, shapes = SHAPES[name], beside = host.matches('.top, .wide')
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  const [tools, models] = await Promise.all([import('./scene.js'), name === 'laptop' && import('./devices.js')])
  if (models) ({ computers } = models)
  host.prepend(canvas)
  const scene = await tools.createScene(canvas, true)
  if (!scene) return canvas.remove()
  canvas.addEventListener('webglcontextlost', () => { host.classList.remove('live'); canvas.remove() })
  const isDark = () => root.dataset.theme ? root.dataset.theme === 'dark' : night.matches
  const light = async () => {
    const file = new URL(`assets/alpine-${isDark() ? 'night' : 'day'}.avif`, import.meta.url)
    const image = await createImageBitmap(await (await fetch(file)).blob())
    scene.setPicture(image)
    image.close()
  }
  await light()
  if (models) scene.setDetails(await models.loadDetails())
  // Everything hangs a little above the floor, where the light is even.
  const lift = [0, name === 'laptop' ? 2.2 : 3, 0], slab = (place, ...rest) => scene.slab(add(place, lift), ...rest), wanted = follow(host)
  const aim = [0, 0], pointer = [0, 0], touch = [0, 0, 0], finger = [0, 0, 0]
  let begun = 0, last = 0, time = 0, frame = 0, near = false, at = wanted(), slow = 0, ratio = Math.min(devicePixelRatio, 1.5)
  let skipped = 0
  const step = now => {
    frame = 0
    // While blocks cover the whole page nobody sees it, so it is drawn now and then. Time runs on, so nothing pauses.
    const hidden = root.classList.contains('covered') && ++skipped % 4
    begun ||= now
    const span = now - (last || now), gap = Math.min(span, 50) / 1000, ease = 1 - Math.exp(-gap * 4)
    last = now; time += gap
    aim.forEach((n, i) => { pointer[i] += (n - pointer[i]) * ease })
    // Shapes change at a limited speed, so a quick scroll still shows the blocks travelling.
    const away = wanted() - at
    at += Math.sign(away) * Math.min(Math.abs(away) * (1 - Math.exp(-gap * 9)), gap * Math.max(1.15, Math.abs(away) * 1.6))
    if (Math.abs(away) < .0005) at += away
    const aspect = canvas.clientWidth / canvas.clientHeight, tall = !!host.closest('.full'), wide = canvas.clientWidth > 760 && (!beside || tall || aspect > 1.4), right = beside && wide
    // Large windows show it on the right, beside the text. Phones and upright tablets show it underneath. A stage has it in the middle.
    const [fit, low] = tall ? [.84, 1.05] : canvas.clientWidth > 600 ? [1.75, .5] : [1.18, .7]
    const close = CLOSE[name] || 3.1, zoom = !beside ? 3.15 * Math.min(1, aspect * 1.02) : wide ? close : 2.7 * close / 2.9
    const far = 10.4 * (beside ? Math.max(1, (wide ? tall ? 0 : 2.35 : fit) / aspect) : 1), half = far / zoom
    const x = right ? -aspect * half * (host.dataset.shift || .47) : 0, y = beside && !wide ? half * (1 - low * aspect) : 0
    finger.forEach((n, i) => { touch[i] += ((i === 2 ? n : n * half * (i ? -1 : aspect) + (i ? y : x)) - touch[i]) * (1 - Math.exp(-gap * 10)) })
    const state = { time, pointer, wide, scene, at, touch, lift, dark: isDark(), open: clamp((now - begun) / 1500) }
    if (!hidden) {
    scene.begin()
    if (shapes) arrange(slab, shapes, at, state); else arrangements[name](slab, state)
    scene.small()
    scene.draw({
      eye: [x, lift[1] + y, far], target: [x, lift[1] + y, 0], roll: 0, zoom, day: isDark() ? 0 : 1, ratio, time, middle: lift, wide: 4.6,
      lamps: [-3, 5, 4, 1.6, 4, 3, 3, 1.2, 0, 0, 5, .6], lampColours: [.75, .78, 1, .3, .75, .95, .9, .9, 1],
    })
    }
    host.classList.add('live')
    // Draw fewer pixels if this computer can't keep up.
    slow = span > 21 && span < 200 ? slow + 1 : Math.max(0, slow - .5)
    if (slow > 14 && ratio > 1) { ratio = Math.max(1, ratio * .85); slow = 0 }
    if (near && !document.hidden) frame = requestAnimationFrame(step)
  }
  const wake = () => { if (near && !document.hidden && !frame) { last = 0; frame = requestAnimationFrame(step) } }
  new IntersectionObserver(([entry]) => { near = entry.isIntersecting; wake() }).observe(host)
  addEventListener('visibilitychange', wake)
  addEventListener('pointermove', event => {
    if (event.pointerType === 'touch' || !near) return
    aim[0] = event.clientX / innerWidth * 2 - 1
    aim[1] = event.clientY / innerHeight * 2 - 1
    const box = canvas.getBoundingClientRect()
    finger[0] = (event.clientX - box.left) / box.width * 2 - 1
    finger[1] = (event.clientY - box.top) / box.height * 2 - 1
    finger[2] = Math.max(...finger.slice(0, 2).map(Math.abs)) < 1 ? 1 : 0
  }, { passive: true })
  addEventListener('themechange', light)
  night.addEventListener('change', light)
}

// Art further down the page is made when the visitor gets close to it.
if (root.classList.contains('solid')) {
  const soon = new IntersectionObserver(entries => {
    for (const { isIntersecting, target } of entries) if (isIntersecting) { soon.unobserve(target); mount(target).catch(() => {}) }
  }, { rootMargin: '90% 0px' })
  for (const host of document.querySelectorAll('[data-art]')) soon.observe(host)
}
