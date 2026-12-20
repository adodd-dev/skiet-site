// A photo travels from a laptop to another computer in pieces.
// Everything follows one number, q, which runs evenly with the scroll. No files are sent.
import { blend, colour, createScene, join, move, turn } from './scene.js'

const story = document.querySelector('#recovery')
const run = story.querySelector('.story-run')
const canvas = story.querySelector('canvas')
const steps = [...story.querySelectorAll('.steps li')]
const amount = story.querySelector('#amount'), percent = story.querySelector('#percent')
const [sent, saved] = story.querySelectorAll('.meter i')
const calm = matchMedia('(prefers-reduced-motion: reduce)')
const night = matchMedia('(prefers-color-scheme: dark)')
let scene = createScene(canvas)

const COLUMNS = 10, ROWS = 6, COUNT = COLUMNS * ROWS, HALF = COUNT / 2
const PHOTO = [.35, .47, .305, .43] // the part of the hero photo that gets sent
const BREAK = 1      // the lid closes and the connection goes
const RESUME = 1.72  // the first missing piece lands
const REPAIR = [2.74, 3.16] // the last piece fails its check and is sent again
const END = 3.6
const FLIGHT = .42, RETURN = .32
const STEPS = [.95, 1.6, 2.7] // where the text changes
const STOPS = [.5, 1.2, 2.2, 3.5] // the four still pictures shown with reduced motion

const clamp = x => Math.min(1, Math.max(0, x))
const ramp = (from, to, x) => clamp((x - from) / (to - from))
// Nearly even movement, with a little give at both ends.
const soft = t => t * .55 + t * t * (3 - 2 * t) * .45
const mix = (a, b, t) => a.map((n, i) => n + (b[i] - n) * t)
const random = n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x) }
const add = (a, b) => a.map((n, i) => n + b[i])

const laptop = { turn: turn([0, 1, 0], .44) }
const monitor = { turn: turn([0, 1, 0], -.32) }
const on = (device, offset) => add(device.place, move(offset, device.turn))

// Pieces fill the screen roughly from left to right, one after another at an even pace.
const pieces = Array.from({ length: COUNT }, (_, i) => ({ column: i % COLUMNS, row: Math.floor(i / COLUMNS), seed: i + 1 }))
  .sort((a, b) => a.column + random(a.seed) * 3.4 - b.column - random(b.seed) * 3.4)
pieces.forEach((piece, k) => {
  piece.first = k < 39 ? (k + 1) / HALF : Infinity
  piece.lost = k >= HALF && k < 39
  piece.lands = k < HALF ? piece.first : RESUME + (k - HALF) / (HALF - 1)
  piece.time = k < HALF ? FLIGHT : RETURN
  piece.spin = [random(piece.seed * 3) - .5, 1, random(piece.seed * 5) - .5]
  piece.lie = join(turn([0, 1, 0], random(piece.seed * 13) * 6), turn([1, 0, 0], -Math.PI / 2))
  piece.part = [PHOTO[0] + piece.column / COLUMNS * PHOTO[2], PHOTO[1] + piece.row / ROWS * PHOTO[3], PHOTO[2] / COLUMNS, PHOTO[3] / ROWS]
})
const damaged = pieces[COUNT - 1]

// Where the camera stands and looks. It keeps moving from before the section arrives until after it leaves.
const wideShots = [
  [-.85, [-2.4, 4.8, 14.6], [0, 1.1, 0]],
  [0, [-.5, 3.1, 12], [0, 1.65, 0]],
  [.6, [.3, 2.6, 11], [.1, 1.65, 0]],
  [1.08, [-1.3, 2, 9.2], [-.6, 1.15, .1]],
  [1.5, [-2.5, 2, 9], [-.8, 1.15, 0]],
  [2.1, [-.5, 2.7, 10.6], [.1, 1.5, 0]],
  [2.7, [2.2, 2.8, 8], [2.2, 2.2, 0]],
  [3.16, [1.7, 2.6, 7.1], [2.75, 2.25, -.1]],
  [END, [1.2, 2.5, 6.7], [2.9, 2.25, -.2]],
  [END + .85, [.2, 3.2, 8.4], [2.6, 2.1, -.2]],
]
const tallShots = [
  [-.85, [-1.8, 5.4, 15], [0, 1.2, 0]],
  [0, [-.4, 3.9, 12.6], [0, 1.7, 0]],
  [.6, [.2, 3.4, 11.8], [0, 1.65, 0]],
  [1.08, [-.7, 2.7, 10.4], [-.1, 1.3, .6]],
  [1.5, [-1.3, 2.8, 10.4], [-.1, 1.35, .5]],
  [2.1, [.2, 3.5, 11.6], [.1, 1.65, 0]],
  [2.7, [3.2, 3.1, 7.4], [1.2, 2.1, -1.3]],
  [3.16, [3.8, 2.8, 6.2], [1.35, 2.1, -1.5]],
  [END, [3.9, 2.7, 6], [1.4, 2.1, -1.6]],
  [END + .85, [3.4, 3.3, 8], [1.2, 1.9, -1.4]],
]
let shots, tall
const arrange = () => {
  const narrow = canvas.clientWidth < canvas.clientHeight
  if (tall === narrow) return
  tall = narrow
  shots = tall ? tallShots : wideShots
  laptop.place = tall ? [-1.5, .07, 2.2] : [-3.75, .07, .7]
  monitor.place = tall ? [1.3, 2.5, -1.6] : [3.5, 2.5, -.2]
  for (const piece of pieces) {
    piece.end = on(monitor, [(piece.column - 4.5) * .418, (2.5 - piece.row) * .418, .12])
    piece.rest = [(tall ? -.6 : -1.7) + random(piece.seed * 7) * (tall ? 2.8 : 3.2), .05, (tall ? 1.4 : .4) + random(piece.seed * 11) * 2]
  }
}

// A curve through every shot, so the camera never stops or changes direction suddenly.
const speed = (i, part) => {
  const before = shots[Math.max(0, i - 1)], after = shots[Math.min(shots.length - 1, i + 1)]
  return after[part].map((n, axis) => (n - before[part][axis]) / (after[0] - before[0]))
}
const camera = q => {
  let i = 0
  while (i < shots.length - 2 && q > shots[i + 1][0]) i++
  const [from, to] = [shots[i], shots[i + 1]], gap = to[0] - from[0], t = ramp(from[0], to[0], q)
  const a = (1 + 2 * t) * (1 - t) ** 2, b = t * (1 - t) ** 2 * gap, c = t * t * (3 - 2 * t), d = t * t * (t - 1) * gap
  return [1, 2].map(part => {
    const leaving = speed(i, part), arriving = speed(i + 1, part)
    return from[part].map((n, axis) => n * a + leaving[axis] * b + to[part][axis] * c + arriving[axis] * d)
  })
}

const lidAt = q => -.3 + (Math.PI / 2 + .28) * (soft(ramp(.84, 1.02, q)) - soft(ramp(1.28, 1.52, q)))
const lid = (q, offset) => {
  const hinge = join(laptop.turn, turn([1, 0, 0], lidAt(q)))
  return [add(on(laptop, [0, .09, -1]), move(offset, hinge)), hinge]
}

const arc = (from, high, to, t) => mix(mix(from, high, t), mix(high, to, t), t)
const flight = (piece, start, u) => {
  const [from, facing] = lid(start, [(piece.column - 4.5) * .29, 1 + (2.5 - piece.row) * .3, .08])
  const t = soft(u), high = add(mix(from, piece.end, .5), [0, 1.7 + random(piece.seed) * 1.5, 1 + random(piece.seed * 2) * 1.6])
  const swing = turn(piece.spin, Math.sin(t * Math.PI) * 2.4 + t * Math.PI * 2)
  return { place: arc(from, high, piece.end, t), turn: join(blend(facing, monitor.turn, t), swing), size: .14 + .06 * t, glow: 0 }
}
const fallen = (piece, q) => ramp(BREAK, BREAK + .2 + random(piece.seed) * .16, q)
const airborne = (piece, q) => piece.lost && q < BREAK
  ? clamp((q - piece.first) / FLIGHT + 1)
  : clamp((q - piece.lands) / piece.time + 1)

const pose = (piece, q, sway) => {
  const u = airborne(piece, q)
  if (piece.lost && q >= BREAK && u < 1) {
    const dropped = flight(piece, piece.first - FLIGHT, airborne(piece, BREAK - 1e-6))
    const fall = fallen(piece, q)
    const bounce = fall < .7 ? (fall / .7) ** 2 : 1 - .12 * Math.sin((fall - .7) / .3 * Math.PI)
    const floor = mix(dropped.place, piece.rest, fall)
    floor[1] = dropped.place[1] + (piece.rest[1] - dropped.place[1]) * bounce
    const tumble = blend(join(dropped.turn, turn(piece.spin, fall * 4 * (1 - fall))), piece.lie, soft(ramp(.35, 1, fall)))
    const t = soft(u), high = add(mix(piece.rest, piece.end, .5), [0, 2.4, 1])
    return {
      place: u ? arc(piece.rest, high, piece.end, t) : floor,
      turn: u ? join(blend(piece.lie, monitor.turn, t), turn(piece.spin, Math.sin(t * Math.PI) * 2)) : tumble,
      size: dropped.size + (.2 - dropped.size) * t,
      glow: .9 * ramp(0, .5, fall) * (1 - ramp(0, .6, u)),
    }
  }
  if (u <= 0) return null
  if (u < 1) {
    const now = flight(piece, piece.lost ? piece.first - FLIGHT : piece.lands - piece.time, u)
    now.place[1] += Math.sin(sway.time * 1.6 + piece.seed) * .07 * sway.size * Math.sin(u * Math.PI)
    return now
  }
  const sealed = ramp(REPAIR[1], REPAIR[1] + .2, q)
  const settled = { place: add(piece.end, move([0, 0, -.03 * sealed], monitor.turn)), turn: monitor.turn, size: .2 + .0095 * sealed, round: 1 - sealed, glow: 0 }
  if (piece === damaged && q < REPAIR[1]) {
    const t = ramp(...REPAIR, q), out = Math.sin(t * Math.PI)
    settled.place = add(piece.end, move([0, 0, out * 1.5], monitor.turn))
    settled.turn = join(monitor.turn, turn([.25, 1, 0], soft(t) * Math.PI * 4))
    settled.glow = ramp(piece.lands, piece.lands + .04, q) * (1 - ramp(.4, .6, t))
  }
  return settled
}

const isDark = () => document.documentElement.dataset.theme ? document.documentElement.dataset.theme === 'dark' : night.matches
const paint = {
  metal: [colour(0xa9b1c2), colour(0x777f92)], keys: [colour(0x3a4152), colour(0x12151d)],
  frame: [colour(0x1c212d), colour(0x10131b)], screen: colour(0x05070c), edge: colour(0x7868f5),
}
const pointer = [0, 0], lean = [0, 0]

const draw = (q, sway) => {
  arrange()
  const day = isDark() ? 0 : 1, metal = paint.metal[1 - day], keys = paint.keys[1 - day], frame = paint.frame[1 - day]
  scene.begin()
  scene.box(laptop.place, laptop.turn, [1.56, .065, 1.06], .05, metal)
  scene.box(on(laptop, [0, .058, -.32]), laptop.turn, [1.34, .02, .5], .02, keys)
  scene.box(on(laptop, [0, .06, .62]), laptop.turn, [.5, .012, .28], .01, mix(metal, keys, .18))
  scene.box(...lid(q, [0, 1, 0]), [1.56, 1.02, .05], .045, metal)
  scene.box(...lid(q, [0, 1, .045]), [1.48, .94, .012], .01, paint.screen)
  if (lidAt(q) < 1) scene.box(...lid(q, [0, 1, .056]), [1.45, .91, .006], .005, paint.screen, PHOTO)
  scene.box(monitor.place, monitor.turn, [2.2, 1.35, .08], .06, frame)
  scene.box(on(monitor, [0, 0, .074]), monitor.turn, [2.11, 1.27, .012], .01, paint.screen)
  scene.box(on(monitor, [0, -1.55, -.2]), monitor.turn, [.26, .95, .06], .05, metal)
  scene.box(on(monitor, [0, -2.45, 0]), monitor.turn, [.85, .05, .55], .045, metal)
  for (const piece of pieces) {
    const now = pose(piece, q, sway)
    if (now) scene.box(now.place, now.turn, [now.size, now.size, now.size * .24 * (now.round ?? 1) + .004], now.size * .1 * (now.round ?? 1), paint.edge, piece.part, now.glow)
  }
  const [eye, target] = camera(q), wide = canvas.clientWidth / canvas.clientHeight
  const drift = [Math.sin(sway.time * .45) * .16 * sway.size, Math.sin(sway.time * .6) * .07 * sway.size, 0]
  scene.draw({
    eye: add(add(eye, drift), [lean[0] * .7, lean[1] * -.35, 0]), target, day,
    zoom: tall ? wide * 2.75 : Math.min(2.05, wide * 1.5), shift: [0, tall ? -.12 : -.16],
  })
}

// How much has been saved, from 0 to 1. It only holds still while the laptop is asleep.
const savedAt = q => {
  const pace = 1 / (HALF - 1)
  const first = ramp(0, BREAK, q) * HALF
  const second = ramp(RESUME - pace, damaged.lands - pace, q) * (HALF - 1)
  return (first + second + ramp(...REPAIR, q)) / COUNT
}
// How much is still in the air. It drains away when the connection goes.
const sendingAt = q => pieces.reduce((sum, piece) => {
  const u = airborne(piece, q)
  if (u < 1 && piece.lost && q >= BREAK) return sum + Math.max(u, airborne(piece, BREAK - 1e-6) * (1 - fallen(piece, q)))
  return u < 1 ? sum + u : sum
}, 0) / COUNT

const put = (element, text) => { if (element.textContent !== text) element.textContent = text }
const report = q => {
  const done = savedAt(q)
  put(percent, `${Math.floor(done * 100 + 1e-6)}%`)
  put(amount, (Math.floor(done * 300 + 1e-6) / 10).toFixed(1))
  saved.style.clipPath = `inset(0 ${(100 - done * 100).toFixed(3)}% 0 0)`
  sent.style.clipPath = `inset(0 ${Math.max(0, 100 - (done + sendingAt(q)) * 100).toFixed(3)}% 0 0)`
  sent.classList.toggle('lost', q >= BREAK && q < RESUME - RETURN)
  if (!scene) return
  steps.forEach((step, i) => {
    const enter = i ? soft(ramp(STEPS[i - 1], STEPS[i - 1] + .14, q)) : 1
    const leave = i < 3 ? soft(ramp(STEPS[i] - .14, STEPS[i], q)) : 0
    step.style.opacity = enter * (1 - leave)
    step.style.transform = `translateY(${((1 - enter) * 40 - leave * 14).toFixed(2)}px)`
  })
}

let now = 0, pace = 0, frame = 0, near = false, last = 0, stirred = 0
const sway = { time: 0, size: 0 }
const goal = () => {
  const box = run.getBoundingClientRect()
  const q = -box.top / (box.height - innerHeight) * END
  return Math.min(END + .85, Math.max(-.85, q))
}
const tick = time => {
  const aim = goal(), gap = Math.max(.001, Math.min(time - last, 50) / 1000)
  last = time
  if (calm.matches) now = STOPS[Math.min(3, Math.max(0, Math.floor(aim / END * 4)))]
  else {
    // A spring without bounce. It turns the steps of a mouse wheel into one steady glide.
    const pull = 2 / .2, x = pull * gap, fade = 1 / (1 + x + .48 * x * x + .235 * x ** 3)
    const apart = now - aim, push = (pace + pull * apart) * gap
    pace = (pace - pull * push) * fade
    now = aim + (apart + push) * fade
    if (Math.abs(aim - now) < .0002 && Math.abs(pace) < .0005) { now = aim; pace = 0 }
    const follow = 1 - Math.exp(-gap * 6)
    lean[0] += (pointer[0] - lean[0]) * follow
    lean[1] += (pointer[1] - lean[1]) * follow
    // The scene keeps breathing for a few seconds, then comes to rest gently.
    sway.time += gap
    sway.size += ((time - stirred < 3000) - sway.size) * (1 - Math.exp(-gap * 1.6))
  }
  report(now)
  if (scene) draw(now, sway)
  const busy = !calm.matches && (now !== aim || sway.size > .004)
  frame = near && busy ? requestAnimationFrame(tick) : 0
}
const wake = () => {
  stirred = performance.now()
  if (near && !frame) { last = stirred; frame = requestAnimationFrame(tick) }
}

if (scene) story.classList.add('solid')
let loaded
const photo = async () => {
  const url = `assets/${isDark() ? 'dusk' : 'dawn'}.webp`
  if (!scene || loaded === url) return
  loaded = url
  await scene.setPicture(url)
  wake()
}
new IntersectionObserver(([entry]) => {
  near = entry.isIntersecting
  if (near) { photo(); wake() }
}, { rootMargin: '60% 0px' }).observe(run)
addEventListener('scroll', wake, { passive: true })
addEventListener('resize', wake, { passive: true })
const repaint = () => { if (near) photo(); wake() }
addEventListener('themechange', repaint)
night.addEventListener('change', repaint)
canvas.parentElement.addEventListener('pointermove', event => {
  if (event.pointerType === 'touch') return
  pointer[0] = event.clientX / innerWidth * 2 - 1
  pointer[1] = event.clientY / innerHeight * 2 - 1
  wake()
}, { passive: true })
canvas.addEventListener('webglcontextlost', () => {
  scene = null
  story.classList.remove('solid')
  for (const step of steps) step.removeAttribute('style')
})
now = goal()
report(now)
