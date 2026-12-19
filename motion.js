const menu = document.getElementById("menu");
const links = document.getElementById("links");
const navigation = menu.closest("nav");
const compact = matchMedia("(max-width: 800px)");

function showMenu(open) {
  menu.setAttribute("aria-expanded", String(open));
  links.classList.toggle("open", open);
  if (open) links.querySelector("a").focus();
}
menu.hidden = false;
menu.addEventListener("click", () => showMenu(!links.classList.contains("open")));
document.addEventListener("click", event => {
  if (!menu.contains(event.target) && links.classList.contains("open")) showMenu(false);
});
navigation.addEventListener("keydown", event => {
  if (event.key === "Escape" && links.classList.contains("open")) {
    showMenu(false);
    menu.focus();
  }
});
navigation.addEventListener("focusout", event => {
  if (!navigation.contains(event.relatedTarget)) showMenu(false);
});
compact.addEventListener("change", () => showMenu(false));

const sections = new IntersectionObserver(entries => {
  for (const entry of entries) {
    const link = links.querySelector('a[href="#' + entry.target.id + '"]');
    if (entry.isIntersecting) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }
}, { rootMargin: "-25% 0px -70% 0px" });
for (const link of links.children) sections.observe(document.querySelector(link.hash));

const steps = document.querySelectorAll(".walk details");
const scenes = document.querySelectorAll(".scene");
steps.forEach((step, index) => {
  step.addEventListener("toggle", () => {
    if (!step.open) return;
    scenes.forEach((scene, i) => { scene.hidden = i !== index; });
  });
});

// The grain is computed once. Only strips of the finished print move.
function makePrint() {
  const texture = document.createElement("canvas");
  const size = 768;
  texture.width = texture.height = size;
  const ctx = texture.getContext("2d");
  const pixels = ctx.createImageData(size, size);
  const palette = [
    [36, 22, 16], [97, 41, 19], [185, 56, 16], [238, 65, 12],
    [255, 100, 14], [255, 146, 23], [255, 193, 46], [255, 220, 109], [255, 239, 195]
  ];
  let seed = 29;
  function grain() {
    seed = Math.imul(seed, 1664525) + 1013904223 | 0;
    return (seed >>> 0) / 4294967296;
  }
  // Precompute the horizontal light falloff for each column.
  const light = t => Math.exp(-t * t);
  const column = fn => Float32Array.from({ length: size }, (_, i) => fn(2 * i / size - 1));
  const upper = column(x => 4.8 * light((x + .84) * 1.9));
  const lower = column(x => 1.9 * light((x + .9) * 3));
  const rim = column(x => 5.7 * light((x - .79) * 3.5));
  const shadow = column(x => 3.3 * light((x - .45) * 1.9));
  const base = column(x => 3.2 * light((x - .68) * 2.7));
  for (let row = 0; row < size; row++) {
    const y = 2 * row / size - 1;
    const topLight = light((y + .35) * 2.8);
    const bottomLight = light((y - .6) * 4);
    const topShade = light((y + .62) * 2.2);
    const bottomShade = light((y - .84) * 3.5);
    for (let col = 0; col < size; col++) {
      const x = 2 * col / size - 1;
      const distance = x * x + y * y;
      if (distance > 1) continue;
      const tone = 3.4 + upper[col] * topLight + lower[col] * bottomLight
        - shadow[col] * topShade - base[col] * bottomShade
        + rim[col] * light((y - .09 + .5 * (x - .8)) * 2.8);
      const value = Math.max(0, Math.min(7.999, tone + (grain() + grain() - 1) * 1.52));
      const dark = Math.floor(value);
      const mix = value - dark;
      const i = (row * size + col) * 4;
      const ink = (grain() - .5) * 44;
      for (let channel = 0; channel < 3; channel++) {
        const a = palette[dark][channel];
        const b = palette[dark + 1][channel];
        pixels.data[i + channel] = a + (b - a) * mix + ink;
      }
      pixels.data[i + 3] = 255;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  return texture;
}

function setupPrint(canvas, ctx) {
  const hero = canvas.closest(".hero");
  let print;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = n => Math.min(1, Math.max(0, n));
  // Each row is an independently moving strip. The fragments at its edge
  // travel further when the pointer approaches or the page scrolls.
  const rows = 100;
  const strips = Array.from({ length: rows }, (_, i) => {
    const edge = Math.sqrt(1 - ((i + .5) * 2 / rows - 1) ** 2);
    const offset = Math.sin(i * 23.51) ** 8 * .075 + Math.sin(i * .2) * .008;
    return { edge, offset, distance: Math.cos(i * 27) ** 4 };
  });
  let visible = false;
  let frame = 0;
  let last = 0;
  let start = 0;
  let tap = 0;
  let x = 0, y = .48, force = 0, scroll = 0;
  let targetX = 0, targetY = y, targetForce = 0, targetScroll = 0;

  function paint(burst) {
    print ??= makePrint();
    const side = Math.round(canvas.height * .79 / rows) * rows;
    const height = side / rows;
    const top = Math.round((canvas.height - side) / 2);
    const left = canvas.width * .46 - side / 2;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const unit = print.height / rows;
    strips.forEach(({ edge, offset, distance }, i) => {
      const t = i / rows;
      const wave = Math.exp(-((t - y) ** 2) * 34);
      const spread = burst + wave * force + scroll * .85;
      const shift = side * (offset * edge + .025 * x + spread * (.015 + .105 * distance) * edge);
      const line = top + i * height;
      const cut = Math.min(edge, (.05 + distance * .11) * (1 + spread));
      const end = (1 + edge) / 2 - cut;
      const width = print.width * end;
      const dx = left + shift;
      ctx.drawImage(print, 0, i * unit, width, unit, dx, line, side * end, height);
      for (let j = 0; j < 8; j++) {
        const k = j / 8;
        const jump = k * k * (.06 + .23 * distance + .21 * spread);
        const px = end + cut * k;
        const size = side * cut / 8;
        ctx.drawImage(print, px * print.width, i * unit, print.width * cut / 8, unit,
          dx + side * (px + jump * edge), line, size * (1 - k * .48), height);
      }
    });
  }

  function update(time) {
    frame = 0;
    if (!visible || document.hidden || reduce.matches) return;
    if (!start) start = time;
    const mix = 1 - Math.exp(-Math.min(50, time - last) / 78);
    last = time;
    x += (targetX - x) * mix;
    y += (targetY - y) * mix;
    force += (targetForce - force) * mix;
    scroll += (targetScroll - scroll) * mix;
    const burst = (1 - clamp((time - start) / 1150)) ** 3
      + (tap ? Math.sin(Math.PI * clamp((time - tap) / 740)) : 0);
    paint(burst);
    if (burst > .0001 || Math.abs(targetX - x) + Math.abs(targetY - y)
        + Math.abs(targetForce - force) + Math.abs(targetScroll - scroll) > .001) requestDraw();
  }

  function requestDraw() {
    if (!frame && visible && !reduce.matches && !document.hidden) frame = requestAnimationFrame(update);
  }
  function resize() {
    if (!canvas.clientWidth) return;
    const ratio = Math.min(Math.max(devicePixelRatio, 1.4), 2);
    canvas.width = Math.round(canvas.clientWidth * ratio);
    canvas.height = Math.round(canvas.clientHeight * ratio);
    paint(0);
    canvas.parentElement.classList.add("ready");
    requestDraw();
  }
  function pointer(event) {
    if (reduce.matches) return;
    const rect = canvas.getBoundingClientRect();
    targetX = clamp((event.clientX - rect.left) / rect.width) * 2 - 1;
    targetY = clamp(((event.clientY - rect.top) / rect.height - .105) / .79);
    targetForce = event.pointerType === "touch" ? 0 : .85;
    if (event.type === "pointerdown") tap = performance.now();
    requestDraw();
  }
  function onScroll() {
    if (!visible || reduce.matches) return;
    targetScroll = clamp(window.scrollY / Math.max(1, hero.offsetHeight));
    requestDraw();
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    onScroll();
  }).observe(canvas);
  new ResizeObserver(resize).observe(canvas);
  hero.addEventListener("pointermove", event => {
    if (event.pointerType !== "touch") pointer(event);
  });
  hero.addEventListener("pointerdown", pointer);
  hero.addEventListener("pointerleave", () => {
    targetX = targetForce = 0;
    requestDraw();
  });
  window.addEventListener("scroll", onScroll, { passive: true });
  document.addEventListener("visibilitychange", requestDraw);
  reduce.addEventListener("change", () => {
    if (!reduce.matches) return onScroll();
    x = targetX = force = targetForce = scroll = targetScroll = 0;
    if (canvas.clientWidth) paint(0);
  });
}

const orb = document.getElementById("orb");
const context = orb.getContext("2d");
if (context) setupPrint(orb, context);

// Echo the pieces from the opening print at the edges of the release panel.
function setupScatter(canvas, ctx) {
  const panel = canvas.parentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let frame = 0;
  let pointer = null;
  let visible = false;

  function draw() {
    frame = 0;
    const { width, height } = canvas;
    const rect = panel.getBoundingClientRect();
    const amount = reduce.matches ? 1 : Math.min(1, (innerHeight - rect.top) / height);
    const depth = width < 980 ? .09 : .19;
    const step = Math.max(8, Math.round(width / 84));
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "#141410";
    for (let y = 0; y < height; y += step) {
      for (let x = 0; x < width * depth; x += step) {
        for (const side of [0, 1]) {
          const px = side ? width - x - step : x;
          const phase = Math.sin(y * .013 + amount * 3 + side * Math.PI);
          const strength = 1 - x / (width * depth) + .24 * phase;
          const noise = Math.sin(px * 17.4 + y * 81.7) ** 2;
          const near = pointer ? Math.max(0, 1 - Math.hypot(px - pointer.x, y - pointer.y) / 145) : 0;
          const size = step * Math.max(0, strength * .64 - noise * .42) * (1 - near);
          ctx.fillRect(px + (step - size) / 2, y, size, size);
        }
      }
    }
  }
  function schedule() {
    if (!frame && visible) frame = requestAnimationFrame(draw);
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  }).observe(panel);
  new ResizeObserver(() => {
    canvas.width = canvas.clientWidth;
    canvas.height = canvas.clientHeight;
    schedule();
  }).observe(canvas);
  panel.addEventListener("pointermove", event => {
    if (reduce.matches) return;
    const rect = canvas.getBoundingClientRect();
    pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    schedule();
  });
  function reset() {
    pointer = null;
    schedule();
  }
  panel.addEventListener("pointerleave", reset);
  reduce.addEventListener("change", reset);
  window.addEventListener("scroll", () => { if (!reduce.matches) schedule(); }, { passive: true });
}

const scatter = document.getElementById("scatter");
const scatterContext = scatter.getContext("2d");
if (scatterContext) setupScatter(scatter, scatterContext);
