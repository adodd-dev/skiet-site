// A local illustration of resume. No file access or network requests.
const demo = document.getElementById("demo");
const packets = demo.querySelector(".packets");
const percent = document.getElementById("percent");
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

for (let i = 0; i < progress.max; i++) {
  packets.append(document.createElement("i"));
}

let running = false;
let visible = false;
let timer;

function setState(label, text) {
  message.textContent = text;
  control.querySelector("path").setAttribute("d", icons[label]);
  control.classList.toggle("replay", label === "Replay");
  action.textContent = label;
  running = label === "Disconnect";
  schedule();
}

function showProgress(saved) {
  progress.value = saved;
  percent.textContent = Math.round(saved / progress.max * 100) + "%";
  for (let i = 0; i < packets.children.length; i++) {
    packets.children[i].classList.toggle("saved", i < saved);
  }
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

showProgress(progress.value);
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  schedule();
}).observe(demo);
document.addEventListener("visibilitychange", schedule);
motion.addEventListener("change", schedule);
control.hidden = false;
control.addEventListener("click", toggle);
start.firstChild.textContent = "Try the demo";
start.addEventListener("click", event => {
  event.preventDefault();
  if (!running) {
    if (progress.value === progress.max) showProgress(15);
    toggle();
  }
  const content = demo.querySelector(".wrap");
  const room = innerHeight - document.querySelector("header").offsetHeight;
  const target = content.offsetHeight <= room ? content : control;
  target.scrollIntoView({ block: "center" });
  control.focus({ preventScroll: true });
});
setState("Reconnect", "Example interrupted at 15 GB.");
