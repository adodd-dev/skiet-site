// A local illustration of resume. No file access or network requests.
const demo = document.getElementById("demo");
const wave = document.getElementById("wave");
const progress = demo.querySelector("progress");
const amount = document.getElementById("amount");
const message = document.getElementById("outcome");
const control = document.getElementById("resume");
const action = document.getElementById("simulate");
const start = document.getElementById("try");
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const icons = {
  Reconnect: "M7 4v16l12-8Z",
  Disconnect: "M6 5h4v14H6zM14 5h4v14h-4z",
  Replay: "M20 10a8 8 0 1 0 0 5M20 4v6h-6"
};

// Draw the static ribbon once per size. Only the active example moves.
function drawWave() {
  const { width, height } = wave.getBoundingClientRect();
  const scale = Math.min(devicePixelRatio, 2);
  const ctx = wave.getContext("2d");
  if (!ctx || !width || !height) return;
  wave.width = Math.round(width * scale);
  wave.height = Math.round(height * scale);
  ctx.scale(scale, scale);

  const gradient = ctx.createLinearGradient(0, 0, width, 0);
  ["#128aff", "#00c9fe", "#2332ff", "#9712ff", "#3821ff",
    "#9925ff", "#fe06d7", "#aa20f5", "#3355ff"].forEach((color, i) => {
    gradient.addColorStop(i / 8, color);
  });
  ctx.fillStyle = gradient;

  // A repeatable pattern avoids reshuffling the dots on rotation.
  let seed = 31;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const unit = Math.max(3, width / 220);
  const compact = width <= 580;
  // Closely spaced rows suggest the checked pieces that stay in place.
  const middle = compact ? .43 : .47;
  const amplitude = compact ? .19 : .245;
  function path(x) {
    return height * (middle + amplitude * Math.cos((x - .5) * Math.PI * 4.35) * Math.sin(Math.PI * x));
  }
  for (let column = 0; column <= 180; column++) {
    const x = .1 + .8 * column / 180;
    const y = path(x);
    const side = width / 240;
    for (let row = -3; row <= 3; row++) {
      ctx.globalAlpha = 1 - Math.abs(row) * .13;
      ctx.fillRect(x * width, y + row * side * 1.08, side, side);
    }
  }
  for (let i = 0; i < (compact ? 1350 : 3000); i++) {
    const x = random();
    const outside = x < .1 || x > .9;
    if (outside && random() > .13) continue;
    const phase = (x - .5) * Math.PI * 4.35;
    const y = path(x);
    const spread = random() + random() + random() - 1.5;
    const scatter = outside || random() < .23;
    const radius = scatter ? .18 : .062 + .025 * Math.sin(phase);
    const size = unit * (.19 + random() * (scatter ? .76 : 1));
    ctx.globalAlpha = .48 + random() * .51;
    const offset = y + height * spread * radius;
    if (offset < height * .12 || offset > height * .83) continue;
    if ((x < .16 || x > .84) && offset > height * .56) continue;
    ctx.fillRect(x * width, offset, size, size);
  }
}

let running = false;
let visible = false;
let timer;

function setState(label, text) {
  message.textContent = text;
  control.querySelector("path").setAttribute("d", icons[label]);
  control.classList.toggle("replay", label === "Replay");
  control.setAttribute("aria-label", label + " example transfer");
  control.title = label;
  action.textContent = label;
  running = label === "Disconnect";
  schedule();
}

function showProgress(saved) {
  progress.value = saved;
  amount.textContent = saved + " of 30 GB saved";
}

function schedule() {
  clearInterval(timer);
  const active = running && visible && !document.hidden;
  demo.classList.toggle("active", active && !motion.matches);
  if (!active) return;
  timer = setInterval(() => {
    showProgress(progress.value + 1);
    if (progress.value === progress.max) {
      setState("Replay", "Example complete. All 30 GB saved.");
    }
  }, 315);
}

function toggle() {
  if (running) {
    setState("Reconnect", "Example interrupted at " + progress.value + " GB.");
  } else if (progress.value === progress.max) {
    showProgress(15);
    setState("Reconnect", "Example interrupted at 15 GB.");
  } else {
    setState("Disconnect", "Example continuing from " + progress.value + " GB.");
  }
}

new ResizeObserver(drawWave).observe(wave);
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  schedule();
}).observe(demo);
document.addEventListener("visibilitychange", schedule);
motion.addEventListener("change", schedule);
control.hidden = false;
action.hidden = false;
control.addEventListener("click", toggle);
action.addEventListener("click", toggle);
start.firstChild.textContent = "Try the demo";
start.href = "#demo";
start.addEventListener("click", event => {
  event.preventDefault();
  if (!running) {
    if (progress.value === progress.max) showProgress(15);
    toggle();
  }
  demo.scrollIntoView({ block: "center" });
  control.focus({ preventScroll: true });
});
setState("Reconnect", "Example interrupted at 15 GB.");
