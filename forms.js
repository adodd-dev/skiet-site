// Shapes made of the same 96 blocks, so any of them can turn into any other.
import { turn, join, move, blend } from './scene.js'

export const COUNT = 96
export const clamp = x => Math.min(1, Math.max(0, x)), soft = t => t * t * (3 - 2 * t), ramp = (a, b, x) => clamp((x - a) / (b - a))
export const random = n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x) }
export const mix = (a, b, t) => a.map((n, i) => n + (b[i] - n) * t)
export const add = (a, b) => a.map((n, i) => n + b[i])
const linear = hex => [16, 8, 0].map(shift => ((hex >> shift & 255) / 255) ** 2.2)
export const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], FLAT = turn(X, -Math.PI / 2), STILL = [0, 0, 0, 1]
export const VIOLET = linear(0x5a35ff), INDIGO = linear(0x3a1fd6), LILAC = linear(0xb06bff), BLUE = linear(0x5f9dff), CYAN = linear(0x32cbdd), TEAL = linear(0x0fa3c4)
export const CORAL = linear(0xff693f), AMBER = linear(0xff8a2a), RED = linear(0xe8301e), WINE = linear(0x8f1d2c), WHITE = linear(0xf2f5fb), INK = linear(0x1b1f3a)
export const shades = (t, ...list) => { const at = clamp(t) * (list.length - 1), i = Math.min(list.length - 2, Math.floor(at)); return mix(list[i], list[i + 1], at - i) }

// A shape is a function of the moment that returns a function of the block's number.
// A block has a place, a turn, half its size and a colour. It can also have a part of the picture and a glow.
const PITCH = .42, SIDE = .196
const seen = (whole, block) => ({ ...block, place: move(block.place, whole), turn: join(whole, block.turn || STILL) })

// Shapes drawn as rows of letters. Spare blocks make it thicker, and the last few hide inside.
const drawn = (rows, paint, lean, place = (x, y, z) => [x, y, z], pitch = PITCH) => {
  const wide = Math.max(...rows.map(row => row.length)), high = rows.length, cells = []
  rows.forEach((row, y) => [...row].forEach((mark, x) => mark !== '.' && cells.push({ mark, x, y })))
  const layers = Math.floor(COUNT / cells.length)
  return state => {
    const whole = lean(state)
    return i => {
      const { mark, x, y } = cells[i % cells.length], layer = Math.floor(i / cells.length), spare = layer >= layers
      const side = SIDE * pitch / PITCH * (spare ? .5 : 1), depth = spare ? 0 : (layers - 1) / 2 - layer
      const look = paint(mark, x, y, { ...state, wide, high, layer, spare })
      const at = place((x - (wide - 1) / 2) * pitch, ((high - 1) / 2 - y) * pitch, depth * pitch + (look.out || 0), x, y)
      return seen(whole, { half: [side, side, side], ...look, place: at.slice(0, 3), turn: at[3] })
    }
  }
}
const sway = (yaw, pitch = .12) => ({ time, pointer }) => join(turn(Y, yaw + pointer[0] * .28 + Math.sin(time * .4) * .06), turn(X, pitch + pointer[1] * .16))
const view = (x, y, wide, high) => [x / wide, y / high, 1 / wide, 1 / high]

export const shapes = {
  // A picture with a few pieces that go missing and come back
  picture(state) {
    const whole = sway(-.46, .1)(state)
    return i => {
      const x = i % 12, y = Math.floor(i / 12), beat = (state.time * .16 + random(i + 50)) % 1
      const out = random(i + 7) < .2 ? soft(ramp(.1, .24, beat)) * (1 - soft(ramp(.62, .84, beat))) : 0
      return seen(whole, {
        place: [(x - 5.5) * .445, (3.5 - y) * .445, out * 1.05 + .03 * Math.sin(state.time * 1.4 + x * .5 + y * .4)], turn: turn([.4, 1, .2], out * 1.1), half: [.215, .215, .11],
        tint: mix(BLUE, CORAL, out), part: view(x, y, 12, 8), glow: [...CORAL.map(n => n * .34 * out), .97 - out * .75],
      })
    }
  },
  // Two rings that hold on to each other
  rings(state) {
    const whole = join(turn(X, .42 + state.pointer[1] * .2), turn(Y, -.5 + state.pointer[0] * .35 + Math.sin(state.time * .3) * .12))
    return i => {
      const second = i >= 48, a = (i % 48) / 48 * Math.PI * 2 + state.time * (second ? -.22 : .22), c = Math.cos(a) * 1.5, s = Math.sin(a) * 1.5
      return seen(whole, {
        place: second ? [.82 + c, 0, s] : [-.82 + c, s, 0], turn: second ? turn(Y, -a - Math.PI / 2) : turn(Z, a + Math.PI / 2), half: [.082, .24, .24],
        tint: second ? shades(.5 + .5 * Math.sin(a * 2), CYAN, TEAL) : shades(.5 + .5 * Math.sin(a * 2), VIOLET, INDIGO),
      })
    }
  },
  // A stream of blocks on its way up and across
  stream(state) {
    const whole = turn(Y, -.22 + state.pointer[0] * .3)
    return i => {
      const u = (i / COUNT + state.time * .055) % 1, a = i * 2.4 + u * 5 + state.time * .4, wide = .95 * Math.sin(u * Math.PI) ** .7 + .06, size = .195 * Math.min(1, u * 9, (1 - u) * 9) * (.72 + .5 * random(i))
      return seen(whole, {
        place: [(u - .5) * 6, (u - .5) * 3.3 + Math.sin(u * Math.PI) * .5 + Math.cos(a) * wide, Math.sin(a) * wide], turn: turn([random(i) - .5, 1, random(i + 3) - .5], a), half: [size, size, size],
        tint: shades(u, INDIGO, VIOLET, LILAC, CYAN),
      })
    }
  },
  // Blocks that land on a stack
  stack(state) {
    const whole = join(turn(Y, -.62 + state.pointer[0] * .3 + Math.sin(state.time * .3) * .05), turn(X, .42 + state.pointer[1] * .14)), beat = (state.time * .13) % 1
    return i => {
      const layer = Math.floor(i / 16), x = i % 4, z = Math.floor(i / 4) % 4, rank = ((layer - 3) * 16 + (i * 7) % 16) / 48
      const down = layer < 3 ? 1 : soft(ramp(rank * .55, rank * .55 + .14, beat)) * (1 - soft(ramp(.86, 1, beat))), up = 1 - down
      return seen(whole, {
        place: [(x - 1.5) * .46 + up * (random(i) - .5) * 1.6, layer * .46 - 1.5 + up * (2.2 + random(i + 2) * 1.2), (z - 1.5) * .46 + up * (random(i + 5) - .5) * 1.2],
        turn: turn([random(i), .6, random(i + 1)], up * 3), half: Array(3).fill(.213 * (1 - up * .25)), tint: shades(layer / 5, RED, CORAL, AMBER),
      })
    }
  },
  // A clock with the visitor's own time
  clock(state) {
    const whole = sway(-.42, .14)(state), now = new Date(), seconds = now.getSeconds() + now.getMilliseconds() / 1000, minute = now.getMinutes() + seconds / 60, hour = now.getHours() % 12 + minute / 60
    return i => {
      if (i < 60) {
        const a = i / 60 * Math.PI * 2, big = i % 5 === 0, near = Math.abs((i - seconds + 90) % 60 - 30), tick = Math.max(0, 1 - near / 1.6)
        return seen(whole, {
          place: [Math.sin(a) * 2.2, Math.cos(a) * 2.2, tick * .22], turn: turn(Z, -a), half: big ? [.085, .25, .2] : [.066, .15, .13],
          tint: i <= minute ? shades(i / 60, INDIGO, VIOLET, LILAC) : mix(WHITE, LILAC, .25), glow: [...VIOLET.map(n => n * tick * .8), 0],
        })
      }
      const long = i >= 74 && i < 94, middle = i >= 94, step = middle ? 0 : Math.floor((i - (long ? 74 : 60)) / 2), a = (long ? minute / 60 : hour / 12) * Math.PI * 2, far = middle ? 0 : .3 + step * .165
      return seen(whole, {
        place: [Math.sin(a) * far, Math.cos(a) * far, (long ? .26 : .02) + (i % 2 ? .11 : 0)], turn: turn(Z, -a), half: middle ? [.2, .2, .16] : [long ? .075 : .115, .079, .052], tint: long ? CORAL : middle ? INDIGO : VIOLET,
      })
    }
  },
  // A padlock. The shackle drops shut once everything has arrived.
  lock(state) {
    const whole = sway(-.5, .12)(state), shut = soft(ramp(.82, 1, state.open))
    return i => {
      if (i < 24) {
        const front = i % 2, a = Math.floor(i / 2) / 11 * Math.PI, leg = Math.sin(a), up = (1 - shut) * .55
        return seen(whole, { place: [Math.cos(a) * -1.02, .62 + leg * 1.3 + up, front ? .16 : -.16], turn: turn(Z, Math.PI / 2 - a), half: [.2, .215, .15], tint: shades(i / 24, WHITE, BLUE), rough: -.22 })
      }
      const n = i - 24, x = n % 9, y = Math.floor(n / 9) % 4, back = n >= 36, hole = !back && x === 4 && (y === 1 || y === 2)
      return seen(whole, {
        place: [(x - 4) * .42, .32 - y * .42, back ? -.21 : hole ? .02 : .21], half: [.197, .197, .197], tint: hole ? INK : shades((x + y) / 11, VIOLET, BLUE, CYAN),
      })
    }
  },
  // Someone starts talking
  bubble: drawn(['.##########.', '############', '############', '##x##x##x###', '############', '.##########.', '..###.......', '..##........'], (mark, x, y, { time }) => {
    const hop = mark === 'x' ? Math.max(0, Math.sin(time * 2.6 - x * .5)) : 0
    return { tint: mark === 'x' ? WHITE : shades((x + y) / 18, RED, CORAL, AMBER), out: mark === 'x' ? .22 + hop * .3 : 0 }
  }, sway(-.46)),
  // A side track leaves the main one and runs next to it
  branch(state) {
    const whole = sway(-.34, .34)(state)
    return i => {
      const side = i >= 52, knot = i >= 84, run = side ? (i - 52) / 31 : i / 51
      if (knot) {
        const [x, y] = [[-2.2, -.85], [-1.3, -.85], [.4, -.85], [2, -.85], [.1, 1.0], [1.35, 1.0]][Math.floor((i - 84) / 2)], beat = 1 + .08 * Math.sin(state.time * 2 + x)
        return seen(whole, { place: [x, y, i % 2 ? .12 : -.12], half: [.3 * beat, .3 * beat, .16], tint: y > 0 ? CORAL : INDIGO, turn: turn(Z, Math.PI / 4) })
      }
      const x = side ? -1.3 + run * 3.1 : -2.75 + run * 5.5, rise = side ? soft(ramp(0, .42, run)) : 0, slope = side && run < .42 ? Math.sin(run / .42 * Math.PI) * 1.02 : 0
      return seen(whole, { place: [x, -.85 + rise * 1.85, 0], turn: turn(Z, slope), half: [side ? .062 : .05, .11, .2], tint: side ? shades(run, CORAL, AMBER) : shades(run, INDIGO, VIOLET, BLUE) })
    }
  },
  // Checked
  tick: drawn(['..........##', '.........###', '........###.', '.......###..', '##....###...', '###..###....', '.######.....', '..####......', '...##.......'], (mark, x, y) => ({ tint: shades(x / 11, TEAL, CYAN, BLUE) }), sway(-.5, .06)),
  // The logo, three slabs of 32 blocks
  logo: drawn([3, 2, 1, 0, 0, 1, 2, 3, 3, 2, 1, 0].map(gap => '.'.repeat(gap) + '#'.repeat(8)), (mark, x, y, { time }) => {
    const slab = Math.floor(y / 4)
    return { tint: [CYAN, VIOLET, CORAL][slab], out: .16 * Math.sin(time * .9 + slab * 1.6) + .05 * Math.sin(time * 1.7 + x * .6), half: [.196, .196, .28] }
  }, sway(-.5, .1), (x, y, z, column, row) => [x, y + (1 - Math.floor(row / 4)) * .13, z], .405),
  desktop: drawn(['############', '#oooooooooo#', '#oooooooooo#', '#oooooooooo#', '#oooooooooo#', '############', '....####....', '..########..'], (mark, x, y) =>
    mark === 'o' ? { tint: BLUE, part: view(x - 1, y - 1, 10, 4), glow: [0, 0, 0, .97], half: [.205, .205, .1], out: .05 } : { tint: y > 5 ? VIOLET : shades(x / 11, INDIGO, VIOLET) }, sway(-.46)),
  laptop: drawn(['.##########.', '.#oooooooo#.', '.#oooooooo#.', '.#oooooooo#.', '.#oooooooo#.', '.##########.', '############', '############'], (mark, x, y) =>
    mark === 'o' ? { tint: BLUE, part: view(x - 2, y - 1, 8, 4), glow: [0, 0, 0, .97], half: [.205, .205, .1], out: .05 } : { tint: y > 5 ? shades(x / 11, TEAL, CYAN) : TEAL }, sway(-.46, .5),
  // The last two rows lie flat, in front of the screen.
  (x, y, z, column, row) => row > 5 ? [x, -.42, z + (row - 5) * PITCH + .04, STILL] : [x, y, z]),
  prompt: drawn(['############', '#x##########', '##xx########', '####x#######', '##xx########', '#x###xxxx###', '############'], (mark, x, y, { time }) =>
    mark === 'x' ? { tint: AMBER, out: .24, glow: [...AMBER.map(n => n * (y === 5 && x > 4 ? .5 * Math.max(0, Math.sign(Math.sin(time * 4))) : .22)), 0] } : { tint: INK }, sway(-.42)),
}

// Places the blocks for a point in a list of shapes: 0 is the first one, .5 is halfway to the second.
export const arrange = (put, list, at, state) => {
  const from = Math.min(list.length - 1, Math.max(0, Math.floor(at))), t = from < list.length - 1 ? at - from : 0
  const first = shapes[list[from]](state), second = t ? shapes[list[from + 1]](state) : null
  for (let i = 0; i < COUNT; i++) {
    let { place, turn: spin, half, tint, part, rough = .2, glow = [0, 0, 0, part ? 1 : 0] } = first(i)
    if (second) {
      const wait = random(i * 3 + 1) * .5, u = soft(ramp(wait, wait + .5, t)), next = second(i), arc = Math.sin(u * Math.PI), way = random(i * 5) * Math.PI * 2
      place = add(mix(place, next.place, u), [Math.cos(way) * arc * 1.1, Math.sin(way) * arc * .9, arc * 1.3])
      spin = join(blend(spin, next.turn, u), turn([random(i) - .5, 1, random(i + 9) - .5], u * Math.PI * 2))
      const light = next.glow || [0, 0, 0, next.part ? 1 : 0]
      glow = [...mix(glow, light, u).slice(0, 3), u < .5 ? glow[3] * (1 - u * 2) : light[3] * (u * 2 - 1)]
      if (u >= .5) part = next.part
      half = mix(half, next.half, u); tint = mix(tint, next.tint, u)
      if (Math.sign(rough) === Math.sign(next.rough || .2)) rough += ((next.rough || .2) - rough) * u; else if (u >= .5) rough = next.rough || .2
    }
    // They fly in, and make way for the pointer.
    const come = soft(ramp(random(i + 70) * .4, random(i + 70) * .4 + .5, state.open)), away = 1 - come
    if (away) { place = add(place, [(random(i + 11) - .5) * 7 * away, (random(i + 13) - .2) * 5 * away, random(i + 17) * 4 * away]); spin = join(spin, turn([random(i), 1, .3], away * 4)) }
    const dx = place[0] - state.touch[0], dy = place[1] - state.touch[1], near = Math.max(0, 1 - Math.hypot(dx, dy) / 1.15) ** 2 * state.touch[2]
    if (near) { place = add(place, [dx * near * .5, dy * near * .5, near * .8]); spin = join(spin, turn([dy, -dx, .2], near * .9)) }
    const size = Math.min(1, come * 1.6), least = Math.min(...half)
    put(place, spin, half.map(n => n * size), Math.min(.075, least * .42) * size, Math.min(.045, least * .3) * size, tint, rough, part || 0, glow)
  }
}
