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
  const complete = label === "Replay";
  document.getElementById("transfer-heading").textContent = complete
    ? "Transfer complete" : label === "Disconnect" ? "Sending Alpine.mov"
    : progress.value === 15 ? "Your laptop went to sleep" : "Connection lost";
  demo.querySelector(".explain p").textContent = complete
    ? "The desktop saved all 30 GB. Replay the demo to try a different interruption."
    : "Disconnect and reconnect as often as you like. The desktop keeps each piece it has checked.";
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
  const active = running && visible && !demo.hidden && !document.hidden;
  demo.classList.toggle("active", active && !motion.matches);
  if (!active) return;
  timer = setInterval(() => {
    showProgress(progress.value + 1);
    if (progress.value === progress.max) {
      setState("Replay", "All 30 GB saved.");
    }
  }, 315);
}

function toggle() {
  if (running) {
    setState("Reconnect", "Interrupted at " + progress.value + " GB.");
  } else if (progress.value === progress.max) {
    showProgress(15);
    setState("Reconnect", "Interrupted at 15 GB.");
  } else {
    setState("Disconnect", "Continuing from " + progress.value + " GB.");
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
  selectTab(tabs[0]);
  if (!running) {
    if (progress.value === progress.max) showProgress(15);
    toggle();
  }
  const content = showcase.querySelector(".wrap");
  const room = innerHeight - document.querySelector("header").offsetHeight;
  const target = content.offsetHeight <= room ? content : control;
  target.scrollIntoView({ block: "center" });
  control.focus({ preventScroll: true });
});
setState("Reconnect", "Interrupted at 15 GB.");

// Keyboard and touch users can explore the same three examples.
const showcase = document.getElementById("showcase");
const choices = showcase.querySelector(".choices");
const tabs = [...choices.children];
function selectTab(selected) {
  for (const tab of tabs) {
    const panel = document.getElementById(tab.getAttribute("aria-controls"));
    const active = tab === selected;
    panel.hidden = !active;
    tab.setAttribute("aria-selected", String(active));
    tab.tabIndex = active ? 0 : -1;
  }
  schedule();
}

choices.setAttribute("role", "tablist");
choices.setAttribute("aria-label", "Desktop examples");
tabs.forEach((tab, i) => {
  const panel = document.getElementById(tab.getAttribute("aria-controls"));
  tab.setAttribute("role", "tab");
  panel.setAttribute("role", "tabpanel");
  panel.setAttribute("aria-labelledby", tab.id);
  tab.addEventListener("click", () => selectTab(tab));
  tab.addEventListener("keydown", event => {
    const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const target = tabs[(next + tabs.length) % tabs.length];
    selectTab(target);
    target.focus();
  });
});
selectTab(tabs.find(tab => tab.getAttribute("aria-controls") === location.hash.slice(1)) || tabs[0]);
choices.hidden = false;
for (const link of document.querySelectorAll("[data-tab]")) {
  link.addEventListener("click", event => {
    event.preventDefault();
    const tab = document.getElementById(link.dataset.tab);
    selectTab(tab);
    tab.focus({ preventScroll: true });
    showcase.scrollIntoView({ block: "start" });
  });
}

const confirmPairing = document.getElementById("confirm");
const pairingStatus = document.querySelector("#pairing [role=status]");
let paired = false;
confirmPairing.hidden = false;
confirmPairing.addEventListener("click", () => {
  paired = !paired;
  pairingStatus.textContent = paired ? "Paired in this demo." : "Do all three words match?";
  confirmPairing.textContent = paired ? "Reset pairing" : "Words match";
});

const accept = document.getElementById("accept");
const files = [...document.querySelectorAll("#receive input")];
const selectionStatus = document.querySelector("#receive [role=status]");
let accepted = false;
function updateSelection() {
  const count = files.filter(file => file.checked).length;
  const label = count === 1 ? "1 file" : count + " files";
  selectionStatus.textContent = accepted
    ? count ? label + " accepted in this demo." : "Transfer declined."
    : label + " selected";
  accept.textContent = accepted ? "Try again" : count === 0 ? "Decline" : count === 1 ? "Accept file" : "Accept files";
  for (const file of files) file.disabled = accepted;
}
for (const file of files) file.addEventListener("change", updateSelection);
accept.hidden = false;
accept.addEventListener("click", () => {
  accepted = !accepted;
  if (!accepted) files.forEach(file => { file.checked = true; });
  updateSelection();
});
updateSelection();
