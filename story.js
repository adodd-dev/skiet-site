// A photo travels from a laptop to another computer in pieces.
// Scrolling closes the lid, breaks the transfer and lets it recover. No files are sent.
import { blend, colour, createScene, join, move, turn } from './scene.js'

const story = document.querySelector('#recovery')
const run = story.querySelector('.story-run')
const canvas = story.querySelector('canvas')
const steps = [...story.querySelectorAll('.steps li')]
const chapters = [...story.querySelectorAll('.chapters button')]
const calm = matchMedia('(prefers-reduced-motion: reduce)')
const night = matchMedia('(prefers-color-scheme: dark)')
const scene = createScene(canvas)

const COLUMNS = 10, ROWS = 6, COUNT = COLUMNS * ROWS
const FLIGHT = .38, BREAK = .72, END = 3.3
const PHOTO = [.35, .47, .305, .43] // the part of the hero photo that gets sent
const STOPS = [.3, 1.2, 2.2, END]   // where each step rests with reduced motion
const lines = {
  sending: 'Sending Alpine.mov to Desk-PC.',
  broken: "Lost connection to Desk-PC. Skiet will continue when it's back.",
  resumed: 'Connected to Desk-PC. Continuing from 15 GB.',
  checking: 'Checking Alpine.mov. One piece is being sent again.',
  complete: 'Sent Alpine.mov to Desk-PC. Every piece checked.',
}

const clamp = x => Math.min(1, Math.max(0, x))
const ease = (from, to, x) => { const t = clamp((x - from) / (to - from)); return t * t * (3 - 2 * t) }
const mix = (a, b, t) => a.map((n, i) => n + (b[i] - n) * t)
const random = n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x) }
const add = (a, b) => a.map((n, i) => n + b[i])

const laptop = { turn: turn([0, 1, 0], .44) }
const monitor = { turn: turn([0, 1, 0], -.32) }
const on = (device, offset) => add(device.place, move(offset, device.turn))

// Pieces fill the screen roughly from left to right.
const pieces = Array.from({ length: COUNT }, (_, i) => ({ column: i % COLUMNS, row: Math.floor(i / COLUMNS), seed: i + 1 }))
  .sort((a, b) => a.column + random(a.seed) * 3.4 - b.column - random(b.seed) * 3.4)
pieces.forEach((piece, k) => {
  piece.lost = k >= 30 && k < 37
  piece.arrives = k < 18 ? -1 : k < 30 ? .05 + (k - 18) * .05 : piece.lost ? .8 + (k - 30) * .04 : 2.02 + (k - 37) * .026
  piece.returns = 2.1 + (k - 30) * .04
  piece.spin = [random(piece.seed * 3) - .5, 1, random(piece.seed * 5) - .5]
  piece.lie = join(turn([0, 1, 0], random(piece.seed * 13) * 6), turn([1, 0, 0], -Math.PI / 2))
  piece.part = [PHOTO[0] + piece.column / COLUMNS * PHOTO[2], PHOTO[1] + piece.row / ROWS * PHOTO[3], PHOTO[2] / COLUMNS, PHOTO[3] / ROWS]
})
const damaged = pieces[24]

// Wide windows set the computers side by side. Tall ones put the monitor behind the laptop.
const wideShots = [
  [0, [.4, 2.7, 11.6], [0, 1.65, 0]],
  [.55, [0, 2.5, 11], [0, 1.6, 0]],
  [1.1, [-1.3, 1.75, 8.6], [-.7, 1, .2]],
  [1.5, [-2.4, 1.9, 8.8], [-.9, 1.1, 0]],
  [2.25, [1.4, 2.9, 11.2], [.2, 1.5, 0]],
  [2.75, [2.7, 2.7, 6.2], [3, 2.3, 0]],
  [END, [1.35, 2.55, 6.3], [3.45, 2.35, -.2]],
]
const tallShots = [
  [0, [.4, 3.6, 12], [0, 1.7, 0]],
  [.55, [0, 3.3, 11.6], [0, 1.6, 0]],
  [1.1, [-.7, 2.6, 10.4], [-.1, 1.3, .6]],
  [1.5, [-1.2, 2.8, 10.6], [-.1, 1.4, .5]],
  [2.25, [.9, 3.6, 11.8], [.1, 1.7, 0]],
  [2.75, [3.8, 3, 6.2], [1.3, 2.1, -1.5]],
  [END, [3.9, 2.7, 6], [1.4, 2.1, -1.6]],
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

const lidAt = q => -.3 + (Math.PI / 2 + .28) * (ease(.55, .82, q) - ease(1.42, 1.74, q))
const lid = (q, offset) => {
  const hinge = join(laptop.turn, turn([1, 0, 0], lidAt(q)))
  return [add(on(laptop, [0, .09, -1]), move(offset, hinge)), hinge]
}

const flight = (piece, u, q) => {
  const [from, facing] = lid(q < 1 ? Math.min(q, .55) : 1.8, [(piece.column - 4.5) * .29, 1 + (2.5 - piece.row) * .3, .08])
  const t = u * u * (3 - 2 * u)
  const high = add(mix(from, piece.end, .5), [0, 1.7 + random(piece.seed) * 1.5, 1 + random(piece.seed * 2) * 1.6])
  const place = mix(mix(from, high, t), mix(high, piece.end, t), t)
  const swing = turn(piece.spin, Math.sin(t * Math.PI) * 2.4 + t * Math.PI * 2)
  return { place, turn: join(blend(facing, monitor.turn, t), swing), size: .14 + .06 * t, glow: 0 }
}

const pose = (piece, q, time) => {
  if (piece.lost && q > BREAK && q < piece.returns) {
    const dropped = flight(piece, (BREAK - piece.arrives + FLIGHT) / FLIGHT, BREAK)
    const back = ease(piece.returns - .42, piece.returns, q)
    const fall = clamp((q - BREAK) / (.2 + random(piece.seed) * .16))
    const bounce = fall < .7 ? (fall / .7) ** 2 : 1 - .12 * Math.sin((fall - .7) / .3 * Math.PI)
    const floor = {
      place: [...mix(dropped.place, piece.rest, fall)],
      turn: blend(join(dropped.turn, turn(piece.spin, fall * 4 * (1 - fall))), piece.lie, ease(.35, 1, fall)),
    }
    floor.place[1] = dropped.place[1] + (piece.rest[1] - dropped.place[1]) * bounce
    if (!back) return { ...floor, size: dropped.size, glow: ease(0, .5, fall) * .9 }
    const high = add(mix(piece.rest, piece.end, .5), [0, 2.4, 1])
    return {
      place: mix(mix(piece.rest, high, back), mix(high, piece.end, back), back),
      turn: join(blend(piece.lie, monitor.turn, back), turn(piece.spin, Math.sin(back * Math.PI) * 2)),
      size: dropped.size + (.2 - dropped.size) * back,
      glow: .9 * (1 - ease(0, .6, back)),
    }
  }
  const u = (q - piece.arrives + FLIGHT) / FLIGHT
  if (u <= 0) return null
  if (u < 1) {
    const now = flight(piece, u, q)
    now.place[1] += Math.sin(time * 1.6 + piece.seed) * .06 * Math.sin(u * Math.PI)
    return now
  }
  const sealed = ease(2.95, 3.1, q)
  const settled = { place: add(piece.end, move([0, 0, -.03 * sealed], monitor.turn)), turn: monitor.turn, size: .2 + .0095 * sealed, round: 1 - sealed, glow: 0 }
  if (piece === damaged && q > 2.62 && q < 2.96) {
    const out = Math.sin(ease(2.62, 2.96, q) * Math.PI)
    settled.place = add(piece.end, move([0, 0, out * 1.5], monitor.turn))
    settled.turn = join(monitor.turn, turn([.25, 1, 0], ease(2.66, 2.92, q) * Math.PI * 4))
    settled.glow = ease(2.6, 2.68, q) * (1 - ease(2.78, 2.84, q))
  }
  return settled
}
const arrived = q => pieces.filter(piece => (piece.lost ? piece.returns : piece.arrives) <= q).length - (q >= 2.62 && q < 2.96)

// Where the camera stands, by scroll position
const camera = q => {
  let i = 0
  while (i < shots.length - 2 && q > shots[i + 1][0]) i++
  const t = ease(shots[i][0], shots[i + 1][0], q)
  return [mix(shots[i][1], shots[i + 1][1], t), mix(shots[i][2], shots[i + 1][2], t)]
}

const isDark = () => document.documentElement.dataset.theme ? document.documentElement.dataset.theme === 'dark' : night.matches
const paint = {
  metal: [colour(0xa9b1c2), colour(0x777f92)], keys: [colour(0x3a4152), colour(0x12151d)],
  frame: [colour(0x1c212d), colour(0x10131b)], screen: colour(0x05070c), edge: colour(0x7868f5),
}
const pointer = [0, 0], lean = [0, 0]

const draw = (q, time) => {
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
    const now = pose(piece, q, time)
    if (now) scene.box(now.place, now.turn, [now.size, now.size, now.size * .24 * (now.round ?? 1) + .004], now.size * .1 * (now.round ?? 1), paint.edge, piece.part, now.glow)
  }
  const [eye, target] = camera(q), wide = canvas.clientWidth / canvas.clientHeight
  scene.draw({
    eye: add(eye, [lean[0] * .7, lean[1] * -.35, 0]), target, day,
    zoom: tall ? wide * 2.75 : Math.min(2.05, wide * 1.5), shift: [0, tall ? -.12 : -.17],
  })
}

const amount = story.querySelector('#amount'), percent = story.querySelector('#percent'), say = story.querySelector('#say')
let phase, count = -1, step = -1
const report = q => {
  const nextCount = arrived(q)
  const nextPhase = q < BREAK ? 'sending' : q < 1.74 ? 'broken' : q < 2.62 ? 'resumed' : q < 2.96 ? 'checking' : 'complete'
  const nextStep = q < .66 ? 0 : q < 1.5 ? 1 : q < 2.56 ? 2 : 3
  if (nextCount !== count) {
    count = nextCount
    amount.textContent = `${count / 2} GB of 30 GB saved`
    percent.textContent = `${Math.floor(count / COUNT * 100)}%`
    run.style.setProperty('--saved', count / COUNT)
  }
  if (nextPhase !== phase) {
    phase = nextPhase
    run.dataset.phase = phase
    say.textContent = lines[phase]
  }
  if (nextStep !== step) {
    step = nextStep
    steps.forEach((item, i) => {
      item.classList.toggle('on', i === step)
      item.classList.toggle('past', i < step)
    })
    chapters.forEach((button, i) => i === step ? button.setAttribute('aria-current', 'step') : button.removeAttribute('aria-current'))
  }
}

let now = 0, frame = 0, near = false, last = 0, stirred = 0
const goal = () => {
  const box = run.getBoundingClientRect()
  return clamp(-box.top / (box.height - innerHeight)) * END
}
const tick = time => {
  const aim = goal(), gap = Math.min(time - last, 50)
  last = time
  if (calm.matches) now = STOPS[Math.min(3, Math.floor(aim / END * 4))]
  else {
    // Ease towards the scroll position so a mouse wheel moves the scene smoothly.
    const follow = 1 - Math.exp(-gap / 110)
    now += (aim - now) * follow
    if (Math.abs(aim - now) < .0004) now = aim
    lean[0] += (pointer[0] - lean[0]) * follow * .6
    lean[1] += (pointer[1] - lean[1]) * follow * .6
  }
  report(now)
  if (scene) draw(now, calm.matches ? 0 : time / 1000)
  // Rest a few seconds after the last movement, so nothing runs forever.
  const busy = !calm.matches && (now !== aim || time - stirred < 4000)
  frame = near && busy ? requestAnimationFrame(tick) : 0
}
const wake = () => {
  stirred = performance.now()
  if (near && !frame) { last = stirred; frame = requestAnimationFrame(tick) }
}

chapters.forEach((button, i) => button.addEventListener('click', () => {
  const box = run.getBoundingClientRect()
  scrollTo({
    top: scrollY + box.top + STOPS[i] / END * (box.height - innerHeight),
    behavior: calm.matches ? 'auto' : 'smooth',
  })
}))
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
canvas.addEventListener('webglcontextlost', () => story.classList.remove('solid'))
now = goal()
report(now)
