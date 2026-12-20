// A small WebGL 2 renderer for the recovery scene: rounded slabs on a polished desk
// in front of a landscape. The landscape also lights the scene. There is no library.

const FLOATS = 24 // position 3, rotation 4, half size 3, bevel 1, colour 3, roughness 1, picture 4, glow 3, brightness 1, corner 1

// Looks up the landscape in a direction, sharper or softer, in linear light.
const surroundings = `
uniform sampler2D picture; uniform float day;
uniform vec4 lamps[3]; uniform vec3 lampColours[3];
uniform highp sampler2DShadow shadows; uniform mat4 sun; uniform float shaded;
const vec3 SUN = vec3(-.3665, .7855, .4985);
vec2 toward(vec3 d) { return vec2(atan(d.x, -d.z) / 1.7 + .5, clamp(.485 - asin(clamp(d.y, -1., 1.)) / 1.05, .03, .97)); }
vec3 around(vec3 d, float soft) { return pow(textureLod(picture, toward(d), soft).rgb, vec3(2.2)); }
vec3 lit(vec3 at, vec3 n) {
  vec3 sum = vec3(0.);
  for (int i = 0; i < 3; i++) {
    vec3 l = lamps[i].xyz - at; float far = dot(l, l);
    sum += lampColours[i] * max(dot(n, l) * inversesqrt(far) * .8 + .2, 0.) * lamps[i].w / (1. + far * 1.3);
  }
  return sum;
}
// How much of the sun reaches a place. Twelve looks around it make the edge of a shadow soft.
float sunlit(vec3 at, vec3 n, float soft) {
  if (shaded < .5) return 1.;
  vec3 p = (sun * vec4(at + n * .022, 1.)).xyz * .5 + .5;
  if (p.z > 1. || any(lessThan(p.xy, vec2(0.))) || any(greaterThan(p.xy, vec2(1.)))) return 1.;
  float sum = 0.;
  for (int i = 0; i < 12; i++) {
    float turn = float(i) * 2.39996, reach = sqrt((float(i) + .5) / 12.) * soft;
    sum += texture(shadows, vec3(p.xy + vec2(cos(turn), sin(turn)) * reach, p.z - .0006));
  }
  vec2 edge = smoothstep(vec2(0.), vec2(.06), min(p.xy, 1. - p.xy));
  return mix(1., sum / 12., edge.x * edge.y);
}
// A soft box: a bright panel in the direction d, seen in a reflection r
float panel(vec3 r, vec3 d, vec3 side, vec2 size, float soft) {
  float ahead = dot(r, d); if (ahead <= .05) return 0.;
  vec2 p = abs(vec2(dot(r, side), dot(r, cross(d, side))) / ahead) - size;
  vec2 a = 1. - smoothstep(vec2(-soft), vec2(soft), p);
  return a.x * a.y;
}
vec3 finish(vec3 c) { c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14); return pow(clamp(c, 0., 1.), vec3(1. / 2.2)); }
float grain(vec2 p) { return (fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))) - .5) / 255.; }`

// A slab is thin along z. Its outline has round corners and its edges are bevelled.
const slabVertex = `#version 300 es
layout(location=0) in vec4 outline; layout(location=1) in vec4 profile;
layout(location=2) in vec3 place; layout(location=3) in vec4 turn; layout(location=4) in vec4 size;
layout(location=5) in vec4 tint; layout(location=6) in vec4 part; layout(location=7) in vec4 light; layout(location=8) in float corner;
uniform mat4 view;
out vec3 world, normal, inside; out vec4 colour, window, glow; out float facing;
vec3 spin(vec3 v, vec4 q) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void main() {
  float round = min(corner, min(size.x, size.y)), bevel = min(size.w, min(size.z, round));
  vec3 p = vec3((outline.xy * (size.xy - round) + outline.zw * (round - bevel + bevel * profile.x)) * profile.z, profile.w * (size.z - bevel) + profile.y * bevel);
  vec3 n = profile.z > .5 ? vec3(outline.zw * profile.x, profile.y) : vec3(0., 0., profile.w);
  world = spin(p, turn) + place; normal = spin(n, turn);
  colour = tint; window = part; glow = light; facing = n.z; inside = p / size.xyz;
  gl_Position = view * vec4(world, 1.);
}`
const slabFragment = `#version 300 es
precision highp float;
in vec3 world, normal, inside; in vec4 colour, window, glow; in float facing;
uniform vec3 eye; uniform sampler2D details; uniform float clear;
${surroundings}
out vec4 result;
void main() {
  vec3 n = normalize(normal), v = normalize(eye - world), r = reflect(-v, n);
  float metal = step(colour.a, 0.), rough = abs(colour.a), side = max(dot(n, v), 0.);
  float near = mix(.4, 1., clamp(world.y * 1.1 + .4 + .5 * n.y, 0., 1.));
  float facingSun = max(dot(n, SUN), 0.), open = facingSun > 0. ? sunlit(world, n, .0032) : 0.;
  float soft = .05 + rough * .75, dull = mix(1., .55, rough);
  vec3 shine = mix(around(r, 2. + rough * 6.5) * mix(1.4, 1., day), mix(vec3(.03, .035, .07), vec3(.42, .50, .58), day), smoothstep(.04, -.22, r.y)); // the desk, for reflections that point down
  shine += panel(r, normalize(vec3(-.45, .80, .38)), normalize(vec3(.65, 0., .76)), vec2(.62, .20), soft) * mix(vec3(1.5, 1.7, 2.5), vec3(1.7), day) * dull * mix(.45, 1., open);
  shine += panel(r, normalize(vec3(.92, .30, .26)), vec3(0., 1., 0.), vec2(.55, .10), soft) * mix(vec3(1., .8, 2.1), vec3(1.5), day) * dull;
  vec3 ambient = around(n, 8.) * mix(1.1, .62, day) + mix(vec3(.05, .06, .10), vec3(.20, .23, .28), day) * (.72 + .28 * n.y);
  // The sun's own highlight, tighter on smooth surfaces
  vec3 h = normalize(v + SUN); float tight = max(rough * rough, .012), spread = dot(n, h) * dot(n, h) * (tight * tight - 1.) + 1.;
  float spark = min(tight * tight / (3.14159 * spread * spread), 14.) * facingSun * open;
  vec3 sunshine = mix(vec3(.62, .66, .95), vec3(1.62, 1.5, 1.36), day);
  vec3 body = colour.rgb * (ambient + facingSun * open * sunshine + lit(world, n) * mix(1., 1.8, metal));
  // Tinted glass: light comes through where a block is thin and on the side away from the sun.
  float rim = smoothstep(.5, 1., max(abs(inside.x), abs(inside.y)));
  body += pow(colour.rgb, vec3(mix(.7, 1.15, day))) * clear * (pow(1. - side, 1.5) * .5 + .34 * (.5 - .5 * dot(n, SUN)) + .16 * rim) * mix(.75, .7, day);
  vec3 fresnel = mix(vec3(.04 + .05 * clear), colour.rgb, metal) + (1. - rough) * pow(1. - side, 5.) * .7;
  vec3 c = finish((body * mix(1., .40, metal) + (shine + sunshine * spark * .55) * fresnel) * near);
  if (window.z != 0.) {
    vec2 at = window.xy + (vec2(inside.x, -inside.y) * .5 + .5) * vec2(abs(window.z), window.w);
    float face = smoothstep(.6, .95, abs(facing));
    // Glass over the picture keeps a trace of the reflections.
    if (window.z > 0.) c = mix(c, texture(picture, at).rgb + shine * (.012 + .5 * pow(1. - side, 4.)), face * glow.a);
    else { vec4 mark = texture(details, at); c = mix(c, mark.rgb / max(mark.a, .004), mark.a * face * glow.a); }
  }
  result = vec4(c + glow.rgb + grain(gl_FragCoord.xy), 1.);
}`

// Seen from the sun, to find out what is in the shade
const shadeVertex = `#version 300 es
layout(location=0) in vec4 outline; layout(location=1) in vec4 profile;
layout(location=2) in vec3 place; layout(location=3) in vec4 turn; layout(location=4) in vec4 size; layout(location=8) in float corner;
uniform mat4 sun;
vec3 spin(vec3 v, vec4 q) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void main() {
  float round = min(corner, min(size.x, size.y)), bevel = min(size.w, min(size.z, round));
  vec3 p = vec3((outline.xy * (size.xy - round) + outline.zw * (round - bevel + bevel * profile.x)) * profile.z, profile.w * (size.z - bevel) + profile.y * bevel);
  gl_Position = sun * vec4(spin(p, turn) + place, 1.);
}`
const shadeFragment = `#version 300 es
void main() {}`

// A floor you only see where something throws a shadow on it, for see-through canvases
const floorVertex = `#version 300 es
uniform mat4 view; out vec3 world;
void main() { world = vec3((float(gl_VertexID % 2) * 2. - 1.) * 12., 0., float(gl_VertexID / 2) * 20. - 10.); gl_Position = view * vec4(world, 1.); }`
const floorFragment = `#version 300 es
precision highp float;
in vec3 world;
${surroundings}
out vec4 result;
void main() { result = vec4(mix(vec3(0.), vec3(.20, .16, .48), day), 1.) * ((1. - sunlit(world, vec3(0., 1., 0.), .034)) * mix(.5, .27, day) * smoothstep(5.4, 1.2, length((world.xz - vec2(1.4, -1.6)) * vec2(1., 1.25)))); }` // premultiplied

const coverVertex = `#version 300 es
uniform vec3 right, up, ahead; out vec3 ray;
void main() {
  vec2 p = vec2(gl_VertexID % 2, gl_VertexID / 2) * 4. - 1.;
  ray = ahead + right * p.x + up * p.y; gl_Position = vec4(p, 1., 1.);
}`
const coverFragment = `#version 300 es
precision highp float;
in vec3 ray;
${surroundings}
out vec4 result;
void main() {
  vec2 at = toward(normalize(ray)); vec3 sum = vec3(0.);
  for (int i = 0; i < 12; i++) {
    float turn = float(i) * 2.39996, reach = sqrt((float(i) + .5) / 12.) * .02;
    sum += textureLod(picture, at + vec2(cos(turn), sin(turn) * 1.78) * reach, 3.6).rgb;
  }
  result = vec4(mix(sum / 12. * .62, mix(sum / 12., vec3(.87, .93, .98), .56), day) + grain(gl_FragCoord.xy), 1.);
}`

const deskVertex = `#version 300 es
uniform mat4 view; out vec3 world;
void main() {
  world = vec3((float(gl_VertexID % 2) * 2. - 1.) * 40., 0., gl_VertexID / 2 == 0 ? -3.6 : 16.);
  gl_Position = view * vec4(world, 1.);
}`
const deskFragment = `#version 300 es
precision highp float;
in vec3 world; uniform vec3 eye; uniform vec2 screen; uniform sampler2D mirror;
uniform vec4 feet[5]; uniform vec4 shape[5]; uniform vec4 ripple; uniform vec4 rippleColour;
${surroundings}
out vec4 result;
float shade(vec4 foot, vec4 form) {
  vec2 p = world.xz - foot.xy; float s = sin(foot.z), c = cos(foot.z);
  p = vec2(p.x * c - p.y * s, p.x * s + p.y * c);
  vec2 a = smoothstep(vec2(-form.z), vec2(form.z), p + form.xy) * (1. - smoothstep(vec2(-form.z), vec2(form.z), p - form.xy));
  return a.x * a.y * form.w;
}
void main() {
  vec3 v = normalize(eye - world), r = reflect(-v, vec3(0., 1., 0.));
  vec2 at = gl_FragCoord.xy / screen;
  vec4 seen = vec4(0.);
  for (int i = 0; i < 9; i++) {
    vec2 o = vec2(i % 3 - 1, i / 3 - 1);
    seen += textureLod(mirror, at + o * vec2(.0035, .0075), 1.6);
  }
  seen /= 9.;
  vec4 wash = textureLod(mirror, at + vec2(0., .02), 5.4);
  float dark = 1.; for (int i = 0; i < 5; i++) dark *= 1. - shade(feet[i], shape[i]);
  float fresnel = mix(.10, .16, day) + .84 * pow(1. - max(v.y, 0.), 4.);
  vec3 sky = around(r, 5.2);
  vec3 reflected = mix(sky, pow(max(seen.rgb, 0.), vec3(2.2)), clamp(seen.a, 0., 1.));
  float open = sunlit(world, vec3(0., 1., 0.), .0065);
  vec3 stone = mix(vec3(.010, .013, .024), vec3(.29, .37, .47), day);
  vec3 c = stone * (mix(.40, .22, day) + .5 * around(vec3(0., 1., 0.), 8.) + mix(.75, 1.0, day) * open) * dark + reflected * fresnel * mix(.9, .8, day) * mix(1., dark * (.5 + .5 * open), .35);
  c += pow(wash.rgb, vec3(2.)) * mix(.20, .05, day) + lit(world, vec3(0., 1., 0.)) * mix(.10, .16, day) * dark;
  // A ring of light that runs out across the desk
  float ring = (distance(world.xz, ripple.xy) - ripple.z) / (.10 + ripple.z * .10);
  c += rippleColour.rgb * (exp(-ring * ring * 5.) + .35 * exp(-ring * ring * .7)) * ripple.w * mix(.75, .5, day) * mix(.5, 1., dark);
  float back = world.z + 3.6, edge = fwidth(world.z);
  c += sky * smoothstep(.09 + edge, .0, back) * .6;
  result = vec4(finish(c) + grain(gl_FragCoord.xy), 1.) * clamp(back / edge, 0., 1.);
}`

// Soft round shadows under pieces that have fallen
const spotVertex = `#version 300 es
layout(location=0) in vec4 spot; uniform mat4 view; out vec2 at; out float dark;
void main() {
  at = vec2(gl_VertexID % 2, gl_VertexID / 2) * 2. - 1.; dark = spot.w;
  gl_Position = view * vec4(spot.x + at.x * spot.z, .004, spot.y + at.y * spot.z, 1.);
}`
const spotFragment = `#version 300 es
precision highp float; in vec2 at; in float dark; out vec4 result;
void main() { float d = max(0., 1. - dot(at, at)); result = vec4(0., 0., 0., d * d * dark); }`

// The connection: a few fine threads that follow one arc and twist around each other
const THREADS = 6, STEPS = 72
const threadVertex = `#version 300 es
uniform mat4 view; uniform vec2 screen; uniform vec3 from, over, to; uniform float time, swell;
out float along, across, thread;
vec3 path(float t) {
  vec3 p = mix(mix(from, over, t), mix(over, to, t), t);
  float w = sin(t * 3.14159), a = thread * 1.0472 + t * 7. - time * .9;
  return p + vec3(.25 * cos(a), cos(a), sin(a)) * w * (.10 + .05 * sin(thread * 2.1 + time * .7)) * swell;
}
void main() {
  thread = float(gl_InstanceID); along = float(gl_VertexID / 2) / ${STEPS}.; across = float(gl_VertexID % 2) * 2. - 1.;
  vec4 a = view * vec4(path(along), 1.), b = view * vec4(path(along + .004), 1.);
  vec2 way = normalize((b.xy / b.w - a.xy / a.w) * screen);
  float width = (gl_InstanceID == 0 ? 26. : 9.) * screen.y / 900. * 11. / max(a.w, 3.);
  a.xy += vec2(-way.y, way.x) * across * width / screen * a.w;
  gl_Position = a;
}`
const threadFragment = `#version 300 es
precision highp float;
in float along, across, thread; uniform vec4 span; uniform float time, power, hurt, day;
out vec4 result;
void main() {
  float shown = along < span.x || along > span.y ? 0. : 1.;
  if (along > span.z && along < span.w) shown = 0.;
  float ends = smoothstep(0., .05, along) * smoothstep(1., .95, along);
  float tip = max(smoothstep(.05, 0., abs(along - span.y)) * step(span.y, .995), smoothstep(.04, 0., min(abs(along - span.z), abs(along - span.w))) * step(span.z, span.w - .001));
  float core = exp(-across * across * 26.), halo = exp(-across * across * 4.) * .30 * (thread < .5 ? 1. : .35);
  float beat = fract(along * 2.4 - time * .42 + thread * .37); beat = smoothstep(.0, .8, beat) * smoothstep(1., .86, beat);
  vec3 c = mix(vec3(.47, .40, 1.), vec3(.20, .84, .95), smoothstep(.1, .9, along));
  c = mix(c, vec3(1., .42, .30), hurt);
  float a = (core * (.30 + .9 * beat) + halo * (.6 + .5 * beat) + tip * core * 1.5) * shown * ends * power * (1. - across * across);
  c = mix(c, vec3(1.), clamp(core * beat * .55 + tip * .6, 0., 1.) * (1. - day * .6));
  a = clamp(a * mix(1., 1.5, day), 0., 1.);
  result = vec4(c * a, a * mix(.25, 1., day));
}`

// Light trails behind flying pieces. Each one is a short chain of straight parts.
const trailVertex = `#version 300 es
layout(location=0) in vec4 start; layout(location=1) in vec4 finish; layout(location=2) in float hue;
uniform mat4 view; uniform vec2 screen; out float across, strength, colour;
void main() {
  float end = float(gl_VertexID / 2); across = float(gl_VertexID % 2) * 2. - 1.;
  vec4 a = view * vec4(start.xyz, 1.), b = view * vec4(finish.xyz, 1.), p = mix(a, b, end);
  vec2 way = normalize((b.xy / b.w - a.xy / a.w) * screen + vec2(.0001));
  strength = mix(start.w, finish.w, end); colour = hue;
  p.xy += vec2(-way.y, way.x) * across * (3. + 15. * strength) * screen.y / 900. * 9. / max(p.w, 3.) / screen * p.w;
  gl_Position = p;
}`
const trailFragment = `#version 300 es
precision highp float; in float across, strength, colour; uniform float day; out vec4 result;
void main() {
  vec3 c = mix(vec3(.50, .42, 1.), vec3(.22, .86, .96), colour);
  float a = exp(-across * across * 5.) * (1. - across * across) * strength * strength * mix(.55, .8, day);
  result = vec4(mix(c, vec3(1.), .35 * strength * (1. - day)) * a, a * mix(.1, .9, day));
}`

// Dust that drifts through the light
const DUST = 120
const dustVertex = `#version 300 es
uniform mat4 view; uniform vec2 screen; uniform float time; out float bright;
float h(float n) { return fract(sin(n * 91.7) * 43758.5453); }
void main() {
  float n = float(gl_VertexID) + 1.;
  vec3 p = vec3((h(n) - .5) * 15., fract(h(n * 2.3) + time * (.006 + .01 * h(n * 5.1))) * 5.4, -2.6 + h(n * 3.7) * 9.);
  p.x += sin(time * .23 + n) * .3; p.z += cos(time * .19 + n * 1.7) * .3;
  gl_Position = view * vec4(p, 1.);
  float near = abs(gl_Position.w - 8.) / 8.;
  gl_PointSize = clamp((1.4 + near * 7.) * screen.y / 900., 1., 22.);
  bright = (.16 + .5 * h(n * 7.9)) / (1. + near * near * 9.) * smoothstep(.0, .5, p.y) * smoothstep(5.4, 4., p.y) * smoothstep(1., 2.4, gl_Position.w);
}`
const dustFragment = `#version 300 es
precision highp float; in float bright; uniform float day; out vec4 result;
void main() {
  float d = length(gl_PointCoord - .5) * 2., a = smoothstep(1., .55, d) * bright;
  result = vec4(mix(vec3(.62, .70, 1.), vec3(1.), day) * a, a * day * .6);
}`

// Rings of points from the front face, round the edge, to the back face.
const slabMesh = (corners, bevels) => {
  const points = [], order = [], rings = []
  for (let i = 0; i <= bevels; i++) rings.push([1, Math.PI / 2 * (1 - i / bevels)])
  for (let i = 0; i <= bevels; i++) rings.push([-1, -Math.PI / 2 * i / bevels])
  const round = 4 * (corners + 1)
  for (const [side, angle] of rings) for (let i = 0; i < round; i++) {
    const quarter = Math.floor(i / (corners + 1)), a = (quarter + i % (corners + 1) / corners) * Math.PI / 2
    points.push(quarter === 1 || quarter === 2 ? -1 : 1, quarter > 1 ? -1 : 1, Math.cos(a), Math.sin(a), Math.cos(angle), Math.sin(angle), 1, side)
  }
  const front = rings.length * round, back = front + 1, last = (rings.length - 1) * round
  points.push(0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, -1, 0, -1)
  for (let i = 0; i < round; i++) {
    const j = (i + 1) % round
    order.push(front, i, j, back, last + j, last + i)
    for (let k = 0; k < last; k += round) order.push(k + i, k + round + i, k + j, k + j, k + round + i, k + round + j)
  }
  return [new Float32Array(points), new Uint16Array(order)]
}

const multiply = (a, b) => {
  const out = new Float32Array(16)
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) out[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]
  return out
}
export const unit = v => { const l = Math.hypot(...v) || 1; return v.map(n => n / l) }
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const SUN = [-.3665, .7855, .4985] // the same direction as in the shaders
const MIRROR = new Float32Array([1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])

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

// bare: only the slabs, on a see-through canvas, without the desk and the landscape behind them
export async function createScene(canvas, bare = false) {
  const gl = canvas.getContext('webgl2', { alpha: bare, antialias: true, powerPreference: 'high-performance' })
  if (!gl) return null
  // Compile one part at a time with pauses in between, so the page keeps moving meanwhile.
  // Asking for a result too early freezes the page until it is there. Browsers without
  // the extension, such as Firefox, say when the work before a fence is finished.
  const later = gl.getExtension('KHR_parallel_shader_compile')
  const pause = time => new Promise(done => setTimeout(done, time))
  const sources = {
    objects: [slabVertex, slabFragment], shade: [shadeVertex, shadeFragment], floor: [floorVertex, floorFragment], desk: [deskVertex, deskFragment], cover: [coverVertex, coverFragment],
    threads: [threadVertex, threadFragment], spots: [spotVertex, spotFragment], trails: [trailVertex, trailFragment], dust: [dustVertex, dustFragment],
  }
  const use = {}
  for (const name of bare ? ['objects', 'shade', 'floor'] : Object.keys(sources).filter(name => name !== 'floor')) {
    const program = gl.createProgram()
    sources[name].forEach((source, i) => {
      const shader = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER)
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
    })
    gl.linkProgram(program)
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    gl.flush()
    for (let tries = 0; tries < 100 && !gl.isContextLost(); tries++) {
      await pause(30)
      if (later ? gl.getProgramParameter(program, later.COMPLETION_STATUS_KHR) : gl.getSyncParameter(fence, gl.SYNC_STATUS) === gl.SIGNALED) break
    }
    gl.deleteSync(fence)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null
    const places = {}
    for (let i = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i--;) {
      const uniform = gl.getActiveUniform(program, i)
      places[uniform.name.replace('[0]', '')] = gl.getUniformLocation(program, uniform.name)
    }
    use[name] = () => { gl.useProgram(program); return places }
    await pause(40)
  }

  // Attributes that change once per slab, spot or trail
  const perItem = (list, counts, first) => {
    const buffer = gl.createBuffer(), stride = counts.reduce((sum, n) => sum + n) * 4
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, list.byteLength, gl.DYNAMIC_DRAW)
    let offset = 0
    counts.forEach((count, i) => {
      gl.enableVertexAttribArray(first + i)
      gl.vertexAttribPointer(first + i, count, gl.FLOAT, false, stride, offset)
      gl.vertexAttribDivisor(first + i, 1)
      offset += count * 4
    })
    return buffer
  }
  const group = (max, corners, bevels) => {
    const [points, order] = slabMesh(corners, bevels), shape = gl.createVertexArray(), list = new Float32Array(max * FLOATS)
    gl.bindVertexArray(shape)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW)
    for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16) }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, order, gl.STATIC_DRAW)
    return { max, shape, list, corners: order.length, buffer: perItem(list, [3, 4, 4, 4, 4, 4, 1], 2), count: 0, plain: 0 }
  }
  const fine = group(120, 12, 5), coarse = group(420, 4, 2), empty = gl.createVertexArray()
  const marks = gl.createVertexArray(), spots = new Float32Array(64 * 4)
  gl.bindVertexArray(marks)
  const spotBuffer = perItem(spots, [4], 0)
  const tails = gl.createVertexArray(), trails = new Float32Array(320 * 9)
  gl.bindVertexArray(tails)
  const trailBuffer = perItem(trails, [4, 4, 1], 0)

  const picture = gl.createTexture(), mirror = gl.createTexture(), details = gl.createTexture()
  const mirrorTarget = gl.createFramebuffer(), mirrorDepth = gl.createRenderbuffer()
  const SHADE = bare ? 1024 : 1536, shade = gl.createTexture(), shadeTarget = gl.createFramebuffer()
  gl.bindTexture(gl.TEXTURE_2D, shade)
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADE, SHADE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE)
  for (const name of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, name, gl.LINEAR)
  for (const name of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, name, gl.CLAMP_TO_EDGE)
  gl.bindFramebuffer(gl.FRAMEBUFFER, shadeTarget)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shade, 0)
  gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  const sharper = gl.getExtension('EXT_texture_filter_anisotropic')
  let marked = 0, trailed = 0, mirrorWidth = 0, mirrorHeight = 0
  const load = (texture, image, aside) => {
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, aside)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    if (sharper) gl.texParameterf(gl.TEXTURE_2D, sharper.TEXTURE_MAX_ANISOTROPY_EXT, 8)
  }
  const add = (set, place, rotation, half, corner, bevel, tint, rough, part, glow) => {
    if (set.count >= set.max) return
    const at = set.count++ * FLOATS, list = set.list
    list.set(place, at); list.set(rotation, at + 3); list.set(half, at + 7); list[at + 10] = bevel
    list.set(tint, at + 11); list[at + 14] = rough
    if (part) list.set(part, at + 15); else list.fill(0, at + 15, at + 19)
    if (glow) list.set(glow, at + 19); else list.fill(0, at + 19, at + 23)
    list[at + 23] = corner
  }

  return {
    gl,
    setPicture(image) { load(picture, image, gl.MIRRORED_REPEAT) },
    // Small drawings such as key letters. A slab shows one when the width of its part is negative.
    setDetails(image) {
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
      load(details, image, gl.CLAMP_TO_EDGE)
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    },
    begin() { marked = trailed = 0; for (const set of [fine, coarse]) set.count = set.plain = 0 },
    // Slabs added after this are left out of the reflection.
    small() { for (const set of [fine, coarse]) set.plain = set.count },
    slab(...slab) { add(fine, ...slab) },
    piece(...slab) { add(coarse, ...slab) },
    spot(x, z, size, dark) { if (marked < 64) spots.set([x, z, size, dark], marked++ * 4) },
    trail(from, to, weak, strong, hue) { if (trailed < 320) trails.set([...from, weak, ...to, strong, hue], trailed++ * 9) },
    // middle: what the sun's shadows are centred on, wide: how far they reach from there
    draw({ eye, target, roll, zoom, day, ratio, thread, feet, forms, lamps, lampColours, ripple, rippleColour, time, middle = target, wide = 7 }) {
      const width = Math.round(canvas.clientWidth * ratio), height = Math.round(canvas.clientHeight * ratio)
      if (!width || !height) return
      if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height }
      if (!bare && (mirrorWidth !== width >> 1 || mirrorHeight !== height >> 1)) {
        mirrorWidth = width >> 1; mirrorHeight = height >> 1
        gl.bindTexture(gl.TEXTURE_2D, mirror)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, mirrorWidth, mirrorHeight, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
        for (const name of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, name, gl.CLAMP_TO_EDGE)
        gl.bindRenderbuffer(gl.RENDERBUFFER, mirrorDepth)
        gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, mirrorWidth, mirrorHeight)
        gl.bindFramebuffer(gl.FRAMEBUFFER, mirrorTarget)
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, mirror, 0)
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, mirrorDepth)
      }
      const aspect = width / height, back = unit(eye.map((n, i) => n - target[i])), level = unit(cross([0, 1, 0], back)), over = cross(back, level)
      const right = level.map((n, i) => n * Math.cos(roll) + over[i] * Math.sin(roll)), up = cross(back, right)
      const slide = a => -(a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2])
      const near = .15, far = 90
      const high = SUN, beside = unit(cross([0, 1, 0], high)), above = cross(high, beside), from = a => -(a[0] * middle[0] + a[1] * middle[1] + a[2] * middle[2])
      const sun = new Float32Array([
        beside[0] / wide, above[0] / wide, -high[0] / 14, 0, beside[1] / wide, above[1] / wide, -high[1] / 14, 0,
        beside[2] / wide, above[2] / wide, -high[2] / 14, 0, from(beside) / wide, from(above) / wide, -from(high) / 14, 1])
      const lens = new Float32Array([zoom / aspect, 0, 0, 0, 0, zoom, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0])
      const view = multiply(lens, new Float32Array([right[0], up[0], back[0], 0, right[1], up[1], back[1], 0, right[2], up[2], back[2], 0, slide(right), slide(up), slide(back), 1]))

      for (const set of [fine, coarse]) {
        gl.bindBuffer(gl.ARRAY_BUFFER, set.buffer)
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, set.list, 0, set.count * FLOATS)
      }
      // First the shadows
      gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true)
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, null)
      gl.bindFramebuffer(gl.FRAMEBUFFER, shadeTarget)
      gl.viewport(0, 0, SHADE, SHADE); gl.clear(gl.DEPTH_BUFFER_BIT)
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3)
      gl.uniformMatrix4fv(use.shade().sun, false, sun)
      for (const set of [fine, coarse]) {
        gl.bindVertexArray(set.shape)
        gl.drawElementsInstanced(gl.TRIANGLES, set.corners, gl.UNSIGNED_SHORT, 0, set.count)
      }
      gl.disable(gl.POLYGON_OFFSET_FILL)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.bindTexture(gl.TEXTURE_2D, shade)
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, details)
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null)
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, picture)
      gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true)
      const light = at => {
        gl.uniform1f(at.day, day); gl.uniform1i(at.picture, 0)
        gl.uniform4fv(at.lamps, lamps); gl.uniform3fv(at.lampColours, lampColours)
        gl.uniform1i(at.shadows, 3); gl.uniformMatrix4fv(at.sun, false, sun)
      }
      const objects = (matrix, from, amount, shaded = 1) => {
        const at = use.objects()
        gl.uniform1f(at.shaded, shaded); gl.uniform1f(at.clear, +bare)
        gl.uniformMatrix4fv(at.view, false, matrix)
        gl.uniform3fv(at.eye, from); gl.uniform1i(at.details, 2); light(at)
        for (const set of [fine, coarse]) {
          gl.bindVertexArray(set.shape)
          gl.drawElementsInstanced(gl.TRIANGLES, set.corners, gl.UNSIGNED_SHORT, 0, set[amount])
        }
      }

      if (bare) {
        gl.viewport(0, 0, width, height)
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
        objects(view, eye, 'count')
        gl.bindVertexArray(empty)
        gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false)
        const at = use.floor()
        gl.uniformMatrix4fv(at.view, false, view); gl.uniform1f(at.shaded, 1); light(at)
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
        gl.depthMask(true)
        return
      }

      // The reflection: the same slabs upside down, at half the size
      gl.bindFramebuffer(gl.FRAMEBUFFER, mirrorTarget)
      gl.viewport(0, 0, mirrorWidth, mirrorHeight)
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.frontFace(gl.CW)
      objects(multiply(view, MIRROR), [eye[0], -eye[1], eye[2]], 'plain', 0)
      gl.frontFace(gl.CCW)
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, mirror); gl.generateMipmap(gl.TEXTURE_2D)

      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.viewport(0, 0, width, height)
      gl.clear(gl.DEPTH_BUFFER_BIT)
      gl.bindVertexArray(empty)
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE)
      let at = use.cover()
      gl.uniform3fv(at.right, right.map(n => n * aspect / zoom)); gl.uniform3fv(at.up, up.map(n => n / zoom)); gl.uniform3fv(at.ahead, back.map(n => -n))
      gl.uniform1f(at.day, day); gl.uniform1i(at.picture, 0); gl.uniform1i(at.shadows, 3)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)

      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      at = use.desk()
      gl.uniformMatrix4fv(at.view, false, view)
      gl.uniform3fv(at.eye, eye); gl.uniform2f(at.screen, width, height); light(at)
      gl.uniform1i(at.mirror, 1); gl.uniform1f(at.shaded, 1)
      gl.uniform4fv(at.feet, feet); gl.uniform4fv(at.shape, forms)
      gl.uniform4fv(at.ripple, ripple); gl.uniform4fv(at.rippleColour, rippleColour)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      if (marked) {
        gl.bindVertexArray(marks)
        gl.bindBuffer(gl.ARRAY_BUFFER, spotBuffer); gl.bufferSubData(gl.ARRAY_BUFFER, 0, spots, 0, marked * 4)
        at = use.spots()
        gl.uniformMatrix4fv(at.view, false, view)
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, marked)
      }

      gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE)
      objects(view, eye, 'count')

      // Everything that only adds light comes last.
      gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.depthMask(false)
      if (trailed) {
        gl.bindVertexArray(tails)
        gl.bindBuffer(gl.ARRAY_BUFFER, trailBuffer); gl.bufferSubData(gl.ARRAY_BUFFER, 0, trails, 0, trailed * 9)
        at = use.trails()
        gl.uniformMatrix4fv(at.view, false, view); gl.uniform2f(at.screen, width, height); gl.uniform1f(at.day, day)
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, trailed)
      }
      gl.bindVertexArray(empty)
      if (thread.power > 0) {
        at = use.threads()
        gl.uniformMatrix4fv(at.view, false, view); gl.uniform2f(at.screen, width, height)
        gl.uniform3fv(at.from, thread.from); gl.uniform3fv(at.over, thread.over); gl.uniform3fv(at.to, thread.to)
        gl.uniform4fv(at.span, thread.span)
        gl.uniform1f(at.time, time); gl.uniform1f(at.power, thread.power); gl.uniform1f(at.hurt, thread.hurt)
        gl.uniform1f(at.swell, thread.swell); gl.uniform1f(at.day, day)
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, STEPS * 2 + 2, THREADS)
      }
      at = use.dust()
      gl.uniformMatrix4fv(at.view, false, view); gl.uniform2f(at.screen, width, height)
      gl.uniform1f(at.time, time); gl.uniform1f(at.day, day)
      gl.drawArrays(gl.POINTS, 0, DUST)
      gl.depthMask(true)
    },
  }
}
