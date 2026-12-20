// The laptop, the monitor and everything on the desk around them, built from rounded slabs.
import { turn, join, move } from './scene.js'

const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1]
const FLAT = turn(X, -Math.PI / 2), BEHIND = turn(Y, Math.PI)
const colour = hex => [16, 8, 0].map(shift => ((hex >> shift & 255) / 255) ** 2.2)
const day = {
  metal: colour(0xb4bcc9), shine: colour(0xe9edf4), deep: colour(0x98a2b3), well: colour(0x747e8f), keys: colour(0x262c38), caps: colour(0xe9edf3), frame: colour(0x0b0d12),
}
const night = {
  metal: colour(0x8f97a8), shine: colour(0xd5dbea), deep: colour(0x687084), well: colour(0x20242e), keys: colour(0x0c0e14), caps: colour(0x343b4b), frame: colour(0x07080c),
}
const DARK = colour(0x030406), WHITE = colour(0xffffff), FELT = [colour(0x1b202b), colour(0x566274)]
export const LID = [1.6, .955], SCREEN = [1.52, .855], PANEL = [2.4, 1.35]

// One keyboard, measured in keys: 15 wide and 6 deep.
const rows = [
  ['esc', ...Array.from({ length: 12 }, (_, i) => `F${i + 1}`), '⏻'],
  ['`', ...'1234567890-=', '⌫:2'],
  ['tab:1.5', ...'QWERTYUIOP[]', '\\:1.5'],
  ['caps:1.75', ..."ASDFGHJKL;'", 'enter:2.25'],
  ['shift:2.25', ...'ZXCVBNM,./', 'shift:2.75'],
  ['fn', 'ctrl', 'alt:1.25', ' :6.5', 'alt:1.25', 'ctrl', '←', '↓', '→'],
]
const keys = rows.flatMap((row, y) => {
  let x = 0
  const list = row.map(text => {
    const [, name, wide] = text.match(/^(.+?)(?::([\d.]+))?$/), key = { name, x, y, wide: +wide || 1 }
    x += key.wide
    return key
  })
  for (const key of list) { key.x *= 15 / x; key.wide *= 15 / x }
  return list
})
const PAGE = [2048, 1024], KEY = 88
const part = (x, y, w, h) => [x / PAGE[0], y / PAGE[1], -w / PAGE[0], h / PAGE[1]]
const LOGO = part(1400, 0, 320, 320), DOTS = part(1760, 0, 128, 640), APP = [part(800, 560, 784, 448), part(0, 560, 784, 448)], DOCK = [part(1600, 800, 440, 104), part(1600, 680, 440, 104)]

// Key letters, the logo, the speaker holes and the app window, drawn once on a sheet.
export const drawDetails = async () => {
  await Promise.all(['500 30px Geist', '560 40px Geist'].map(font => document.fonts.load(font))).catch(() => {})
  const sheet = document.createElement('canvas'), pen = sheet.getContext('2d');
  [sheet.width, sheet.height] = PAGE
  pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.fillStyle = '#dfe6f5'
  for (const key of keys) {
    pen.font = `500 ${key.name.length > 1 ? 21 : 32}px Geist, system-ui, sans-serif`
    pen.fillText(key.name, (key.x + key.wide / 2) * KEY, (key.y + .52) * KEY)
  }
  pen.save()
  pen.translate(1400, 0); pen.scale(10, 10)
  for (const [fill, shape] of [['#3fdcf2', 'M11 2h20L21 12H1z'], ['#6d56ff', 'M1 12h20l10 8H11z'], ['#ff693f', 'M11 20h20L21 30H1z']]) {
    pen.fillStyle = fill; pen.fill(new Path2D(shape))
  }
  pen.restore()
  pen.fillStyle = '#05070b'
  for (let y = 0; y < 40; y++) for (let x = 0; x < 8; x++) { pen.beginPath(); pen.arc(1768 + x * 16, 8 + y * 16, 4.6, 0, 7); pen.fill() }
  pen.textAlign = 'left'
  for (const [x, y, page, bar, text, quiet] of [[0, 680, '#161b25', '#232a39', '#f5f7fa', '#b8c0cc'], [800, 800, '#ffffff', '#e9edf3', '#141820', '#465161']]) {
    pen.fillStyle = page; pen.fillRect(x, 560, 784, 448)
    pen.fillStyle = bar; pen.fillRect(x, 560, 784, 76)
    pen.fillStyle = text; pen.font = '560 36px Geist, system-ui, sans-serif'; pen.fillText('Skiet', x + 96, 600)
    pen.font = '560 60px Geist, system-ui, sans-serif'; pen.fillText('Sending to Desk-PC', x + 48, 728)
    pen.fillStyle = quiet; pen.font = '500 42px Geist, system-ui, sans-serif'; pen.fillText('Alpine.mov', x + 48, 806)
    pen.drawImage(sheet, 1400, 0, 320, 320, x + 36, 576, 44, 44)
    // A row of apps along the bottom of the screen
    pen.fillStyle = bar; pen.fillRect(1600, y, 440, 104)
    for (const [i, tint] of ['#3d8bff', '#ff9d42', '#22b573', page].entries()) {
      pen.fillStyle = tint; pen.beginPath(); pen.roundRect(1600 + 24 + i * 104, y + 12, 80, 80, 20); pen.fill()
    }
    pen.drawImage(sheet, 1400, 0, 320, 320, 1600 + 24 + 312 + 12, y + 24, 56, 56)
  }
  return sheet
}

export const computers = {
  laptop: {}, monitor: {},
  // Keys never move against their computer, so their places are only worked out when it has been moved.
  settle() {
    const board = (device, middle, size, pitch, tilt = 0) => {
      if (!device.place) return []
      const face = join(device.turn, join(turn(X, tilt), FLAT))
      return keys.map(key => ({
        place: this.on(device, [middle[0] + (key.x + key.wide / 2 - 7.5) * size, middle[1] - (key.y - 2.5) * pitch * Math.sin(tilt), middle[2] + (key.y - 2.5) * pitch * Math.cos(tilt)]),
        turn: face, half: [key.wide * size / 2 - .0085, pitch / 2 - .0085, .010],
        part: part(key.x * KEY + 4, key.y * KEY + 4, key.wide * KEY - 8, KEY - 8),
      }))
    }
    this.laptop.keys = board(this.laptop, [0, .058, -.36], .1735, .158)
    this.monitor.keys = board(this.monitor, [-.35, -1.922, 1.42], .132, .124, .05)
  },
  on: (device, offset) => move(offset, device.turn).map((n, i) => n + device.place[i]),
  // Something fixed to the lid, which turns around its hinge
  lid(angle, offset) {
    const hinge = join(this.laptop.turn, turn(X, angle))
    return [this.on(this.laptop, [0, .085, -1.03]).map((n, i) => n + move(offset, hinge)[i]), hinge]
  },
  // Each computer returns a function that adds its keys, so they can be left out of the reflection.
  // awake: how lit the laptop's screen is, app: how far its window has opened, done: share saved
  drawLaptop(scene, { dark, angle, awake, breath, app, done }) {
    const { laptop } = this, paint = dark ? night : day, flat = join(laptop.turn, FLAT)
    const side = join(laptop.turn, turn(Y, Math.PI / 2))
    const base = (offset, half, corner, bevel, tint, rough, ...more) => scene.slab(this.on(laptop, offset), flat, half, corner, bevel, tint, rough, ...more)
    const onLid = (offset, half, corner, bevel, tint, rough, ...more) => scene.slab(...this.lid(angle, offset), half, corner, bevel, tint, rough, ...more)

    base([0, 0, -.08], [1.6, .98, .05], .15, .026, paint.metal, -.3)
    base([0, -.046, -.08], [1.5, .88, .02], .12, .01, DARK, .8)
    // A polished line round the deck, then the deck itself
    base([0, .0496, -.08], [1.583, .963, .0012], .135, .001, paint.shine, -.06)
    base([0, .0502, -.08], [1.574, .954, .0012], .128, .001, paint.metal, -.36)
    base([0, .0506, -.36], [1.345, .515, .0015], .05, .001, DARK, .6)
    base([0, .0512, -.36], [1.335, .505, .0018], .045, .001, paint.well, .75)
    base([0, .0506, .515], [.612, .307, .0012], .056, .001, DARK, .5)
    base([0, .0512, .515], [.604, .299, .0022], .05, .0018, paint.deep, -.18)
    base([0, .047, .887], [.21, .015, .006], .014, .004, DARK, .5)
    for (const x of [-1.465, 1.465]) base([x, .0512, -.36], [.085, .46, .001], .02, .001, paint.metal, -.3, DOTS, [0, 0, 0, .85])
    for (const edge of [-1, 1]) {
      for (const z of [-.76, -.60, -.2]) scene.slab(this.on(laptop, [edge * 1.599, .002, z]), side, [.048, .015, .003], .015, .002, DARK, .5)
      for (const z of [-.92, .74]) base([edge * 1.2, -.058, z], [.12, .03, .012], .03, .006, DARK, .9)
      scene.slab(this.on(laptop, [edge * 1.262, .072, -1.028]), laptop.turn, [.026, .034, .034], .034, .010, paint.metal, -.3)
    }
    // The hinge is one long dark barrel between two metal ends, with a groove under it.
    base([0, .0506, -1.0], [1.3, .05, .0012], .02, .001, DARK, .6)
    scene.slab(this.on(laptop, [0, .072, -1.028]), laptop.turn, [1.236, .036, .036], .036, .034, paint.frame, .34)
    onLid([0, LID[1], -.012], [1.6, .955, .022], .15, .02, paint.metal, -.3)
    onLid([0, LID[1], .0105], [1.592, .947, .003], .142, .002, paint.shine, -.08)
    onLid([0, LID[1], .0125], [1.584, .939, .004], .134, .003, paint.frame, .08)
    const [back, hinge] = this.lid(angle, [0, LID[1], -.0345])
    scene.slab(back, join(hinge, join(turn(Z, Math.PI), BEHIND)), [.2, .2, .0012], .02, .001, paint.metal, -.3, LOGO, [breath * .10, breath * .11, breath * .22, 1])
    if (angle < 1.2) {
      onLid([0, LID[1], .017], [...SCREEN, .003], .045, .001, DARK, .12, [0, 0, 1, 1], [0, 0, 0, awake])
      onLid([0, LID[1] + .897, .0168], [.017, .017, .001], .017, .001, colour(0x10141f), .05)
      onLid([0, LID[1] + .897, .0178], [.007, .007, .001], .007, .001, colour(0x2c4a7a), .02)
      onLid([.05, LID[1] + .897, .0172], [.0045, .0045, .001], .0045, .001, DARK, .4, 0, [.1 * awake, .75 * awake, .4 * awake, 0])
      if (app > .01) {
        const size = .55 + .45 * app, half = [.74 * size, .423 * size, .004], middle = LID[1] + .07
        onLid([0, middle, .026], half, .045, .002, dark ? colour(0x161b25) : WHITE, .3, APP[+dark], [0, 0, 0, awake * app])
        onLid([0, LID[1] - .855 + .105 * app - .01, .020], [.36, .085, .003], .035, .002, dark ? colour(0x232a39) : WHITE, .3, DOCK[+dark], [0, 0, 0, awake * app])
        onLid([0, middle - .275 * size, .031], [.648 * size, .028 * size, .002], .028, .001, colour(dark ? 0x39435a : 0xcfd6e0), .6, 0, [0, 0, 0, 0])
        const run = .648 * size * Math.max(.044, done)
        onLid([run - .648 * size, middle - .275 * size, .033], [run, .028 * size, .002], .028, .001, colour(0x7868f5), .6, 0, [.10 * awake, .10 * awake, .42 * awake, 0])
      }
    }
    return () => { for (const key of laptop.keys) scene.piece(key.place, key.turn, key.half, .02, .006, paint.keys, .5, key.part, [0, 0, 0, dark ? 1 : .8]) }
  },
  // shown: how visible the whole picture is, lamp: the colour of the small light on the desktop computer
  drawMonitor(scene, { dark, shown, lamp }) {
    const { monitor } = this, paint = dark ? night : day, level = join(monitor.turn, FLAT)
    const stand = (offset, half, corner, bevel, tint, rough, ...more) => scene.slab(this.on(monitor, offset), monitor.turn, half, corner, bevel, tint, rough, ...more)
    const lying = (offset, half, corner, bevel, tint, rough, ...more) => scene.slab(this.on(monitor, offset), level, half, corner, bevel, tint, rough, ...more)

    stand([0, 0, -.012], [2.462, 1.412, .032], .10, .028, paint.metal, -.32)
    stand([0, 0, .0165], [2.456, 1.406, .004], .096, .003, paint.shine, -.08)
    stand([0, 0, .0195], [2.446, 1.396, .005], .088, .003, paint.frame, .07)
    stand([0, 0, .0255], [...PANEL, .003], .03, .001, DARK, .14, [0, 0, 1, 1], [0, 0, 0, shown])
    stand([0, -.1, -.1], [1.5, .8, .06], .3, .05, paint.metal, -.34)
    stand([0, -1.1, -.2], [.27, .86, .028], .05, .022, paint.metal, -.28)
    lying([0, -1.957, -.02], [.86, .56, .022], .17, .014, paint.metal, -.28)
    lying([0, -1.9345, -.02], [.845, .545, .001], .16, .001, paint.deep, -.2)
    // The desktop computer itself, small enough to sit under the screen
    lying([1.72, -1.73, .05], [.47, .47, .2], .15, .03, paint.metal, -.3)
    lying([1.72, -1.529, .05], [.425, .425, .0012], .125, .001, paint.deep, -.16)
    lying([1.72, -1.5275, .05], [.13, .13, .001], .02, .001, paint.deep, -.16, LOGO, [0, 0, 0, 1])
    lying([1.72, -1.95, .05], [.42, .42, .02], .12, .01, DARK, .8)
    for (const x of [1.47, 1.60]) {
      stand([x, -1.72, .5205], [.048, .018, .002], .017, .001, paint.shine, -.1)
      stand([x, -1.72, .5225], [.042, .012, .002], .011, .001, DARK, .4)
    }
    stand([1.77, -1.72, .5205], [.022, .022, .002], .022, .001, paint.shine, -.1)
    stand([1.77, -1.72, .5225], [.016, .016, .002], .016, .001, DARK, .4)
    stand([2.02, -1.72, .521], [.013, .013, .003], .013, .002, lamp.map(n => n * .5), .5, 0, [...lamp, 0])
    const board = join(monitor.turn, join(turn(X, .05), FLAT))
    lying([.12, -1.975, 1.46], [1.72, .62, .004], .09, .003, FELT[dark ? 0 : 1], .95)
    scene.slab(this.on(monitor, [-.35, -1.945, 1.42]), board, [1.035, .42, .017], .07, .012, paint.metal, -.3)
    scene.slab(this.on(monitor, [-.35, -1.9275, 1.42]), board, [1.02, .405, .001], .06, .001, paint.well, .7)
    lying([1.16, -1.925, 1.5], [.135, .215, .047], .13, .044, dark ? paint.deep : paint.caps, dark ? -.3 : .3)
    lying([1.16, -1.88, 1.40], [.003, .10, .004], .003, .002, DARK, .6)
    lying([1.16, -1.8775, 1.385], [.014, .036, .010], .013, .008, DARK, .25)

    return () => { for (const key of monitor.keys) scene.piece(key.place, key.turn, key.half, .02, .006, dark ? paint.keys : paint.caps, .5, key.part, [0, 0, 0, dark ? .9 : 0]) }
  },
}
