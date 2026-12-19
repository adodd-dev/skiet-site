const page = document.documentElement;
const system = matchMedia("(prefers-color-scheme: dark)");
const themeKey = "skiet-theme";

try {
  const saved = localStorage.getItem(themeKey);
  if (saved === "light" || saved === "dark") page.dataset.theme = saved;
} catch {
  // Follow the system when storage is unavailable.
}

document.addEventListener("DOMContentLoaded", () => {
  const button = document.getElementById("theme");
  const systemTheme = () => system.matches ? "dark" : "light";
  const nextTheme = () => (page.dataset.theme || systemTheme()) === "light" ? "dark" : "light";

  function updateLabel() {
    const action = "Switch to " + nextTheme() + " mode";
    button.setAttribute("aria-label", action);
    button.title = action;
  }

  button.addEventListener("click", () => {
    const next = nextTheme();
    if (next === systemTheme()) delete page.dataset.theme;
    else page.dataset.theme = next;
    updateLabel();
    try {
      if (page.dataset.theme) localStorage.setItem(themeKey, next);
      else localStorage.removeItem(themeKey);
    } catch {
      // The selection still works for the current page.
    }
  });

  system.addEventListener("change", updateLabel);
  updateLabel();
  button.hidden = false;
});
