// The opening picture, cut into tiles. They rise out of the photo under the pointer, light up from below and
// settle again. Pieces keep travelling from the laptop to the desktop computer. The still photo stays without WebGL 2.
const root = document.documentElement, night = matchMedia('(prefers-color-scheme: dark)')
const clamp = (low, x, high) => Math.min(high, Math.max(low, x)), soft = t => t * t * (3 - 2 * t), ramp = (a, b, x) => clamp(0, (x - a) / (b - a), 1)
const random = n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x) }
const isDark = () => root.dataset.theme ? root.dataset.theme === 'dark' : night.matches

// Where the two screens are in the photo, as shares of its width and height
// Where both screens are in the photo, as left, top, width and height. Phones have a photo of their own.
const WIDE = { name: '', shape: 819 / 1921, floor: .8, LAPTOP: [.1345, .664, .1525, .217], DESKTOP: [.6655, .5685, .2215, .2755] }
const TALL = { name: '-tall', shape: 1500 / 1080, floor: .82, LAPTOP: [.0615, .6035, .426, .188], DESKTOP: [.505, .4355, .463, .2085] }
const ACROSS = 8, DOWN = 5
const DEPTH = .46, EYE = 820, FLIGHT = 2900, GAP = 400

const HEAD = `#version 300 es
precision highp float;
uniform vec2 size; uniform vec4 box; uniform vec3 sky, ground; uniform float dark, floorAt, time; uniform sampler2D photo;
vec3 tone(float t) { t = fract(t) * 3.0; vec3 v = vec3(.47, .41, .96), c = vec3(.20, .80, .87), o = vec3(1.0, .47, .36); return t < 1.0 ? mix(v, c, t) : t < 2.0 ? mix(c, o, t - 1.0) : mix(o, v, t - 2.0); }
// The photo as the page shows it: it fades into the sky and, at night, into the light on the floor.
vec3 scene(vec2 at) {
  vec2 uv = (at - box.xy) / box.zw; float shown = clamp(uv.y / .34, 0.0, 1.0);
  vec3 colour = mix(texture(photo, uv).rgb, ground, clamp((uv.y - floorAt) / .28, 0.0, 1.0));
  return mix(sky, colour, shown);
}
vec4 put(vec3 at) { vec2 middle = size * vec2(.5, .62); float w = (${EYE}.0 - at.z) / ${EYE}.0; vec2 p = (middle + (at.xy - middle) / w) / size * 2.0 - 1.0; return vec4(p.x * w, -p.y * w, -at.z / 900.0 * w, w); }
`
const BACK = [HEAD + `out vec2 at; void main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0; at = p * size; gl_Position = vec4(p.x * 2.0 - 1.0, 1.0 - p.y * 2.0, .999, 1.0); }`,
  HEAD + `in vec2 at; out vec4 ink; void main() { ink = vec4(scene(at), 1.0); }`]
// Flat light and shade: 0 is the lit hole under a tile, 1 a glow, 2 a shadow.
const FLAT = [HEAD + `layout(location = 0) in vec4 where; layout(location = 1) in vec4 how; out vec2 at; flat out vec4 look;
  void main() { at = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0; look = how; gl_Position = put(vec3(where.xy + at * where.z, where.w)); }`,
  HEAD + `in vec2 at; flat in vec4 look; out vec4 ink;
  void main() {
    float far = length(at), power = look.y;
    if (look.x < .5) { vec3 light = tone(look.z); float wall = smoothstep(1.0, .2, max(abs(at.x), abs(at.y))), top = smoothstep(-1.0, .5, at.y * .7 + at.x * .3); vec3 colour = mix(light * .3, light * 1.12 + .1, wall * .55 + top * .45); ink = vec4(colour * power, power); }
    else if (look.x < 1.5) { float g = pow(max(0.0, 1.0 - far), 2.0) * power; ink = vec4(tone(look.z) * g, g * look.w); }
    else { vec2 d = smoothstep(vec2(1.0), vec2(1.0 - look.w), abs(at)); float a = d.x * d.y * power; ink = vec4(vec3(.01, .02, .10) * a, a); }
  }`]
const BLOCK = [HEAD + `layout(location = 0) in vec4 where; layout(location = 1) in vec4 spin; layout(location = 2) in vec4 from;
  const vec3 X[6] = vec3[](vec3(1,0,0), vec3(-1,0,0), vec3(0,0,-1), vec3(0,0,1), vec3(1,0,0), vec3(1,0,0)), Y[6] = vec3[](vec3(0,1,0), vec3(0,1,0), vec3(0,1,0), vec3(0,1,0), vec3(0,0,-1), vec3(0,0,1)), Z[6] = vec3[](vec3(0,0,1), vec3(0,0,-1), vec3(1,0,0), vec3(-1,0,0), vec3(0,1,0), vec3(0,-1,0));
  const vec2 P[6] = vec2[](vec2(-1,-1), vec2(1,-1), vec2(-1,1), vec2(-1,1), vec2(1,-1), vec2(1,1));
  out vec3 side, local, spot; out vec2 edge; flat out vec4 source; flat out float light, front, tinted;
  mat3 turn(vec3 a) { vec3 s = sin(a), c = cos(a); return mat3(c.z, s.z, 0, -s.z, c.z, 0, 0, 0, 1) * mat3(c.y, 0, -s.y, 0, 1, 0, s.y, 0, c.y) * mat3(1, 0, 0, 0, c.x, s.x, 0, -s.x, c.x); }
  void main() {
    int f = gl_VertexID / 6; edge = P[gl_VertexID % 6]; local = X[f] * edge.x + Y[f] * edge.y + Z[f]; mat3 m = turn(spin.xyz);
    side = m * Z[f]; front = f == 0 ? 1.0 : 0.0; source = from; light = abs(spin.w); tinted = spin.w < 0.0 ? .42 * smoothstep(0.0, .5, light) : 0.0;
    spot = m * (local * vec3(1, 1, ${DEPTH}) * where.w) + where.xyz; gl_Position = put(spot);
  }`, HEAD + `in vec3 side, local, spot; in vec2 edge; flat in vec4 source; flat in float light, front, tinted; out vec4 ink;
  void main() {
    if (spot.z < -.5) discard;
    vec3 n = normalize(side), sun = normalize(vec3(-.45, -.62, .64)), eye = normalize(vec3(size * vec2(.5, .62) - spot.xy, ${EYE}.0)), own = tone(source.w);
    float rim = max(abs(edge.x), abs(edge.y)), gleam = pow(max(0.0, dot(normalize(sun + eye), n)), 26.0);
    vec3 colour;
    if (front > .5) {
      colour = mix(scene(source.xy + local.xy * source.z), own * 1.1 + .06, tinted) * (1.0 + mix(.46, 1.0, dark) * clamp(dot(n, sun) - sun.z, -.5, mix(.2, .6, dark)));
      colour += (gleam * mix(.3, .75, dark) + smoothstep(.86, .97, rim) * mix(.2, .28, dark)) * min(1.0, light * 1.6);
    } else colour = mix(scene(source.xy + local.xy * source.z * .98), own, .72) * (mix(.8, .52, dark) + mix(.4, .62, dark) * max(0.0, dot(n, sun))) + own * smoothstep(60.0, 0.0, spot.z) * .3 + gleam * .3;
    ink = vec4(colour, 1.0);
  }`]

const build = (gl, [vertex, fragment]) => {
  const program = gl.createProgram()
  for (const [type, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, text); gl.compileShader(shader); gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
  const places = {}
  for (const name of ['size', 'box', 'sky', 'ground', 'dark', 'floorAt', 'time', 'photo']) places[name] = gl.getUniformLocation(program, name)
  return { program, places }
}
const colour = text => text.match(/[\d.]+/g).slice(0, 3).map(n => n / 255)

export const open = async hero => {
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'low-power' })
  const letters = [...hero.querySelectorAll('.name span')]
  canvas.className = 'tiles'
  canvas.setAttribute('aria-hidden', 'true')
  if (!gl) return
  hero.querySelector('.photo').after(canvas)
  canvas.addEventListener('webglcontextlost', () => { hero.classList.remove('live'); canvas.remove() })
  const programs = { back: build(gl, BACK), flat: build(gl, FLAT), block: build(gl, BLOCK) }
  const buffer = gl.createBuffer(), empty = gl.createVertexArray()
  const layout = parts => {
    const array = gl.createVertexArray()
    gl.bindVertexArray(array)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    for (let i = 0; i < parts; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1) }
    return array
  }
  const flatArray = layout(2), blockArray = layout(3)

  // Both photos stay on the graphics card once they have been shown, so a change of mode is instant.
  const pictures = {}
  const fetchPicture = async dark => {
    const key = dark + view.name
    if (pictures[key]) return pictures[key]
    const image = new Image()
    image.src = new URL(`assets/${dark ? 'dusk' : 'dawn'}${view.name}.webp`, import.meta.url)
    await image.decode()
    const texture = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE)
    return pictures[key] = texture
  }

  let width, height, cell, columns, rows, lift, speed, aimed, nature, calm = [], small, sky, ground, floorAt, dark = isDark(), ratio = Math.min(devicePixelRatio, 2), view = WIDE
  const measure = () => {
    width = hero.clientWidth; height = hero.clientHeight
    small = matchMedia('(max-width: 760px)').matches
    view = matchMedia('(max-width: 559px)').matches ? TALL : WIDE
    columns = Math.round(width / (small ? 23 : 30)); cell = width / columns; rows = Math.ceil(height / cell)
    const count = columns * rows;
    [lift, speed, aimed] = [0, 0, 0].map(() => new Float32Array(count))
    nature = Float32Array.from({ length: count }, (_, i) => random(i + 1))
    ratio = Math.min(devicePixelRatio, 2)
  }
  const light = () => {
    const style = getComputedStyle(root)
    dark = isDark()
    sky = colour(getComputedStyle(hero).backgroundColor)
    floorAt = dark ? view.floor : 9
    ground = dark ? [68 / 255, 54 / 255, 214 / 255] : [0, 0, 0]
    return style
  }

  // Wishes are places where tiles should rise: the trail of the pointer, rings from a press and the opening sweep.
  const rings = [], pieces = [], flashes = []
  let trail = null, pointer = null, aim = [0, 0], lean = [0, 0], launched = 0, born = 0, count = 0
  const stroke = (x, y, power = 1) => {
    const from = trail || [x, y], far = Math.hypot(x - from[0], y - from[1]), steps = Math.min(24, Math.ceil(far / cell) || 1), reach = small ? 2.3 : 2.7
    for (let s = 1; s <= steps; s++) {
      const px = (from[0] + (x - from[0]) * s / steps) / cell, py = (from[1] + (y - from[1]) * s / steps) / cell
      for (let row = Math.max(0, Math.floor(py - reach)); row <= Math.min(rows - 1, py + reach); row++) for (let column = Math.max(0, Math.floor(px - reach)); column <= Math.min(columns - 1, px + reach); column++) {
        const near = 1 - Math.hypot(column + .5 - px, row + .5 - py) / reach, i = row * columns + column
        if (near > 0) aimed[i] = Math.max(aimed[i], near * near * (3 - 2 * near) * power)
      }
    }
    trail = [x, y]
  }
  const ring = (x, y, power = 1) => { rings.push({ x: x / cell, y: y / cell, power, at: performance.now() }); if (rings.length > 5) rings.shift() }

  const settle = (now, gap) => {
    const fade = Math.exp(-gap / .34), waves = rings.filter(one => now - one.at < 1900)
    rings.length = 0; rings.push(...waves)
    const sweep = (now - born - 250) / 1500
    for (let i = 0; i < aimed.length; i++) aimed[i] *= fade
    for (let part = 0; part < 2; part++) {
      const t = gap / 2
      for (let row = 0, i = 0; row < rows; row++) for (let column = 0; column < columns; column++, i++) {
        let wish = aimed[i]
        for (const one of waves) {
          const age = (now - one.at) / 1000, off = Math.hypot(column + .5 - one.x, row + .5 - one.y) - age * 17
          if (Math.abs(off) < 4) wish = Math.max(wish, Math.exp(-off * off * .42) * one.power * (1 - age / 1.9))
        }
        if (sweep > 0 && sweep < 1) { const off = (column + row * .55) / (columns + rows * .55) * 1.3 - .15 - sweep * 1.3 + .15; if (Math.abs(off) < .16) wish = Math.max(wish, Math.exp(-((off / .07) ** 2)) * .85) }
        const here = lift[i], around = (column ? lift[i - 1] : here) + (column < columns - 1 ? lift[i + 1] : here) + (row ? lift[i - columns] : here) + (row < rows - 1 ? lift[i + columns] : here) - 4 * here
        speed[i] += ((wish * (calm[i] ?? 1) * (.55 + .75 * nature[i]) - here) * (70 + 60 * nature[i]) + around * 30 - speed[i] * (9 + 5 * nature[i])) * t
      }
      for (let i = 0; i < lift.length; i++) lift[i] += speed[i] * t
    }
  }

  const frameOf = () => {
    const wide = view === TALL ? width + 20 : Math.max(width, 640) + 32, high = wide * view.shape
    return [(width - wide) / 2 - lean[0] * (small ? 8 : 14), height + 8 - high - lean[1] * 7, wide, high]
  }
  const step = now => {
    const flats = [], blocks = [], box = frameOf(), { LAPTOP, DESKTOP } = view
    if (now - launched > GAP && !document.hidden) { launched = now; pieces.push({ at: now, cell: [Math.floor(random(++count) * ACROSS), Math.floor(random(count * 3) * DOWN)], seed: count }) }
    // Where a piece belongs on one of the screens
    const on = ([x, y, w, h], [column, row]) => [box[0] + (x + (column + .5) / ACROSS * w) * box[2], box[1] + (y + (row + .5) / DOWN * h) * box[3]]
    for (let i = pieces.length - 1; i >= 0; i--) {
      const piece = pieces[i], u = (now - piece.at) / FLIGHT
      if (u >= 1) { flashes.push({ at: now, cell: piece.cell, seed: piece.seed }); pieces.splice(i, 1); continue }
      const t = soft(u) * .7 + u * .3, a = on(LAPTOP, piece.cell), d = on(DESKTOP, piece.cell), across = d[0] - a[0], mine = random(piece.seed * 7)
      const b = [a[0] + across * .3, a[1] - box[3] * (.02 + .12 * mine)], c = [d[0] - across * .34, d[1] + box[3] * (.16 - .2 * mine)]
      const bend = t => [0, 1].map(k => (1 - t) ** 3 * a[k] + 3 * (1 - t) ** 2 * t * b[k] + 3 * (1 - t) * t * t * c[k] + t ** 3 * d[k]), [x, y] = bend(t)
      const middle = Math.sin(t * Math.PI), half = (LAPTOP[2] * (1 - t) + DESKTOP[2] * t) * box[2] / ACROSS / 2, up = middle ** .8 * (small ? 70 : 110)
      const source = on(DESKTOP, piece.cell), span = DESKTOP[2] * box[2] / ACROSS / 2, whole = soft(u) * Math.PI * 2, tint = random(piece.seed * 11) * .9 + t * .2
      blocks.push([x, y, up + 1 - half * DEPTH, half * (1 - .1 * middle), whole * (mine < .5 ? 1 : -1), whole, middle * (mine - .5) * 1.4, -middle, ...source, span, tint])
      for (let k = 0; k < 9; k++) flats.push([...bend(Math.max(0, t - k * .02)), half * (3.2 - k * .24), up * .7, 1, middle * (1 - k / 9) * (dark ? .34 : .26), tint - k * .012, dark ? 0 : .5])
      if (u < .22) flats.push([...a, LAPTOP[2] * box[2] / ACROSS / 2, 0, 0, (1 - u / .22) * .75, tint, 0])
    }
    for (let i = flashes.length - 1; i >= 0; i--) {
      const flash = flashes[i], age = (now - flash.at) / 620
      if (age >= 1) { flashes.splice(i, 1); continue }
      flats.push([...on(DESKTOP, flash.cell), DESKTOP[2] * box[2] / ACROSS * (.8 + age * 1.6), 1, 1, (1 - age) ** 2 * (dark ? .9 : .7), random(flash.seed * 11) * .9 + .2, dark ? 0 : .5])
    }
    const flying = blocks.length, high = small ? 30 : 40
    for (let row = 0, i = 0; row < rows; row++) for (let column = 0; column < columns; column++, i++) {
      const here = lift[i]
      if (Math.abs(here) < .03) continue
      const x = (column + .5) * cell, y = (row + .5) * cell, up = here * high, hue = x / width * .42 + y / height * .12 + now / 24000
      const slopeX = ((column < columns - 1 ? lift[i + 1] : here) - (column ? lift[i - 1] : here)) * .62, slopeY = ((row < rows - 1 ? lift[i + columns] : here) - (row ? lift[i - columns] : here)) * .62
      const shown = soft(ramp(.03, .22, Math.abs(here)))
      if (shown > .001) flats.unshift([x, y, cell / 2 + .4, 0, 0, shown, hue, 0])
      if (here > .06) {
        flats.push([x, y, cell * 1.9, 2, 1, here * (dark ? .34 : .2), hue, dark ? 0 : .3])
        flats.push([x + up * .16, y + up * .42, cell / 2 + up * .22, 0, 2, Math.min(.34, here * .6), 0, .25 + Math.min(.6, here)])
      }
      blocks.push([x, y, up - cell / 2 * DEPTH, cell / 2 + (here > .02 ? 0 : .3), slopeY, -slopeX, (nature[i] - .5) * here * .3, clamp(0, here * 1.5, 1), x, y, cell / 2, hue])
    }
    return { flats, blocks, box, flying }
  }
  const paint = now => {
    const { flats, blocks, box } = step(now)
    const w = Math.round(width * ratio), h = Math.round(height * ratio)
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
    gl.viewport(0, 0, w, h)
    gl.clear(gl.DEPTH_BUFFER_BIT)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, pictures[dark + view.name])
    const use = ({ program, places }) => {
      gl.useProgram(program)
      gl.uniform2f(places.size, width, height); gl.uniform4fv(places.box, box); gl.uniform3fv(places.sky, sky); gl.uniform3fv(places.ground, ground)
      gl.uniform1f(places.dark, +dark); gl.uniform1f(places.floorAt, floorAt); gl.uniform1f(places.time, now / 1000); gl.uniform1i(places.photo, 0)
    }
    const send = (array, list, parts, shape, vertices) => {
      if (!list.length) return
      gl.bindVertexArray(array)
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list.flat()), gl.STREAM_DRAW)
      for (let i = 0; i < parts; i++) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, parts * 16, i * 16)
      gl.drawArraysInstanced(shape, 0, vertices, list.length)
    }
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND)
    use(programs.back); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    use(programs.flat); send(flatArray, flats, 2, gl.TRIANGLE_STRIP, 4)
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST)
    use(programs.block); send(blockArray, blocks, 3, gl.TRIANGLES, 36)
  }

  let frame = 0, last = 0, visible = true, slow = 0, middles = []
  const follow = () => letters.forEach((letter, i) => {
    const [x, y, wide] = middles[i] || []
    if (!wide) return
    const away = pointer ? [x - pointer[0], y - pointer[1]] : [0, 0], push = pointer ? Math.max(0, 1 - Math.hypot(...away) / (wide * 2.2)) ** 2 : 0
    const was = letter.at ||= [0, 0], goal = [lean[0] * 5 + Math.sign(away[0]) * push * 10, lean[1] * 3 - push * 16]
    if (Math.abs(goal[0] - was[0]) + Math.abs(goal[1] - was[1]) < .02) return
    goal.forEach((n, k) => { was[k] += (n - was[k]) * .14 })
    letter.style.translate = `${was[0].toFixed(2)}px ${was[1].toFixed(2)}px`
  })
  let skipped = 0
  const tick = now => {
    frame = 0
    // While blocks cover the whole page nobody sees it, so it is drawn now and then. Time runs on, so nothing pauses.
    const hidden = root.classList.contains('covered') && ++skipped % 4
    const span = now - (last || now), gap = Math.min(span, 34) / 1000, ease = 1 - Math.exp(-gap * 6)
    last = now; born ||= now
    aim.forEach((n, i) => { lean[i] += (n - lean[i]) * ease })
    settle(now, gap)
    if (!hidden) { paint(now); follow() }
    hero.classList.add('live')
    // Draw fewer pixels if this device can't keep up.
    slow = span > 21 && span < 200 ? slow + 1 : Math.max(0, slow - .5)
    if (slow > 16 && ratio > 1) { ratio = Math.max(1, ratio * .85); slow = 0 }
    if (visible && !document.hidden) frame = requestAnimationFrame(tick)
  }
  const wake = () => { if (visible && !document.hidden && !frame) { last = 0; frame = requestAnimationFrame(tick) } }
  const locate = () => {
    const base = canvas.getBoundingClientRect()
    middles = letters.map(letter => { const box = letter.getBoundingClientRect(), [dx, dy] = letter.at || [0, 0]; return [box.left - base.left + box.width / 2 - dx, box.top - base.top + box.height / 2 - dy, box.width] })
    // Tiles stay low behind the words, so they're easy to read.
    const words = [...hero.querySelectorAll('h1, .lead, .buttons')].map(element => {
      const range = document.createRange()
      range.selectNodeContents(element)
      const box = range.getBoundingClientRect()
      return [box.left - base.left, box.top - base.top, box.right - base.left, box.bottom - base.top]
    })
    calm = Float32Array.from({ length: columns * rows }, (_, i) => {
      const x = (i % columns + .5) * cell, y = (Math.floor(i / columns) + .5) * cell
      return Math.min(1, ...words.map(([left, top, right, bottom]) => .2 + Math.hypot(Math.max(left - x, 0, x - right), Math.max(top - y, 0, y - bottom)) / cell * .3))
    })
  }

  measure(); light()
  await fetchPicture(dark)
  wake()
  document.fonts.ready.then(() => setTimeout(locate, 900))
  new ResizeObserver(() => { if (hero.clientWidth !== width || Math.abs(hero.clientHeight - height) > 2) { const before = view; measure(); locate(); if (view !== before) swap() } }).observe(hero)
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; wake() }).observe(hero)
  addEventListener('visibilitychange', wake)
  const swap = () => {
    const next = isDark()
    if (!pictures[next + view.name]) {
      // Until the other picture is here, the transfer carries on with this one.
      if (!pictures[dark + view.name]) { hero.classList.remove('live'); cancelAnimationFrame(frame); frame = 0 }
      fetchPicture(next).then(() => { light(); wake() })
      return
    }
    light(); paint(performance.now())
  }
  addEventListener('themechange', swap)
  night.addEventListener('change', swap)
  for (const name of ['pointerenter', 'focus']) document.querySelector('.theme').addEventListener(name, () => fetchPicture(!isDark()).catch(() => {}))

  const spot = event => { const box = canvas.getBoundingClientRect(), k = width / box.width; return [(event.clientX - box.left) * k, (event.clientY - box.top) * k] }
  hero.addEventListener('pointermove', event => {
    pointer = event.pointerType === 'touch' ? null : spot(event)
    aim = [event.clientX / innerWidth * 2 - 1, event.clientY / innerHeight * 2 - 1]
    stroke(...spot(event))
  }, { passive: true })
  hero.addEventListener('pointerdown', event => { trail = null; ring(...spot(event)) }, { passive: true })
  for (const name of ['pointerleave', 'pointercancel']) hero.addEventListener(name, event => { trail = pointer = null; if (event.pointerType !== 'touch') aim = [0, 0] })
  // Phones lean the picture when they are tilted, where that needs no permission.
  if (matchMedia('(hover: none)').matches && typeof DeviceOrientationEvent !== 'undefined' && !DeviceOrientationEvent.requestPermission) {
    let start
    addEventListener('deviceorientation', event => {
      if (event.gamma === null || !visible) return
      start ||= [event.gamma, event.beta]
      aim = [clamp(-1, (event.gamma - start[0]) / 22, 1), clamp(-1, (event.beta - start[1]) / 22, 1)]
    })
  }
}
