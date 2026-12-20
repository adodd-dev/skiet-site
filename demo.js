// This illustration never reads files or opens a network connection.
const showcase = document.getElementById("showcase");
const pin = showcase.querySelector(".pin");
const stage = pin.querySelector(".wrap");
const header = document.querySelector("header");
const demo = document.getElementById("demo");
const progress = demo.querySelector("progress");
const packets = demo.querySelector(".packets");
const packet = demo.querySelector(".packet");
const cable = demo.querySelector(".cable");
const heading = document.getElementById("transfer-heading");
const explanation = demo.querySelector(".explain p");
const message = document.getElementById("outcome");
const advance = document.getElementById("advance");
const replay = document.getElementById("replay");
const skip = document.getElementById("skip-demo");
const motion = matchMedia("(prefers-reduced-motion: reduce)");

for (let i = 0; i < progress.max; i++) {
  packets.append(document.createElement("i"));
}

// Hold the same checked bytes during both the break and the reconnection.
const phases = [
  { at: 0, name: "sending", title: "Sending Alpine.mov",
    text: "The desktop checks each piece of the video as it arrives.",
    cue: "Scroll to send the file", control: "Show interruption" },
  { at: .34, name: "broken", title: "Connection lost",
    text: "The laptop went to sleep. The desktop kept all 15 GB.",
    cue: "Keep scrolling to reconnect", control: "Show recovery" },
  { at: .6, name: "resumed", title: "Back online",
    text: "Skiet resumes at 15 GB and sends only the missing pieces.",
    cue: "Resuming from 15 GB", control: "Show result" },
  { at: .93, name: "complete", title: "Transfer complete",
    text: "All 30 GB arrived. The first half never had to be sent again.",
    cue: "30 GB saved", control: "Replay" }
];
let pinned = false;
let position = 0;
let currentPhase;
let frame = 0;

function render(next) {
  // A small reverse scroll should never take verified pieces away.
  const value = Math.max(position, Math.min(1, next));
  if (currentPhase && value === position) return;
  position = value;
  const phase = phases.findLast(item => position >= item.at);
  const halfway = progress.max / 2;
  const first = Math.min(1, position / .32);
  const rest = Math.max(0, Math.min(1, (position - .67) / .26));
  const saved = Math.floor(halfway * (first + rest));
  if (saved !== progress.value || !currentPhase) {
    progress.value = saved;
    document.getElementById("amount").textContent = saved + " of 30 GB saved";
    document.getElementById("percent").textContent = Math.round(saved / progress.max * 100) + "%";
    for (let i = 0; i < packets.children.length; i++) {
      packets.children[i].classList.toggle("saved", i < saved);
    }
  }
  if (phase !== currentPhase) {
    currentPhase = phase;
    demo.dataset.phase = phase.name;
    heading.textContent = phase.title;
    explanation.textContent = phase.text;
    const status = document.createElement("span");
    status.className = "sr-only";
    status.textContent = phase.title + ". " + phase.text + " ";
    const cue = pinned ? phase.cue : "Step " + (phases.indexOf(phase) + 1) + " of " + phases.length;
    message.replaceChildren(status, cue);
    advance.hidden = pinned;
    advance.textContent = phase.control;
    replay.hidden = !pinned || phase.name !== "complete";
    skip.hidden = !pinned || !replay.hidden;
  }
  if (phase.name === "broken") {
    // Snap apart first, then draw the ends back together with continued scrolling.
    const pull = pinned ? Math.max(0, (position - .45) / .15) : 0;
    cable.style.setProperty("--reach", String(.58 + .34 * pull));
    cable.style.setProperty("--tilt", (7 - 6 * pull) + "deg");
  }
  if (pinned) {
    const fraction = first < 1 ? first : rest;
    packet.style.transform = "translateX(" + Math.round(fraction * 100) + "%)";
  }
}

function updateScroll() {
  frame = 0;
  if (!pinned) return;
  const range = showcase.offsetHeight - pin.offsetHeight;
  if (range > 0) render((header.offsetHeight - showcase.getBoundingClientRect().top) / range);
}
function scheduleScroll() {
  if (pinned && !frame) frame = requestAnimationFrame(updateScroll);
}

function fitPreview() {
  const fits = stage.offsetHeight + header.offsetHeight + 12 <= innerHeight;
  const enable = fits && !motion.matches && !demo.hidden;
  if (enable !== pinned) {
    pinned = enable;
    showcase.classList.toggle("pinned", enable);
    currentPhase = null;
  }
  if (demo.hidden) return;
  if (!currentPhase) render(position);
  scheduleScroll();
}

function restart() {
  position = 0;
  currentPhase = null;
  render(0);
}

advance.addEventListener("click", () => {
  const next = phases[phases.indexOf(currentPhase) + 1];
  if (next) render(next.at);
  else restart();
});
replay.addEventListener("click", () => {
  showcase.scrollIntoView({ behavior: "instant", block: "start" });
  restart();
  tabs[0].focus({ preventScroll: true });
});

const start = document.getElementById("try");
start.textContent = "Try the demo";
start.addEventListener("click", event => {
  event.preventDefault();
  selectTab(tabs[0]);
  restart();
  tabs[0].focus({ preventScroll: true });
  showcase.scrollIntoView({ block: "start" });
});

window.addEventListener("scroll", scheduleScroll, { passive: true });
window.addEventListener("resize", fitPreview);
motion.addEventListener("change", fitPreview);
new ResizeObserver(fitPreview).observe(stage);

// Keyboard and touch users can explore the same three examples.
const choices = showcase.querySelector(".choices");
const tabs = [...choices.children];
function selectTab(selected) {
  const leavingStory = pinned && selected !== tabs[0] && showcase.getBoundingClientRect().top < 0;
  for (const tab of tabs) {
    const panel = document.getElementById(tab.getAttribute("aria-controls"));
    const active = tab === selected;
    panel.hidden = !active;
    tab.setAttribute("aria-selected", String(active));
    tab.tabIndex = active ? 0 : -1;
  }
  fitPreview();
  if (leavingStory) showcase.scrollIntoView({ block: "start", behavior: "instant" });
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
