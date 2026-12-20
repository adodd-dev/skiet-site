// A picture travels from a laptop to another computer in pieces, and survives a lost connection.
// One number, q, follows the scroll and decides where everything is. No files are sent.
const root = document.documentElement
const story = document.querySelector('#recovery')
const run = story.querySelector('.story-run')
const view = story.querySelector('.story-view')
const canvas = story.querySelector('canvas')
const title = story.querySelector('h2')
const steps = [...story.querySelectorAll('.steps li')]
const hud = story.querySelector('.hud')
const amount = story.querySelector('#amount'), percent = story.querySelector('#percent')
const [sent, saved] = story.querySelectorAll('.meter i')
const night = matchMedia('(prefers-color-scheme: dark)')

const COLUMNS = 16, ROWS = 9, COUNT = COLUMNS * ROWS, HALF = COUNT / 2
const FLIGHT = .34
const START = .26           // the first piece leaves the laptop
const BREAK = 1.5           // the lid closes and the connection goes
const BACK = [2.04, 2.24]   // the connection grows back
const RESUME = 2.44         // the first missing piece lands
const LAST = RESUME + BREAK - START - FLIGHT // the last piece lands, but fails its check
const REPAIR = [LAST + .04, LAST + .36] // it is sent again
const DIVE = LAST + .34     // the camera heads into the finished picture
const END = DIVE + .66
const TEXT = [.5, 1.46, 2.1, LAST - .06, DIVE + .34] // when each step appears, and when the last one leaves

const clamp = x => Math.min(1, Math.max(0, x))
const ramp = (from, to, x) => clamp((x - from) / (to - from))
const soft = t => t * t * (3 - 2 * t)
const mix = (a, b, t) => a.map((n, i) => n + (b[i] - n) * t)
const add = (a, b) => a.map((n, i) => n + b[i])
const random = n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x) }
const colour = hex => [16, 8, 0].map(shift => ((hex >> shift & 255) / 255) ** 2.2)

let scene, turn, join, move, blend
const X = [1, 0, 0], Y = [0, 1, 0]
const LID = [1.6, .955], SCREEN = [1.52, .855], PANEL = [2.4, 1.35], CELL = PANEL[0] / COLUMNS
const laptop = {}, monitor = {}, desk = { feet: new Float32Array(12), forms: new Float32Array(12) }
const on = (device, offset) => add(device.place, move(offset, device.turn))

// Pieces go roughly from left to right, at an even pace.
const pieces = Array.from({ length: COUNT }, (_, i) => ({ column: i % COLUMNS, row: Math.floor(i / COLUMNS), seed: i + 1 }))
  .sort((a, b) => a.column + random(a.seed) * 4.5 - b.column - random(b.seed) * 4.5)
const PACE = (BREAK - START - FLIGHT) / (HALF - 1) // the same before and after the break
pieces.forEach((piece, k) => {
  piece.lands = k < HALF ? START + FLIGHT + k * PACE : RESUME + (k - HALF) * PACE
  const first = START + FLIGHT + k * PACE
  piece.lost = k >= HALF && first - FLIGHT < BREAK - .03 ? first : 0 // in the air when the lid closes
  piece.spin = [random(piece.seed * 3) * 2 - 1, 1.2, random(piece.seed * 5) - .5]
  piece.swirl = random(piece.seed * 17) * Math.PI * 2
  piece.part = [piece.column / COLUMNS, piece.row / ROWS, 1 / COLUMNS, 1 / ROWS]
  piece.at = [piece.column - (COLUMNS - 1) / 2, (ROWS - 1) / 2 - piece.row]
})
const damaged = pieces[COUNT - 1]

// The lid: about -.3 is open, a right angle is shut.
const lidAt = q => -.3 + (Math.PI / 2 + .285) * (soft(ramp(BREAK - .2, BREAK + .03, q)) - soft(ramp(1.84, 2.1, q)))
const lid = (q, offset) => {
  const hinge = join(laptop.turn, turn(X, lidAt(q)))
  return [add(on(laptop, [0, .1, -1.02]), move(offset, hinge)), hinge]
}

// The camera orbits a point. Distance is kept as a logarithm, so going closer feels as even as going away.
let shots, tall, zoom, aspect
const cover = half => Math.log(Math.min(half[0] * zoom / aspect, half[1] * zoom) * .93)
const facing = (place, rotation, half) => {
  const [x, y, z] = move([0, 0, 1], rotation)
  return [...place, Math.atan2(x, z), Math.asin(y), cover(half)]
}
const arrange = () => {
  const now = canvas.clientWidth / canvas.clientHeight
  if (now === aspect) return
  aspect = now
  tall = aspect < .95
  zoom = tall ? 1.55 : 2.15
  laptop.place = tall ? [-1.15, .07, 2.3] : [-3.05, .07, .95]
  laptop.turn = turn(Y, tall ? .2 : .34)
  monitor.place = tall ? [.75, 1.98, -1.3] : [2.75, 1.98, -.35]
  monitor.turn = turn(Y, tall ? -.12 : -.27)
  const [screen, hinge] = lid(0, [0, LID[1], .05])
  const inside = facing(screen, hinge, SCREEN), outside = facing(on(monitor, [0, 0, .08]), monitor.turn, PANEL)
  const far = Math.max(1, 1.75 / aspect)
  const shot = (q, target, yaw, pitch, distance) => [q, ...target, yaw, pitch, Math.log(distance * far)]
  shots = tall ? [
    [0, ...inside],
    [.16, ...inside.slice(0, 5), inside[5] + .12],
    shot(.95, [-.1, 2.2, 0], .1, .16, 4.3),
    shot(1.46, [-.5, 1.8, .9], .3, .2, 3.6),
    shot(1.95, [-.6, 1.7, 1], .42, .22, 3.5),
    shot(2.6, [.1, 2.2, 0], .05, .15, 4.2),
    shot(LAST, [.5, 2.3, -.8], -.22, .08, 3.1),
    [DIVE, ...outside.slice(0, 5), outside[5] + .7],
    [END, ...outside],
  ] : [
    [0, ...inside],
    [.14, ...inside.slice(0, 5), inside[5] + .1],
    shot(.9, [-.1, 1.78, 0], .12, .1, 9.2),
    shot(1.46, [-1, 1.3, .4], .34, .15, 7.8),
    shot(1.95, [-1.2, 1.15, .5], .5, .18, 7.5),
    shot(2.6, [.15, 1.7, 0], -.04, .1, 9),
    shot(LAST, [1.5, 2.35, -.2], -.4, .06, 7),
    [DIVE, ...outside.slice(0, 5), outside[5] + .62],
    [END, ...outside],
  ]
  const overhead = tall ? [0, 4.3, 1.9] : [-.1, 4.5, 1.9]
  laptop.gate = lid(0, [0, LID[1] + .1, .1])[0]
  monitor.gate = on(monitor, [0, 0, .16])
  desk.over = overhead
  for (const piece of pieces) {
    piece.end = on(monitor, [piece.at[0] * CELL * 2, piece.at[1] * CELL * 2, .1])
    piece.rest = [(tall ? -.75 : -1.5) + random(piece.seed * 7) * (tall ? 2.4 : 3.3), .03, (tall ? 1.1 : .5) + random(piece.seed * 11) * 2.3]
    piece.lie = join(turn(Y, random(piece.seed * 13) * 6), turn(X, -Math.PI / 2))
  }
  desk.feet.set([laptop.place[0], laptop.place[2], tall ? .2 : .34, 0, monitor.place[0], monitor.place[2], tall ? -.12 : -.27, 0, monitor.place[0], monitor.place[2] - .1, tall ? -.12 : -.27, 0])
  desk.forms.set([1.6, 1.08, .42, .86, .84, .55, .3, .8, 2.3, .5, 1.5, .42])
}
// A curve through the shots that never overshoots one.
const camera = q => {
  let i = 0
  while (i < shots.length - 2 && q > shots[i + 1][0]) i++
  const from = shots[i], to = shots[i + 1], gap = to[0] - from[0], t = ramp(from[0], to[0], q)
  const slope = (k, part) => {
    if (k < 1 || k > shots.length - 2) return 0
    const before = (shots[k][part] - shots[k - 1][part]) / (shots[k][0] - shots[k - 1][0])
    const after = (shots[k + 1][part] - shots[k][part]) / (shots[k + 1][0] - shots[k][0])
    return before * after <= 0 ? 0 : 2 * before * after / (before + after)
  }
  return [1, 2, 3, 4, 5, 6].map(part => (1 + 2 * t) * (1 - t) ** 2 * from[part] + t * (1 - t) ** 2 * gap * slope(i, part)
    + t * t * (3 - 2 * t) * to[part] + t * t * (t - 1) * gap * slope(i + 1, part))
}

const path = t => mix(mix(laptop.gate, desk.over, t), mix(desk.over, monitor.gate, t), t)
// Pieces peel off the laptop, gather around the connection and fan out onto the monitor.
const flight = (piece, start, u, time) => {
  const t = soft(u) * .75 + u * .25, middle = Math.sin(t * Math.PI)
  const [from, face] = lid(Math.min(start, BREAK - .2), [piece.at[0] * SCREEN[0] / COLUMNS * 2, LID[1] + piece.at[1] * SCREEN[1] / ROWS * 2, .075])
  const angle = piece.swirl + t * 5 + time * .5, reach = (.16 + random(piece.seed * 19) * .34) * middle
  const leave = (1 - t) ** 3, arrive = t ** 3, centre = path(t)
  return {
    place: centre.map((n, i) => n + (from[i] - laptop.gate[i]) * leave + (piece.end[i] - monitor.gate[i]) * arrive + [Math.cos(angle) * .4, Math.cos(angle), Math.sin(angle)][i] * reach),
    turn: join(blend(face, monitor.turn, t), turn(piece.spin, soft(t) * Math.PI * 2)),
    size: (SCREEN[0] / COLUMNS * (1 - t) + CELL * t) * (1 - .28 * middle), light: .16 * middle, red: 0,
  }
}
const fallen = (piece, q) => ramp(BREAK, BREAK + .26 + random(piece.seed) * .14, q)
const pose = (piece, q, time) => {
  if (piece.lost && q >= BREAK && q < RESUME) {
    const away = soft(ramp(BACK[0] + random(piece.seed) * .1, BACK[1] + random(piece.seed) * .16, q))
    if (away === 1) return null
    const start = piece.lost - FLIGHT, from = flight(piece, start, (BREAK - start) / FLIGHT, 0), fall = fallen(piece, q)
    const drop = fall < .62 ? 1 - (fall / .62) ** 2 : .13 * Math.sin((fall - .62) / .38 * Math.PI) * (1 - fall * .4)
    const place = mix(from.place, piece.rest, 1 - (1 - fall) ** 1.6)
    place[1] = piece.rest[1] + (from.place[1] - piece.rest[1]) * drop
    return {
      place, turn: blend(join(from.turn, turn(piece.spin, fall * 5 * (1 - fall))), piece.lie, soft(ramp(.3, .9, fall))),
      size: from.size * (1 - away), light: 0, red: .55 * soft(ramp(0, .4, fall)) * (1 - ramp(.6, 1, fall) * .45), down: fall * (1 - away),
    }
  }
  const lost = piece.lost && q < BREAK
  const u = lost ? (q - piece.lost) / FLIGHT + 1 : (q - piece.lands) / FLIGHT + 1
  if (u <= 0) return null
  if (u < 1) return flight(piece, (lost ? piece.lost : piece.lands) - FLIGHT, u, time)
  const flash = 1 - ramp(0, .16, q - piece.lands)
  const now = { place: piece.end, turn: monitor.turn, size: CELL * .965, light: .3 * flash * flash, red: 0 }
  if (piece === damaged) {
    const t = ramp(...REPAIR, q), out = Math.sin(soft(t) * Math.PI)
    now.place = add(piece.end, move([0, 0, out * 1.25], monitor.turn))
    now.turn = join(monitor.turn, turn([.3, 1, .1], soft(t) * Math.PI * 4))
    now.size *= 1 + out * .9
    now.red = .6 * ramp(LAST, LAST + .03, q) * (1 - ramp(.4, .62, t))
  }
  return now
}

const isDark = () => root.dataset.theme ? root.dataset.theme === 'dark' : night.matches
const paint = {
  metal: [colour(0xc9d0db), colour(0x8f97a8)], well: [colour(0x8e98a8), colour(0x2b303c)], keys: [colour(0x2c3340), colour(0x0c0e14)],
  frame: colour(0x0b0d12), screen: colour(0x05070c), glass: colour(0x9fb4ff),
}
const pointer = [0, 0], lean = [0, 0]
let ratio = Math.min(devicePixelRatio, 1.5), slow = 0

const draw = (q, time) => {
  arrange()
  const day = isDark() ? 0 : 1, metal = paint.metal[1 - day], well = paint.well[1 - day], keys = paint.keys[1 - day]
  scene.begin()
  scene.box(laptop.place, laptop.turn, [1.6, .06, 1.08], .05, metal, -.34)
  scene.box(on(laptop, [0, .0615, -.34]), laptop.turn, [1.38, .004, .52], .004, well, .6)
  scene.box(on(laptop, [0, .0615, .6]), laptop.turn, [.52, .003, .3], .003, mix(metal, well, .3), -.25)
  scene.box(...lid(q, [0, LID[1], 0]), [1.6, LID[1], .036], .034, metal, -.34)
  scene.box(...lid(q, [0, LID[1], .034]), [1.575, LID[1] - .025, .008], .006, paint.frame, .18)
  const awake = 1 - soft(ramp(BREAK - .1, BREAK, q)) + soft(ramp(1.96, 2.12, q))
  if (lidAt(q) < 1.2) scene.box(...lid(q, [0, LID[1], .045]), [...SCREEN, .004], .003, paint.screen, .15, [0, 0, 1, 1], [0, 0, 0, awake])
  scene.box(monitor.place, monitor.turn, [2.47, 1.42, .06], .055, paint.frame, .2)
  scene.box(on(monitor, [0, 0, -.05]), monitor.turn, [2.3, 1.28, .06], .06, metal, -.4)
  scene.box(on(monitor, [0, -1.15, -.2]), monitor.turn, [.3, .82, .045], .04, metal, -.3)
  scene.box(on(monitor, [0, -1.94, -.02]), monitor.turn, [.84, .035, .55], .034, metal, -.3)
  const whole = q >= REPAIR[1] + .04
  scene.box(on(monitor, [0, 0, .058]), monitor.turn, [...PANEL, .01], .004, paint.screen, .22, [0, 0, 1, 1], [0, 0, 0, whole ? 1 : .07])
  if (!whole) for (const piece of pieces) {
    const now = pose(piece, q, time)
    if (!now) continue
    scene.box(now.place, now.turn, [now.size, now.size, .022], .018, paint.glass, .12, piece.part,
      [now.light * .55 + now.red, now.light * .6 + now.red * .08, now.light + now.red * .04, 1 - now.red * .5])
    if (now.down) scene.spot(now.place[0], now.place[2], now.size * 2.4, .5 * now.down)
  }
  scene.small()
  for (let row = 0; row < 5; row++) for (let key = 0; key < 13; key++) {
    if (row === 4 && key > 3 && key < 9 && key !== 6) continue
    const space = row === 4 && key === 6
    scene.box(on(laptop, [(key - 6) * .208, .072, -.72 + row * .19]), laptop.turn, [space ? .51 : .092, .009, .081], .008, keys, .5)
  }
  const [x, y, z, yaw, pitch, distance] = camera(q), far = Math.exp(distance)
  const free = Math.min(soft(ramp(.14, .8, q)), 1 - soft(ramp(DIVE - .1, END - .1, q)))
  const a = yaw + (lean[0] * .09 + Math.sin(time * .31) * .018) * free, b = Math.max(.02, pitch + (lean[1] * .05 + Math.sin(time * .43) * .008) * free)
  const grown = soft(ramp(START - .06, START + FLIGHT * .7, q)), again = soft(ramp(...BACK, q)), snap = 1 - (1 - ramp(BREAK, BREAK + .3, q)) ** 2
  const broken = q >= BREAK && q < BACK[0]
  scene.draw({
    eye: [x + Math.sin(a) * Math.cos(b) * far, Math.max(.2, y + Math.sin(b) * far), z + Math.cos(a) * Math.cos(b) * far], target: [x, y, z],
    zoom, day, ratio, feet: desk.feet, forms: desk.forms,
    thread: {
      from: laptop.gate, over: desk.over, to: monitor.gate, time,
      // It grows from the laptop, snaps in the middle, and slips away into the monitor once everything is there.
      span: broken ? [0, 1, .5 - snap * .5, .5 + snap * .5] : [soft(ramp(LAST - .02, REPAIR[1] + .06, q)), q < BREAK ? grown : again, 2, 2],
      power: (broken ? 1 - ramp(.75, 1, snap) : q < BREAK ? grown : again),
      hurt: broken ? ramp(0, .12, snap) : 0, swell: 1 + (broken ? snap * 2.2 : 0),
    },
  })
}

// How much has been saved, from 0 to 1, and how much is still in the air
const savedAt = q => (ramp(START + FLIGHT, BREAK, q) * HALF + ramp(RESUME, LAST, q) * (HALF - 1) + ramp(...REPAIR, q)) / COUNT
const sendingAt = q => pieces.reduce((sum, piece) => {
  if (piece.lost && q >= BREAK && q < BREAK + .4) return sum + clamp((BREAK - piece.lost) / FLIGHT + 1) * (1 - fallen(piece, q))
  const u = ((q - (piece.lost && q < BREAK ? piece.lost : piece.lands)) / FLIGHT) + 1
  return u > 0 && u < 1 ? sum + u : sum
}, 0) / COUNT

const put = (element, text) => { if (element.textContent !== text) element.textContent = text }
const show = (element, amount, lift) => {
  element.style.opacity = amount.toFixed(3)
  element.style.transform = `translateY(${lift.toFixed(1)}px)`
  element.style.visibility = amount < .004 ? 'hidden' : ''
}
const report = q => {
  const done = savedAt(q)
  put(percent, `${Math.floor(done * 100 + 1e-6)}%`)
  put(amount, (Math.floor(done * 300 + 1e-6) / 10).toFixed(1))
  saved.style.clipPath = `inset(0 ${(100 - done * 100).toFixed(2)}% 0 0)`
  sent.style.clipPath = `inset(0 ${Math.max(0, 100 - (done + sendingAt(q)) * 100).toFixed(2)}% 0 0)`
  sent.classList.toggle('lost', q >= BREAK && q < BACK[1])
  const gone = soft(ramp(.2, .46, q))
  show(title, 1 - gone, gone * -36)
  const there = soft(ramp(.3, .55, q))
  show(hud, there, (1 - there) * 28)
  steps.forEach((step, i) => {
    const enter = soft(ramp(TEXT[i], TEXT[i] + .16, q)), leave = soft(ramp(TEXT[i + 1] - .1, TEXT[i + 1] + .03, q))
    show(step, enter * (1 - leave), (1 - enter) * 34 - leave * 22)
  })
}
const plain = () => {
  scene = null
  root.classList.remove('solid')
  for (const element of [title, hud, ...steps]) element.removeAttribute('style')
  put(percent, '50%'); put(amount, '15.0')
  for (const bar of [sent, saved]) bar.style.clipPath = ''
}

const GLIDE = .42, FASTEST = 1.5
let now = 0, pace = 0, frame = 0, near = false, last = 0, stirred = 0, time = 0
const goal = () => {
  const box = run.getBoundingClientRect()
  return clamp(-box.top / (box.height - innerHeight)) * END
}
const tick = stamp => {
  const aim = goal(), span = stamp - last, gap = Math.max(.001, Math.min(span, 50) / 1000)
  last = stamp
  // A spring without bounce. It turns the steps of a mouse wheel into one steady glide.
  // Its speed is limited too, so a big scroll plays through like a film instead of jumping ahead.
  const pull = 2 / GLIDE, x = pull * gap, fade = 1 / (1 + x + .48 * x * x + .235 * x ** 3)
  const behind = now - aim, limit = (FASTEST + Math.max(0, Math.abs(behind) - .8) * 1.1) * GLIDE
  const apart = Math.min(limit, Math.max(-limit, behind)), push = (pace + pull * apart) * gap
  pace = (pace - pull * push) * fade
  now += (apart + push) * fade - apart
  if (Math.abs(aim - now) < .0002 && Math.abs(pace) < .0005) { now = aim; pace = 0 }
  const follow = 1 - Math.exp(-gap * 4)
  lean[0] += (pointer[0] - lean[0]) * follow
  lean[1] += (pointer[1] - lean[1]) * follow
  time += gap * (1 - ramp(9000, 12000, stamp - stirred))
  // Draw fewer pixels if this computer can't keep up.
  slow = span > 21 && span < 200 ? slow + 1 : Math.max(0, slow - .5)
  if (slow > 14 && ratio > .7) { ratio *= .85; slow = 0 }
  report(now)
  if (scene) draw(now, time)
  frame = near && (now !== aim || stamp - stirred < 12000) ? requestAnimationFrame(tick) : 0
}
const wake = () => {
  stirred = performance.now()
  if (near && !frame) { last = stirred; frame = requestAnimationFrame(tick) }
}

// Everything heavy is made ready while the page is idle, long before the scene is reached.
let loaded, making
const picture = async () => {
  const name = isDark() ? 'night' : 'day'
  if (!scene || loaded === name) return
  loaded = name
  const image = await createImageBitmap(await (await fetch(`assets/alpine-${name}.avif`)).blob())
  if (loaded !== name || !scene) return
  scene.setPicture(image)
  image.close()
  await new Promise(done => setTimeout(done, 60))
  if (!scene) return
  draw(now, time)
  view.classList.add('ready')
  wake()
}
const prepare = () => making ??= (async () => {
  try {
    const tools = await import('./scene.js')
    ;({ turn, join, move, blend } = tools)
    scene = await tools.createScene(canvas)
    if (!scene) return plain()
    canvas.addEventListener('webglcontextlost', plain)
    await picture()
  } catch { plain() }
})()

if (root.classList.contains('solid')) {
  const soon = () => setTimeout(prepare, 900) // the opening plays first
  if (document.readyState === 'complete') soon(); else addEventListener('load', soon, { once: true })
  new IntersectionObserver(([entry]) => {
    near = entry.isIntersecting
    if (near) { prepare(); if (!frame) { now = goal(); pace = 0 } wake() }
  }, { rootMargin: '10% 0px' }).observe(run)
  addEventListener('scroll', wake, { passive: true })
  addEventListener('resize', wake, { passive: true })
  addEventListener('themechange', picture)
  night.addEventListener('change', picture)
  view.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch') return
    pointer[0] = event.clientX / innerWidth * 2 - 1
    pointer[1] = event.clientY / innerHeight * 2 - 1
    wake()
  }, { passive: true })
  now = goal()
  report(now)
}
