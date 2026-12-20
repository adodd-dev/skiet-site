// Solid little blocks, shaped like the pieces in the recovery scene and shaded from the top left.
const clamp = (low, x, high) => Math.min(high, Math.max(low, x))
export const COLOURS = ['#7868f5', '#32cbdd', '#ff795c', '#a79cff', '#6fe3ef']

// Seventeen shades of a colour, from the side in the dark to the side facing the light
const ramps = new Map()
const ramp = colour => {
  if (!ramps.has(colour)) {
    const parts = [1, 3, 5].map(i => parseInt(colour.slice(i, i + 2), 16))
    ramps.set(colour, Array.from({ length: 17 }, (_, i) => {
      // Shadows lean towards violet, so warm colours don't turn brown.
      const t = i / 16, dark = t < .7 ? (1 - t / .7) * .62 : 0, light = Math.max(0, t - .7) * 1.4
      return `rgb(${parts.map((n, k) => Math.round(n * (1 - dark) + [70, 24, 130][k] * dark + (255 - n) * light))})`
    }))
  }
  return ramps.get(colour)
}
// A block turned by three angles. The thick outline in the same colour rounds its corners.
export const block = (pen, x, y, size, rx, ry, rz, colour) => {
  const sx = Math.sin(rx), cx = Math.cos(rx), sy = Math.sin(ry), cy = Math.cos(ry), sz = Math.sin(rz), cz = Math.cos(rz)
  const axes = [[cz * cy, sz * cy, -sy], [cz * sy * sx - sz * cx, sz * sy * sx + cz * cx, cy * sx], [cz * sy * cx + sz * sx, sz * sy * cx - cz * sx, cy * cx]]
  const round = size * .16, half = size / 2, flat = half - round / 2, shades = ramp(colour)
  const face = (px, py, u, v, reach) => {
    pen.beginPath()
    pen.moveTo(px + (u[0] + v[0]) * reach, py + (u[1] + v[1]) * reach)
    pen.lineTo(px + (u[0] - v[0]) * reach, py + (u[1] - v[1]) * reach)
    pen.lineTo(px + (-u[0] - v[0]) * reach, py + (-u[1] - v[1]) * reach)
    pen.lineTo(px + (v[0] - u[0]) * reach, py + (v[1] - u[1]) * reach)
    pen.closePath()
    pen.fill()
    pen.stroke()
  }
  pen.lineJoin = 'round'
  for (let i = 0; i < 3; i++) {
    const side = axes[i][2] < 0 ? -1 : 1, n = axes[i].map(part => part * side), u = axes[(i + 1) % 3], v = axes[(i + 2) % 3]
    if (n[2] < .03) continue
    const px = x + n[0] * flat, py = y + n[1] * flat, light = n[0] * -.42 + n[1] * -.7 + n[2] * .58
    const shade = Math.round(clamp(0, light * .5 + .5, 1) * 16)
    pen.fillStyle = pen.strokeStyle = shades[shade]
    pen.lineWidth = round
    face(px, py, u, v, flat)
    // Large blocks get a raised face, a shade lighter than its edge.
    if (size > 24) {
      pen.fillStyle = pen.strokeStyle = shades[Math.min(16, shade + 2)]
      pen.lineWidth = round * .7
      face(px + n[0] * round / 2, py + n[1] * round / 2, u, v, flat * .74)
    }
  }
}

// A canvas that redraws until its time is up
const cover = (name, time, draw, wide = innerWidth, high = innerHeight) => {
  const canvas = document.createElement('canvas'), pen = canvas.getContext('2d', { willReadFrequently: wide < innerWidth }), ratio = wide < innerWidth ? Math.min(devicePixelRatio, 2) : 1
  canvas.className = name
  canvas.setAttribute('aria-hidden', 'true')
  canvas.width = wide * ratio
  canvas.height = high * ratio
  pen.scale(ratio, ratio)
  let start
  const step = now => {
    start ??= now
    const t = (now - start) / time
    pen.clearRect(0, 0, wide, high)
    if (t >= 1 || !canvas.isConnected) return canvas.remove()
    draw(pen, t)
    requestAnimationFrame(step)
  }
  return { canvas, play: () => requestAnimationFrame(step) }
}
// Blocks thrown out of a point. They tumble, fall and shrink away.
const thrown = (count, x, y, force, colours) => {
  const all = Array.from({ length: count }, (_, i) => {
    const angle = (i + Math.random()) / count * Math.PI * 2, speed = force * (.45 + Math.random() * .75)
    return { vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - force * .5, size: 9 + Math.random() * 13, spin: [1, 2, 3].map(() => (Math.random() - .5) * 13), colour: colours[i % colours.length] }
  })
  return (pen, t, fall) => {
    const out = 1 - (1 - t) ** 2.2
    for (const { vx, vy, size, spin, colour } of all) {
      block(pen, x + vx * out, y + vy * out + fall * t * t, size * Math.min(1, t * 14) * (1 - clamp(0, (t - .55) / .45, 1) ** 2), ...spin.map(n => n * t), colour)
    }
  }
}
// The first block a browser draws takes it a moment, so one is drawn out of sight while nothing else is happening.
export const rehearse = () => {
  const { canvas, play } = cover('sparks', 60, pen => { block(pen, 60, 60, 60, .4, .5, 0, COLOURS[0]); block(pen, 160, 60, 12, .4, .5, .2, COLOURS[1]) }, 420, 420)
  canvas.style.opacity = .001
  document.body.append(canvas)
  play()
}
export const burst = (x, y) => {
  const size = 420, draw = thrown(16, size / 2, size / 2, 92, COLOURS), { canvas, play } = cover('sparks', 560, (pen, t) => draw(pen, t, 90), size, size)
  canvas.style.translate = `${Math.round(x - size / 2)}px ${Math.round(y - size / 2)}px`
  document.body.append(canvas)
  play()
}

// Changing mode. A wave of blocks rolls over the page from (x, y), and every block leaves the new mode behind.
// Night arrives in violet and blue, day arrives in the colours of a sunrise.
const NIGHT = ['#a79cff', '#7868f5', '#5144cc', '#2f54d8', '#32cbdd', '#3a2aa8'], DAY = ['#fff0c2', '#ffd166', '#ffa63d', '#ff795c', '#ff5d7a', '#64b4f5']
export const WAVE = 1050
export const wave = (x, y, dark) => {
  const size = Math.max(52, Math.ceil(Math.sqrt(innerWidth * innerHeight / 160))), steps = 22, share = .4, colours = dark ? NIGHT : DAY
  const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)), cells = []
  for (let top = 0; top < innerHeight; top += size) {
    for (let left = 0; left < innerWidth; left += size) {
      const dx = left + size / 2 - x, dy = top + size / 2 - y, away = Math.hypot(dx, dy) / far
      cells.push({
        left, top, start: clamp(0, away * .88 + Math.random() * .12, 1) * (1 - share), roll: Math.abs(dx) > Math.abs(dy) ? [0, Math.sign(dx)] : [-Math.sign(dy), 0],
        colour: colours[Math.floor(clamp(0, away * .75 + Math.random() * .3, .999) * colours.length)],
      })
    }
  }
  // The squares that already show the new mode. Each one changes while a block covers it completely.
  const outline = time => `path("${cells.map(({ left, top, start }) => {
    const w = Math.round((size + 1) * clamp(0, ((time - start) / share - .38) / .1, 1)), gap = Math.round((size - w) / 2)
    return `M${left + gap} ${top + gap}h${w}v${w}h${-w}z`
  }).join('')}")`
  const loose = thrown(26, x, y, Math.min(innerWidth, 900) * .34, colours)
  const { canvas, play } = cover('wave', WAVE, (pen, time) => {
    for (const { left, top, start, roll, colour } of cells) {
      const t = (time - start) / share
      if (t <= 0 || t >= 1) continue
      // Rolls in, lies flat for a moment, then rolls on and shrinks
      const come = clamp(0, t / .32, 1), go = clamp(0, (t - .54) / .46, 1), turned = .16 * Math.sin(clamp(0, t / .54, 1) * Math.PI * 2 - Math.PI / 2) - .16 + (1 - come) ** 2 * -1.35 + go ** 1.5 * 2
      const scale = (.25 + .75 * (1 - (1 - come) ** 3)) * (1 - go ** 2) * 1.14, lift = Math.sin(clamp(0, t, 1) * Math.PI) * size * .12
      block(pen, left + size / 2 + roll[1] * go * size * .5, top + size / 2 - roll[0] * go * size * .5 - lift * (come < 1 || go ? 1 : .4), size * scale, roll[0] * turned, roll[1] * turned, 0, colour)
    }
    loose(pen, time, innerHeight * .35)
  })
  return { canvas, play, outlines: Array.from({ length: steps + 1 }, (_, i) => outline(i / steps)) }
}
