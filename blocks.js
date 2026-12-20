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

// Changing mode. Blocks roll in from (x, y) until they cover the page, wait for the new mode to be ready underneath
// and roll on. Night arrives in violet and blue, day arrives in the colours of a sunrise.
// The graphics card moves and shades them, so a slow processor doesn't matter.
const NIGHT = ['#a79cff', '#7868f5', '#5144cc', '#2f54d8', '#32cbdd', '#3a2aa8'], DAY = ['#fff0c2', '#ffd166', '#ffa63d', '#ff795c', '#ff5d7a', '#64b4f5']
const IN = 460, OUT = 520, ROLL = .5, LOOSE = 26
const VERTEX = `#version 300 es
layout(location = 0) in vec3 corner; layout(location = 1) in vec4 place; layout(location = 2) in vec4 paint; layout(location = 3) in vec4 turn;
uniform vec4 page; uniform vec3 at; out vec3 normal, face; flat out vec3 colour;
mat3 around(vec3 r) { vec3 s = sin(r), c = cos(r); return mat3(c.z, s.z, 0, -s.z, c.z, 0, 0, 0, 1) * mat3(c.y, 0, -s.y, 0, 1, 0, s.y, 0, c.y) * mat3(1, 0, 0, 0, c.x, s.x, 0, -s.x, c.x); }
void main() {
  // A cube with round edges: every point is pulled in to a smaller cube and pushed out again by the radius.
  vec3 inner = clamp(corner, -.8, .8), outer = corner - inner; normal = normalize(dot(outer, outer) > 0.0 ? outer : corner); face = corner;
  vec3 p = inner + normal * .2, middle; float size; mat3 spin;
  if (paint.w == 0.0) {
    float come = clamp((at.x - place.z) / ${ROLL}, 0.0, 1.0), go = clamp((at.y - place.z) / ${ROLL}, 0.0, 1.0), left = pow(1.0 - come, 3.0), on = go * go;
    spin = around(vec3(turn.xy * (on * 1.9 - left * 1.5), 0)); size = page.z * .59 * (1.0 - left) * (1.0 - on);
    middle = vec3(place.xy + vec2(turn.y, -turn.x) * on * page.z * .5, place.w); middle.y -= sin(go * 3.1416) * page.z * .12;
  } else {
    float t = at.z, far = 1.0 - pow(1.0 - t, 2.2);
    spin = around(turn.xyz * t); size = paint.w * min(1.0, t * 14.0) * (1.0 - pow(clamp((t - .55) / .45, 0.0, 1.0), 2.0));
    middle = vec3(place.xy + place.zw * far + vec2(0, page.y * .35 * t * t), 300);
  }
  normal = spin * normal; colour = paint.rgb; p = spin * p * size; p.xy *= 1.0 + p.z / 1100.0; p += middle;
  gl_Position = vec4(p.x / page.x * 2.0 - 1.0, 1.0 - p.y / page.y * 2.0, -p.z / 2000.0, 1);
}`
const FRAGMENT = `#version 300 es
precision highp float; in vec3 normal, face; flat in vec3 colour; out vec4 ink;
void main() {
  float light = dot(normalize(normal), vec3(-.42, -.7, .58)) * .5 + .5; vec3 a = abs(face); float edge = a.x + a.y + a.z - max(a.x, max(a.y, a.z)) - min(a.x, min(a.y, a.z));
  light = min(1.0, light + .1 * (1.0 - smoothstep(.66, .72, edge)));
  vec3 c = mix(colour, vec3(.27, .09, .51), max(0.0, 1.0 - light / .7) * .62); ink = vec4(mix(c, vec3(1), max(0.0, light - .7) * 1.4), 1);
}`
const rgb = colour => [1, 3, 5].map(i => parseInt(colour.slice(i, i + 2), 16) / 255)
// Made once, while the page is idle, and kept for every change after that
let stage
export const prepareWave = () => stage ??= (() => {
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { antialias: true })
  if (!gl) return null
  canvas.className = 'wave'
  canvas.setAttribute('aria-hidden', 'true')
  canvas.popover = 'manual' // above an open menu
  canvas.addEventListener('webglcontextlost', () => { canvas.remove(); stage = undefined })
  const program = gl.createProgram()
  for (const [kind, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(kind)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  // Six sides. The lines across each side sit close together near its edges, where it is round.
  const lines = [-1, -.93, -.8, .8, .93, 1], points = []
  for (let axis = 0; axis < 3; axis++) for (const side of [-1, 1]) for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
    for (const [u, v] of [[i, j], [i + 1, j], [i, j + 1], [i + 1, j], [i + 1, j + 1], [i, j + 1]]) {
      const point = []
      point[axis] = side; point[(axis + 1) % 3] = lines[u]; point[(axis + 2) % 3] = lines[v]
      points.push(...point)
    }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0)
  const each = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, each)
  for (const i of [1, 2, 3]) {
    gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, (i - 1) * 16)
    gl.vertexAttribDivisor(i, 1)
  }
  gl.enable(gl.DEPTH_TEST)
  // Drawing one unseen block now saves a pause at the first press.
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(12), gl.DYNAMIC_DRAW)
  gl.useProgram(program)
  gl.drawArraysInstanced(gl.TRIANGLES, 0, points.length / 3, 1)
  return { canvas, gl, program, count: points.length / 3 }
})()
export const wave = (x, y, dark) => {
  if (!prepareWave()) return null
  const { canvas, gl, program, count } = stage, wide = innerWidth, high = innerHeight, size = Math.max(52, Math.ceil(Math.sqrt(wide * high / 160))), colours = (dark ? NIGHT : DAY).map(rgb)
  const far = Math.hypot(Math.max(x, wide - x), Math.max(y, high - y)), list = []
  for (let top = 0; top < high; top += size) {
    for (let left = 0; left < wide; left += size) {
      const dx = left + size / 2 - x, dy = top + size / 2 - y, away = Math.hypot(dx, dy) / far, roll = Math.abs(dx) > Math.abs(dy) ? [0, Math.sign(dx)] : [-Math.sign(dy), 0]
      list.push(left + size / 2, top + size / 2, clamp(0, away * .88 + Math.random() * .12, 1) * (1 - ROLL), Math.random() * 6)
      list.push(...colours[Math.floor(clamp(0, away * .75 + Math.random() * .3, .999) * colours.length)], 0, ...roll, 0, 0)
    }
  }
  const force = Math.min(wide, 900) * .34
  for (let i = 0; i < LOOSE; i++) {
    const angle = (i + Math.random()) / LOOSE * Math.PI * 2, speed = force * (.45 + Math.random() * .75)
    list.push(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed - force * .5, ...colours[i % colours.length], 5 + Math.random() * 7, ...[1, 2, 3].map(() => (Math.random() - .5) * 13), 0)
  }
  const ratio = Math.min(devicePixelRatio, 1.5)
  canvas.width = wide * ratio
  canvas.height = high * ratio
  gl.viewport(0, 0, canvas.width, canvas.height)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list), gl.DYNAMIC_DRAW)
  gl.useProgram(program)
  gl.uniform4f(gl.getUniformLocation(program, 'page'), wide, high, size, 0)
  const at = gl.getUniformLocation(program, 'at')
  let spent = 0
  const draw = (come, go) => {
    gl.uniform3f(at, come, go, Math.min(1, spent / 1000))
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.drawArraysInstanced(gl.TRIANGLES, 0, count, list.length / 12)
  }
  // Frames that take too long slow the blocks down instead of making them jump.
  const turn = canvas.turn = (canvas.turn || 0) + 1
  const play = (length, show) => new Promise(done => {
    let last, t = 0
    const step = now => {
      if (canvas.turn !== turn) return done(false)
      const passed = Math.min(now - (last ?? now), 34)
      last = now; spent += passed; t = Math.min(1, t + passed / length)
      show(t)
      t < 1 ? requestAnimationFrame(step) : done(true)
    }
    requestAnimationFrame(step)
  })
  return { canvas, cover: () => play(IN, t => draw(t, 0)), leave: () => play(OUT, t => draw(1, t)) }
}
