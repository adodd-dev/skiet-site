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

const dismiss = document.querySelector(".announcement button");
dismiss.hidden = false;
dismiss.addEventListener("click", () => {
  dismiss.parentElement.hidden = true;
  document.getElementById("try").focus({ preventScroll: true });
});

// The wordmark keeps its text for assistive technology and script-free pages.
function drawName() {
  const name = document.querySelector(".matrix");
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const letters = [
    ["0111110","1100011","1100000","1110000","0111110","0000111","0000011","1100011","0111110"],
    ["110000","110000","110000","110011","110110","111100","111110","110011","110011"],
    ["11","11","00","11","11","11","11","11","11"],
    ["000000","000000","000000","011110","110011","111111","110000","110011","011110"],
    ["00000","01100","01100","11111","01100","01100","01100","01101","00111"]
  ];
  canvas.width = (letters.reduce((sum, letter) => sum + letter[0].length + 1, 0) - 1) * 16;
  canvas.height = 9 * 16;
  ctx.fillStyle = "white";
  let left = 0;
  for (const letter of letters) {
    letter.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (row[x] === "0") continue;
        ctx.beginPath();
        ctx.arc((left + x) * 16 + 8, y * 16 + 8, 7.1, 0, 2 * Math.PI);
        ctx.fill();
      }
    });
    left += letter[0].length + 1;
  }
  canvas.setAttribute("aria-hidden", "true");
  const label = document.createElement("span");
  label.className = "sr-only";
  label.textContent = name.textContent + " ";
  name.replaceChildren(canvas, label);
}

function setupField(canvas, ctx) {
  const hero = canvas.parentElement;
  const trail = hero.querySelector(".connection");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = n => Math.min(1, Math.max(0, n));
  let width = 0, height = 0, span = 0;
  let visible = false;
  let pending = 0;
  let last = 0;
  let start = null;
  let tap = null;
  const current = { x: .5, y: .35, force: 0, offset: 0 };
  const target = { ...current };

  // Two sheets of dots bend with the pointer. Leave the reading area clear.
  function paint(intro, ripple) {
    ctx.clearRect(0, 0, width, height);
    const rows = width < 650 ? 9 : 14;
    const columns = Math.ceil(width / 32);
    const depth = width < 650 ? .15 : .28;
    const radius = Math.min(1.65, width / 1050 + .24);
    const phase = current.offset * 4 + intro * 3 + (current.x - .5) * 2;
    for (const side of [0, 1]) {
      for (let i = 0; i < columns; i++) {
        const t = i / columns;
        const x = (side ? 1 - t * depth : t * depth) * width;
        const amplitude = .14 * Math.sin(t * 4.6 + phase + side * 2);
        const middle = (.39 + amplitude + (current.y - .35) * .1) * height;
        for (let row = -rows; row <= rows; row++) {
          const v = row / rows;
          const dx = v * 18 * Math.sin(t * 5 + phase);
          const y = middle + v * height * (.16 + .042 * Math.cos(phase + i / 8));
          const range = Math.hypot(x - current.x * width, y - current.y * height);
          const near = Math.max(0, 1 - range / 200) * current.force;
          const wave = Math.sin(range * .035 - ripple * 10) * Math.sin(ripple * Math.PI);
          ctx.globalAlpha = (1 - t * t) * (1 - v * v) * (.65 + near * .35);
          ctx.fillStyle = side ? "#b2b1ff" : "#80e0ff";
          const r = radius * (1 + near * 1.2 + wave * .36);
          ctx.fillRect(x + dx + near * 14, y + wave * 15 - near * 28, r * 1.5, r * 1.5);
        }
      }
    }
    const progress = (current.x - .5) * .64 + current.offset * .32 - intro * .42;
    trail.style.setProperty("--packet", (span * Math.max(-.44, Math.min(.44, progress))) + "px");
  }

  function requestDraw() {
    if (pending || !visible || reduce.matches || document.hidden) return;
    pending = requestAnimationFrame(update);
  }
  function update(time) {
    pending = 0;
    if (!visible || reduce.matches || document.hidden) return;
    start ??= time;
    const mix = 1 - Math.exp(-Math.min(48, time - last) / 96);
    last = time;
    let distance = 0;
    for (const key in current) {
      const delta = target[key] - current[key];
      current[key] += delta * mix;
      distance += Math.abs(delta);
    }
    const intro = (1 - clamp((time - start) / 2300)) ** 2;
    const ripple = tap === null ? 1 : clamp((time - tap) / 850);
    paint(intro, ripple);
    if (distance > .001 || intro > 0 || ripple < 1) requestDraw();
  }
  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    span = trail.offsetWidth;
    const ratio = Math.min(devicePixelRatio, 1.5);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.scale(ratio, ratio);
    paint(0, 1);
    requestDraw();
  }
  function pointer(event) {
    if (reduce.matches || !width || !height) return;
    const rect = canvas.getBoundingClientRect();
    target.x = clamp((event.clientX - rect.left) / width);
    target.y = clamp((event.clientY - rect.top) / height);
    target.force = 1;
    if (event.type === "pointerdown") tap = performance.now();
    requestDraw();
  }
  hero.addEventListener("pointermove", pointer);
  hero.addEventListener("pointerdown", pointer);
  hero.addEventListener("pointerleave", () => {
    Object.assign(target, { x: .5, y: .35, force: 0 });
    requestDraw();
  });
  function scroll() {
    if (!visible || reduce.matches) return;
    target.offset = clamp(window.scrollY / height);
    requestDraw();
  }
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    scroll();
  }).observe(hero);
  window.addEventListener("scroll", scroll, { passive: true });
  document.addEventListener("visibilitychange", requestDraw);
  reduce.addEventListener("change", () => {
    if (!reduce.matches) return scroll();
    Object.assign(target, { x: .5, y: .35, force: 0, offset: 0 });
    Object.assign(current, target);
    paint(0, 1);
  });
}

drawName();
const field = document.getElementById("field");
const context = field.getContext("2d");
if (context) setupField(field, context);
