// A small WebGL 2 renderer for one shape, a box with rounded edges.
// Everything in the 3D scenes is made from it, with one light, soft shadows and no library.

const FLOATS = 19 // position 3, rotation 4, half size 3, radius 1, colour 3, picture 4, glow 1
const MAX = 160
const SHADOW = 1024

const transform = `
layout(location=0) in vec3 corner; layout(location=1) in vec3 direction;
layout(location=2) in vec3 place; layout(location=3) in vec4 turn; layout(location=4) in vec4 size;
vec3 spin(vec3 v, vec4 q) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
vec3 local() { return corner * (size.xyz - size.w) + direction * size.w; }`

const objectVertex = `#version 300 es
${transform}
layout(location=5) in vec3 tint; layout(location=6) in vec4 part; layout(location=7) in float glow;
uniform mat4 view, light;
out vec3 world, normal, colour, inside; out vec4 seen, window; out float heat, facing;
void main() {
  vec3 p = local();
  world = spin(p, turn) + place; normal = spin(direction, turn);
  colour = tint; window = part; heat = glow; facing = direction.z; inside = p / size.xyz;
  seen = light * vec4(world + normal * .02, 1.);
  gl_Position = view * vec4(world, 1.);
}`

const shadowLookup = `
uniform highp sampler2DShadow depths;
float lit(vec4 seen) {
  vec3 p = seen.xyz / seen.w * .5 + .5; float sum = 0.;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++)
    sum += texture(depths, vec3(p.xy + vec2(x, y) * 1.4 / ${SHADOW}., p.z - .0016));
  return sum / 9.;
}`

const objectFragment = `#version 300 es
precision highp float;
in vec3 world, normal, colour, inside; in vec4 seen, window; in float heat, facing;
uniform vec3 eye; uniform float day; uniform sampler2D picture;
${shadowLookup}
out vec4 result;
vec3 room(vec3 d) {
  float top = smoothstep(.5, .95, dot(d, normalize(vec3(-.4, .8, .45))));
  float side = smoothstep(.75, .97, dot(d, normalize(vec3(.95, .2, .25))));
  return mix(vec3(.05, .06, .1), vec3(.5, .55, .65), day) * (.5 + .5 * d.y) + top * 1.1 + side * vec3(.4, .5, .9);
}
void main() {
  vec3 n = normalize(normal), v = normalize(eye - world), l = normalize(vec3(-.45, .85, .6));
  float shade = lit(seen), key = max(dot(n, l), 0.) * shade, edge = pow(1. - max(dot(n, v), 0.), 4.);
  vec3 base = colour; float screen = 0.;
  if (window.z > 0.) {
    vec2 at = window.xy + (vec2(inside.x, -inside.y) * .5 + .5) * window.zw;
    screen = smoothstep(.6, .95, facing);
    base = mix(colour, pow(texture(picture, at).rgb, vec3(2.2)), screen);
  }
  vec3 c = base * (key * 1.9 + mix(.3, .62, day) + .22 * n.y + .4 * max(dot(n, normalize(vec3(.9, .1, .4))), 0.));
  c = mix(c, base * 1.15, screen * .8);
  c += room(reflect(-v, n)) * (.045 + .5 * edge) * (1. - screen * .75);
  c = mix(c, vec3(1., .18, .05) * (.75 + .5 * key), heat);
  c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14);
  result = vec4(pow(clamp(c, 0., 1.), vec3(1. / 2.2)), 1.);
}`

const floorVertex = `#version 300 es
uniform mat4 view, light; out vec4 seen; out vec2 at;
void main() {
  at = vec2(gl_VertexID % 2, gl_VertexID / 2) * 2. - 1.;
  vec4 p = vec4(at.x * 11., 0., at.y * 7., 1.);
  seen = light * p; gl_Position = view * p;
}`
const floorFragment = `#version 300 es
precision highp float;
in vec4 seen; in vec2 at; uniform float day;
${shadowLookup}
out vec4 result;
void main() {
  float a = (1. - lit(seen)) * mix(.62, .2, day) * smoothstep(1., .6, length(at));
  result = vec4(vec3(.04, .05, .12) * a * day, a);
}`
const shadowVertex = `#version 300 es
${transform}
uniform mat4 light;
void main() { gl_Position = light * vec4(spin(local(), turn) + place, 1.); }`
const shadowFragment = '#version 300 es\nprecision highp float; void main() {}'

// Each face is a grid. Vertices near an edge bend outwards to round it.
const roundedBox = () => {
  const bend = 3, side = 2 * bend + 2, points = [], order = []
  for (let face = 0; face < 6; face++) {
    const axis = face >> 1, sign = face & 1 ? 1 : -1, first = points.length / 6
    for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
      const along = i => i <= bend ? [-1, -Math.tan(Math.PI / 4 * (1 - i / bend))] : [1, Math.tan(Math.PI / 4 * (i - bend - 1) / bend)]
      const [cornerX, leanX] = along(x), [cornerY, leanY] = along(y), length = Math.hypot(leanX, leanY, 1)
      const corner = [], lean = []
      corner[axis] = sign; lean[axis] = sign / length
      corner[(axis + 1) % 3] = cornerX; lean[(axis + 1) % 3] = leanX / length
      corner[(axis + 2) % 3] = cornerY; lean[(axis + 2) % 3] = leanY / length
      points.push(...corner, ...lean)
      if (x < side - 1 && y < side - 1) {
        const a = first + y * side + x, b = a + 1, c = a + side, d = c + 1
        order.push(...(sign > 0 ? [a, b, d, a, d, c] : [a, d, b, a, c, d]))
      }
    }
  }
  return [new Float32Array(points), new Uint16Array(order)]
}

const multiply = (a, b) => {
  const out = new Float32Array(16)
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) out[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]
  return out
}
const unit = v => { const l = Math.hypot(...v) || 1; return v.map(n => n / l) }
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const look = (eye, target) => {
  const z = unit(eye.map((n, i) => n - target[i])), x = unit(cross([0, 1, 0], z)), y = cross(z, x)
  const slide = a => -(a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2])
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, slide(x), slide(y), slide(z), 1])
}
const perspective = (zoom, aspect, near, far) => new Float32Array([
  zoom / aspect, 0, 0, 0, 0, zoom, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0])
const flat = (w, h, near, far) => new Float32Array([
  1 / w, 0, 0, 0, 0, 1 / h, 0, 0, 0, 0, 2 / (near - far), 0, 0, 0, (far + near) / (near - far), 1])

// Rotations, stored as quaternions
export const turn = (axis, angle) => {
  const s = Math.sin(angle / 2), [x, y, z] = unit(axis)
  return [x * s, y * s, z * s, Math.cos(angle / 2)]
}
export const join = ([ax, ay, az, aw], [bx, by, bz, bw]) => [
  aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx,
  aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz]
export const move = (v, q) => {
  const t = cross(q, v).map(n => n * 2), u = cross(q, t)
  return v.map((n, i) => n + q[3] * t[i] + u[i])
}
export const blend = (a, b, t) => {
  const sign = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1
  return unit(a.map((n, i) => n + (b[i] * sign - n) * t))
}
export const colour = hex => [16, 8, 0].map(shift => ((hex >> shift & 255) / 255) ** 2.2)

export function createScene(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'high-performance' })
  if (!gl) return null
  const build = (vertex, fragment) => {
    const program = gl.createProgram()
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type)
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null
    const names = {}
    for (let i = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i--;) {
      const { name } = gl.getActiveUniform(program, i)
      names[name] = gl.getUniformLocation(program, name)
    }
    return { program, names }
  }
  const objects = build(objectVertex, objectFragment)
  const floor = build(floorVertex, floorFragment)
  const shadows = build(shadowVertex, shadowFragment)
  if (!objects || !floor || !shadows) return null

  const [points, order] = roundedBox()
  const shape = gl.createVertexArray(), empty = gl.createVertexArray()
  gl.bindVertexArray(shape)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0)
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, order, gl.STATIC_DRAW)
  const boxes = new Float32Array(MAX * FLOATS), buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, boxes.byteLength, gl.DYNAMIC_DRAW)
  let offset = 0
  ;[3, 4, 4, 3, 4, 1].forEach((count, i) => {
    gl.enableVertexAttribArray(i + 2)
    gl.vertexAttribPointer(i + 2, count, gl.FLOAT, false, FLOATS * 4, offset)
    gl.vertexAttribDivisor(i + 2, 1)
    offset += count * 4
  })

  const depths = gl.createTexture(), target = gl.createFramebuffer()
  gl.bindTexture(gl.TEXTURE_2D, depths)
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE)
  for (const name of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, name, gl.LINEAR)
  for (const name of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, name, gl.CLAMP_TO_EDGE)
  gl.bindFramebuffer(gl.FRAMEBUFFER, target)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depths, 0)

  const picture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, picture)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([30, 40, 90, 255]))
  const light = multiply(flat(9, 7, 1, 30), look([-6.75, 12.75, 9], [0, 1, 0]))
  let count = 0

  return {
    async setPicture(url) {
      const image = new Image()
      image.src = url
      await image.decode()
      gl.bindTexture(gl.TEXTURE_2D, picture)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
      gl.generateMipmap(gl.TEXTURE_2D)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
      for (const name of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, name, gl.CLAMP_TO_EDGE)
    },
    begin() { count = 0 },
    box(place, rotation, half, radius, tint, part = [0, 0, 0, 0], glow = 0) {
      if (count < MAX) boxes.set([...place, ...rotation, ...half, radius, ...tint, ...part, glow], count++ * FLOATS)
    },
    draw({ eye, target: aim, zoom, day, shift = [0, 0] }) {
      const ratio = Math.min(devicePixelRatio, 1.75)
      const width = Math.round(canvas.clientWidth * ratio), height = Math.round(canvas.clientHeight * ratio)
      if (!width || !height) return
      if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height }
      const lens = perspective(zoom, width / height, .5, 60)
      lens[8] = -shift[0]; lens[9] = -shift[1]
      const view = multiply(lens, look(eye, aim))

      gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, boxes, 0, count * FLOATS)
      gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND)
      gl.bindVertexArray(shape)
      gl.bindFramebuffer(gl.FRAMEBUFFER, target)
      gl.viewport(0, 0, SHADOW, SHADOW); gl.clear(gl.DEPTH_BUFFER_BIT)
      gl.useProgram(shadows.program)
      gl.uniformMatrix4fv(shadows.names.light, false, light)
      gl.drawElementsInstanced(gl.TRIANGLES, order.length, gl.UNSIGNED_SHORT, 0, count)

      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.viewport(0, 0, width, height)
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, depths)
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, picture)
      gl.useProgram(objects.program)
      gl.uniformMatrix4fv(objects.names.view, false, view)
      gl.uniformMatrix4fv(objects.names.light, false, light)
      gl.uniform3fv(objects.names.eye, eye)
      gl.uniform1f(objects.names.day, day)
      gl.uniform1i(objects.names.depths, 0); gl.uniform1i(objects.names.picture, 1)
      gl.drawElementsInstanced(gl.TRIANGLES, order.length, gl.UNSIGNED_SHORT, 0, count)

      gl.bindVertexArray(empty)
      gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      gl.useProgram(floor.program)
      gl.uniformMatrix4fv(floor.names.view, false, view)
      gl.uniformMatrix4fv(floor.names.light, false, light)
      gl.uniform1f(floor.names.day, day)
      gl.uniform1i(floor.names.depths, 0)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      gl.activeTexture(gl.TEXTURE1)
    },
  }
}
