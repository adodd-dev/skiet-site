// Loose pieces. They break out of the edge under the opening photo and make up the number on the 404 page.
import { block, COLOURS } from './blocks.js'

const hash = (a, b = 0) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x) }
const layer = (parent, name) => {
  const canvas = document.createElement('canvas')
  canvas.className = name
  canvas.setAttribute('aria-hidden', 'true')
  parent.append(canvas)
  return canvas
}
const fit = canvas => {
  const ratio = Math.min(devicePixelRatio, 2), pen = canvas.getContext('2d')
  canvas.width = canvas.clientWidth * ratio
  canvas.height = canvas.clientHeight * ratio
  pen.setTransform(ratio, 0, 0, ratio, 0, 0)
  return [canvas.clientWidth, canvas.clientHeight]
}

// Pieces near the pointer lift out of the photo, hover and drop back in. A press sends a wave along the whole edge.
export const edge = hero => {
  const SIZE = 10, ROWS = 6, REACH = 130, SIDE = 60
  const canvas = layer(hero, 'edge'), pen = canvas.getContext('2d'), loose = new Map()
  let width, height, page, frame = 0, last = 0, pointer = null, visible = true
  const measure = () => {
    [width, height] = fit(canvas)
    page = getComputedStyle(document.body.parentElement).backgroundColor
  }
  const take = (column, row) => {
    const key = row * 4096 + column
    if (!loose.has(key)) loose.set(key, { column, row, lift: 0, speed: 0, kick: 0, at: 0, wish: hash(column, row + 40), side: hash(row + 9, column) - .5, colour: COLOURS[Math.floor(hash(column + 3, row) * 5)] })
    return loose.get(key)
  }
  const isLoose = (column, row, share) => column * SIZE > SIDE && column * SIZE < width - SIDE && hash(column, row) < share * (1 - row / ROWS)
  const step = now => {
    const gap = Math.min(now - last, 34) / 1000, shift = width / 2 % SIZE
    last = now; frame = 0
    if (pointer) {
      const middle = Math.round((pointer.x - shift) / SIZE), wide = Math.ceil(REACH / SIZE)
      for (let column = middle - wide; column <= middle + wide; column++) for (let row = 0; row < ROWS; row++) if (isLoose(column, row, .34)) take(column, row)
    }
    pen.clearRect(0, 0, width, height)
    for (const [key, piece] of loose) {
      const x = piece.column * SIZE + shift, y = height + 1 - (piece.row + 1) * SIZE
      const near = pointer ? Math.max(0, 1 - Math.abs(x - pointer.x) / REACH) ** 1.4 * pointer.power : 0
      const goal = near * (8 + 34 * piece.wish) + (near ? Math.sin(now / 420 + piece.wish * 9) * 3 * near : 0)
      if (piece.kick && now > piece.at) { piece.speed += piece.kick; piece.kick = 0 }
      piece.speed += ((goal - piece.lift) * 70 - piece.speed * 9.5) * gap
      piece.lift += piece.speed * gap
      if (!goal && !piece.kick && Math.abs(piece.lift) < .4 && Math.abs(piece.speed) < 6) { loose.delete(key); continue }
      const lift = Math.max(0, piece.lift)
      if (lift < .3) continue
      pen.globalAlpha = Math.min(1, lift / 6)
      pen.fillStyle = page
      pen.beginPath(); pen.roundRect(x, y, SIZE, SIZE, 3); pen.fill()
      const size = SIZE + Math.min(5, lift * .12), away = (pointer ? (x - pointer.x) * .12 : 0) * Math.min(1, lift / 40) + piece.side * lift * .3
      pen.globalAlpha = Math.min(1, lift / 5)
      block(pen, x + SIZE / 2 + away, y + SIZE / 2 - lift, size, lift * .03 * (piece.wish + .4), lift * .04 * piece.side, piece.side * lift * .02, piece.colour)
    }
    pen.globalAlpha = 1
    if (visible && (loose.size || pointer)) wake()
  }
  const wake = () => { if (!frame) { if (performance.now() - last > 100) last = performance.now(); frame = requestAnimationFrame(step) } }
  const wave = (from, force) => {
    const now = performance.now()
    for (let column = -1; column <= width / SIZE; column++) for (let row = 0; row < ROWS; row++) {
      if (!isLoose(column, row, .34)) continue
      const piece = take(column, row), far = Math.abs(column * SIZE - from)
      piece.at = now + far * .85
      piece.kick = force * (.45 + .75 * piece.wish) * Math.max(.4, 1 - far / width)
    }
    wake()
  }
  const steer = event => {
    const box = canvas.getBoundingClientRect(), y = box.bottom - event.clientY
    pointer = y < 170 ? { x: event.clientX - box.left, power: Math.min(1, (170 - y) / 90) } : null
    if (pointer || loose.size) wake()
  }
  hero.addEventListener('pointermove', event => event.pointerType !== 'touch' && steer(event), { passive: true })
  hero.addEventListener('pointerleave', () => { pointer = null })
  hero.addEventListener('pointerdown', event => {
    const box = canvas.getBoundingClientRect()
    if (box.bottom - event.clientY < 170) wave(event.clientX - box.left, 300)
  }, { passive: true })
  measure()
  new ResizeObserver(() => { loose.clear(); measure() }).observe(hero)
  for (const name of ['themechange', 'load']) addEventListener(name, measure)
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', measure)
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible && loose.size) wake() }).observe(canvas)
}

// Text built from pieces that fly in, dodge the pointer and find their way back
export const number = async name => {
  await document.fonts.load('100px "Geist Pixel"')
  const canvas = layer(name, 'number'), pen = canvas.getContext('2d')
  let pieces, size, width, height, frame = 0, last = 0, pointer = null
  const measure = () => {
    [width, height] = fit(canvas)
    const box = name.getBoundingClientRect(), style = getComputedStyle(name), around = canvas.getBoundingClientRect()
    const sample = document.createElement('canvas'), ink = sample.getContext('2d', { willReadFrequently: true })
    sample.width = Math.ceil(width); sample.height = Math.ceil(height)
    ink.font = `400 ${style.fontSize} ${style.fontFamily}`; ink.letterSpacing = style.letterSpacing
    ink.textBaseline = 'middle'
    ink.fillText(name.textContent, box.left - around.left, box.top - around.top + box.height / 2)
    const data = ink.getImageData(0, 0, sample.width, sample.height).data
    size = Math.max(6, parseFloat(style.fontSize) / 34)
    const old = pieces
    pieces = []
    for (let y = size / 2; y < height; y += size) for (let x = size / 2; x < width; x += size) {
      if (data[(Math.floor(y) * sample.width + Math.floor(x)) * 4 + 3] < 128) continue
      const n = pieces.length, colour = hash(n) < .12 ? COLOURS[n % 5] : '#fff'
      pieces.push({ x, y, dx: old ? 0 : (hash(n, 2) - .5) * width * 1.4, dy: old ? 0 : -height * (.4 + hash(n, 3)), vx: 0, vy: 0, wait: old ? 0 : hash(n, 5) * 500 + x * .6, colour })
    }
    wake()
  }
  const step = now => {
    const gap = Math.min(now - last, 34) / 1000
    last = now; frame = 0
    let busy = false
    pen.clearRect(0, 0, width, height)
    for (const piece of pieces) {
      if (piece.wait > 0) { piece.wait -= gap * 1000; busy = true; continue }
      let fx = 0, fy = 0
      if (pointer) {
        const ax = piece.x + piece.dx - pointer.x, ay = piece.y + piece.dy - pointer.y, far = Math.hypot(ax, ay) || 1, force = Math.max(0, 1 - far / 130) ** 2 * 5200
        fx = ax / far * force; fy = ay / far * force
      }
      piece.vx += (fx - piece.dx * 60 - piece.vx * 10) * gap
      piece.vy += (fy - piece.dy * 60 - piece.vy * 10) * gap
      piece.dx += piece.vx * gap; piece.dy += piece.vy * gap
      const off = Math.abs(piece.dx) + Math.abs(piece.dy)
      if (off > .1 || Math.abs(piece.vx) + Math.abs(piece.vy) > 1) busy = true
      const s = size + .6 - Math.min(size * .3, off * .03)
      pen.fillStyle = piece.colour
      pen.fillRect(piece.x + piece.dx - s / 2, piece.y + piece.dy - s / 2, s, s)
    }
    if (busy || pointer) wake()
  }
  const wake = () => { if (!frame) { if (performance.now() - last > 100) last = performance.now(); frame = requestAnimationFrame(step) } }
  measure()
  name.classList.add('built')
  const area = name.closest('section') || name.parentElement
  area.addEventListener('pointermove', event => {
    const box = canvas.getBoundingClientRect()
    pointer = { x: event.clientX - box.left, y: event.clientY - box.top }
    wake()
  }, { passive: true })
  for (const leave of ['pointerleave', 'pointerup', 'pointercancel']) area.addEventListener(leave, event => { if (leave === 'pointerleave' || event.pointerType === 'touch') pointer = null })
  let seen = innerWidth
  addEventListener('resize', () => { if (innerWidth !== seen) { seen = innerWidth; measure() } })
}
