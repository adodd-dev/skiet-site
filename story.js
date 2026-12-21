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
const state = story.querySelector('#state')
const [sent, saved] = story.querySelectorAll('.meter i')
const night = matchMedia('(prefers-color-scheme: dark)')

const COLUMNS = 16, ROWS = 9, COUNT = COLUMNS * ROWS, HALF = COUNT / 2
const FLIGHT = .34
const START = .26           // the first piece leaves the laptop
const BREAK = 1.5           // someone closes the lid, so the laptop sleeps and the connection drops
const BACK = [2.04, 2.24]   // the connection grows back
const RESUME = 2.44         // the first missing piece lands
const LAST = RESUME + BREAK - START - FLIGHT // the last piece lands, but fails its check
const REPAIR = [LAST + .04, LAST + .36] // it is sent again
const DIVE = LAST + .46     // the camera heads into the finished picture
const END = DIVE + .66
const TEXT = [.5, 1.46, 2.1, LAST - .06, LAST + .36] // when each step appears, and when the last one leaves

const clamp = x => Math.min(1, Math.max(0, x))
const ramp = (from, to, x) => clamp((x - from) / (to - from))
const soft = t => t * t * (3 - 2 * t)
const mix = (a, b, t) => a.map((n, i) => n + (b[i] - n) * t)
const add = (a, b) => a.map((n, i) => n + b[i])
const random = n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x) }
const colour = hex => [16, 8, 0].map(shift => ((hex >> shift & 255) / 255) ** 2.2)

// Filled in once the 3D parts have loaded
let scene, computers, laptop, monitor, on, LID, SCREEN, PANEL, CELL, turn, join, move, blend
const X = [1, 0, 0], Y = [0, 1, 0]
const desk = { feet: new Float32Array(20), forms: new Float32Array(20) }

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
const lid = (q, offset) => computers.lid(lidAt(q), offset)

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
  laptop.place = tall ? [-.4, .07, 2.7] : [-3.05, .07, .95]
  laptop.turn = turn(Y, tall ? .2 : .34)
  monitor.place = tall ? [.3, 1.98, -1.5] : [2.75, 1.98, -.35]
  monitor.turn = turn(Y, tall ? -.12 : -.27)
  const [screen, hinge] = lid(0, [0, LID[1], .05])
  const inside = facing(screen, hinge, SCREEN), outside = facing(on(monitor, [0, 0, .03]), monitor.turn, PANEL)
  const far = Math.max(1, 1.75 / aspect)
  const shot = (q, target, yaw, pitch, distance) => [q, ...target, yaw, pitch, Math.log(distance * far)]
  shots = tall ? [
    [0, ...inside],
    [.16, ...inside.slice(0, 5), inside[5] + .12],
    shot(.62, [-.25, 1.95, 1.6], .3, .2, 2.75),
    shot(1.05, [-.05, 2.25, .3], -.04, .27, 3.1),
    shot(1.46, [-.15, 2.05, 1], .2, .33, 2.95),
    shot(1.95, [.05, 2, 1], .36, .36, 2.95),
    shot(2.45, [-.05, 2.25, .4], .16, .27, 3.1),
    shot(2.9, [.05, 2.4, 0], -.3, .26, 2.85),
    shot(LAST, [.3, 2.25, -1.3], -.14, .44, 2),
    [DIVE, ...outside.slice(0, 5), outside[5] + .7],
    [END, ...outside],
  ] : [
    [0, ...inside],
    [.14, ...inside.slice(0, 5), inside[5] + .1],
    shot(.56, [-2.1, 1.35, .6], .62, .12, 5.6),
    shot(1, [-.1, 1.75, 0], .08, .1, 9),
    shot(1.46, [-1.2, 1.15, .4], .42, .16, 7.2),
    shot(1.95, [-1.5, .95, .5], .74, .2, 6.6),
    shot(2.4, [-.6, 1.6, .3], .3, .12, 8),
    shot(2.86, [.5, 2.3, .5], -.5, .07, 6.4),
    shot(LAST, [1.6, 2.2, -.2], -.42, .06, 6.8),
    [DIVE, ...outside.slice(0, 5), outside[5] + .62],
    [END, ...outside],
  ]
  const overhead = tall ? [.7, 4.1, 1.3] : [-.1, 4.5, 1.9]
  laptop.gate = lid(0, [0, LID[1] + .1, .1])[0]
  monitor.gate = on(monitor, [0, 0, .16])
  desk.over = overhead
  for (const piece of pieces) {
    piece.end = on(monitor, [piece.at[0] * CELL * 2, piece.at[1] * CELL * 2, .05])
    piece.rest = [(tall ? -1.2 : -1.5) + random(piece.seed * 7) * (tall ? 2.7 : 3.3), .03, (tall ? .35 : .5) + random(piece.seed * 11) * (tall ? 1.2 : 2.3)]
    piece.lie = join(turn(Y, random(piece.seed * 13) * 6), turn(X, -Math.PI / 2))
  }
  const under = (place, spin, x, z) => [place[0] + x * Math.cos(spin) + z * Math.sin(spin), place[2] - x * Math.sin(spin) + z * Math.cos(spin), spin, 0]
  const [a, b] = tall ? [.2, -.12] : [.34, -.27]
  desk.feet.set([under(laptop.place, a, 0, -.08), under(monitor.place, b, 0, 0), under(monitor.place, b, 0, -.1), under(monitor.place, b, 1.72, .05), under(monitor.place, b, -.35, 1.42)].flat())
  desk.forms.set([1.6, .98, .3, .7, .84, .55, .3, .8, 2.3, .5, 1.5, .42, .46, .46, .24, .8, 1.02, .4, .16, .7])
  computers.settle()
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
// Where a flying piece was a moment ago, for the light it leaves behind
const trailing = (piece, start, u, time, now) => {
  now.tail = [now.place]
  for (let i = 1; i < 6; i++) now.tail.push(flight(piece, start, Math.max(0, u - i * .022), time).place)
  now.glow = Math.min(1, u * 5) * Math.min(1, (1 - u) * 7) * (.55 + .45 * random(piece.seed * 23)); now.hue = u
  return now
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
  const start = (lost ? piece.lost : piece.lands) - FLIGHT
  if (u < 1) return trailing(piece, start, u, time, flight(piece, start, u, time))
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
const GLASS = colour(0x9fb4ff), VIOLET = [.47, .40, 1], CYAN = [.2, .84, .95], CORAL = [1, .42, .3]
const pointer = [0, 0], lean = [0, 0]
let ratio = Math.min(devicePixelRatio, 1.5), slow = 0

const draw = (q, time) => {
  arrange()
  const dark = isDark(), whole = q >= REPAIR[1] + .04
  const closed = soft(ramp(BREAK - .1, BREAK, q)) - soft(ramp(1.96, 2.12, q)), awake = 1 - closed
  const broken = q >= BREAK && q < BACK[0], snap = 1 - (1 - ramp(BREAK, BREAK + .3, q)) ** 2
  const grown = soft(ramp(START - .06, START + FLIGHT * .7, q)), again = soft(ramp(...BACK, q)), over = soft(ramp(LAST - .02, REPAIR[1] + .06, q))
  const beat = .5 + .5 * Math.sin(time * 1.7), working = .7 + .3 * Math.sin(time * 9)
  const waiting = q >= BREAK && q < BACK[1]
  scene.begin()
  const letters = [computers.drawLaptop(scene, { dark, awake, angle: lidAt(q), breath: closed * beat, app: soft(ramp(.2, .5, q)), done: savedAt(q) }), computers.drawMonitor(scene, {
    dark, shown: ramp(REPAIR[1] - .02, REPAIR[1] + .02, q) * .93 + .07,
    lamp: waiting ? [1, .5, .12].map(n => n * (.25 + .75 * beat)) : CYAN.map(n => n * (q > START + FLIGHT && q < REPAIR[1] ? working : .7)),
  })]
  // The finished picture is one piece. The small ones sink into it and are gone.
  const sunk = soft(ramp(REPAIR[1], REPAIR[1] + .14, q))
  if (sunk < 1) for (const piece of pieces) {
    const now = pose(piece, q, time)
    if (!now) continue
    if (whole) now.place = add(now.place, move([0, 0, -.05 * sunk], monitor.turn))
    scene.piece(now.place, now.turn, [now.size, now.size, .018], .05 * now.size, .006, GLASS, .12, piece.part,
      [now.light * .55 + now.red, now.light * .6 + now.red * .08, now.light + now.red * .04, 1 - now.red * .5])
    if (now.down) scene.spot(now.place[0], now.place[2], now.size * 2.4, .5 * now.down)
    if (now.tail) for (let i = 0; i < 5; i++) scene.trail(now.tail[i + 1], now.tail[i], now.glow * (1 - (i + 1) / 5), now.glow * (1 - i / 5), now.hue)
  }
  scene.small()
  for (const add of letters) add()
  const [x, y, z, yaw, pitch, distance] = camera(q), far = Math.exp(distance)
  const free = Math.min(soft(ramp(.14, .8, q)), 1 - soft(ramp(DIVE - .1, END - .1, q)))
  const a = yaw + (lean[0] * .09 + Math.sin(time * .31) * .022) * free, b = Math.max(.02, pitch + (lean[1] * .05 + Math.sin(time * .43) * .01) * free)
  // Like a drone, the camera leans into its turns.
  const bank = Math.max(-.07, Math.min(.07, (camera(Math.min(END, q + .05))[3] - camera(Math.max(0, q - .05))[3]) * -.55)) * free
  // Rings of light cross the desk when the connection drops, when it is back and when everything has arrived.
  const ring = [[BREAK, .5, laptop.place, CORAL, .5], [BACK[1] - .04, .5, monitor.place, CYAN, 1], [REPAIR[1], .4, monitor.place, VIOLET, 1.1]].find(([from, length]) => q > from && q < from + length)
  const spread = ring ? ramp(ring[0], ring[0] + ring[1], q) : 0
  const link = broken ? 1 - .6 * snap : q < BREAK ? grown : q < BACK[1] ? .4 + .6 * again : 1 - over
  const high = path(.5)
  scene.draw({
    eye: [x + Math.sin(a) * Math.cos(b) * far, Math.max(.2, y + Math.sin(b) * far), z + Math.cos(a) * Math.cos(b) * far], target: [x, y, z], roll: bank,
    zoom, day: dark ? 0 : 1, ratio, time, feet: desk.feet, forms: desk.forms, middle: [0, .9, .4], wide: 6.2,
    lamps: [...lid(q, [0, LID[1], .6])[0], awake * 1.1, ...on(monitor, [0, -.2, .9]), .2 + 1.5 * savedAt(q), ...high, .9 * link],
    lampColours: [...(dark ? [.34, .42, .95, .34, .42, .95] : [.5, .62, .72, .5, .62, .72]), ...(broken ? mix([.35, .6, 1], CORAL, 1 - snap) : [.35, .6, 1])],
    ripple: ring ? [ring[2][0], ring[2][2], .6 + spread * 6.5, (1 - spread) ** 1.6 * Math.min(1, spread * 12) * ring[4]] : [0, 0, 1, 0], rippleColour: ring ? [...ring[3], 1] : [0, 0, 0, 1],
    thread: {
      from: laptop.gate, over: desk.over, to: monitor.gate,
      // It grows from the laptop. When the laptop drops off, the last stretch waits at the monitor and is met again.
      span: q < BREAK ? [0, grown, 2, 2] : broken ? [0, 1, .5 - snap * .5, .5 + snap * .34] : q < BACK[1] ? [0, 1, again * .84, .84] : [over, 1, 2, 2],
      power: q < BREAK ? grown : broken ? 1 - .5 * snap : q < BACK[1] ? .5 + .5 * again : over === 1 ? 0 : 1,
      hurt: broken ? ramp(0, .1, snap) * (1 - soft(ramp(.45, 1, snap))) : 0, swell: 1 + (broken ? Math.sin(snap * Math.PI) * 1.3 : 0),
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
  put(amount, (Math.floor(Math.max(0, done) * 300 + 1e-6) / 10).toFixed(1))
  put(state, q >= BREAK && q < BACK[1] ? 'kept safe' : 'saved')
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
  put(percent, '50%'); put(amount, '15.0'); put(state, 'saved')
  for (const bar of [sent, saved]) bar.style.clipPath = ''
}

const GLIDE = .4, FASTEST = .85
let now = 0, pace = 0, frame = 0, near = false, last = 0, stirred = 0, time = 0
const goal = () => {
  const box = run.getBoundingClientRect()
  return clamp(-box.top / (box.height - innerHeight)) * END
}
let skipped = 0
const tick = stamp => {
  // While blocks cover the whole page nobody sees it, so it is drawn now and then. Time runs on, so nothing pauses.
  const hidden = root.classList.contains('covered') && ++skipped % 4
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
  if (slow > 14 && ratio > 1) { ratio = Math.max(1, ratio * .85); slow = 0 }
  report(now)
  // glide.js holds the page back while the film still has some catching up to do.
  run.behind = aim - now
  if (scene && !hidden) draw(now, time)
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
    const [tools, models] = await Promise.all([import('./scene.js'), import('./devices.js')])
    ;({ turn, join, move, blend } = tools)
    ;({ computers, LID, SCREEN, PANEL } = models)
    ;({ laptop, monitor, on } = computers)
    CELL = PANEL[0] / COLUMNS
    const drawn = await tools.createScene(canvas)
    if (!drawn) return plain()
    drawn.setDetails(await models.loadDetails())
    scene = drawn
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
