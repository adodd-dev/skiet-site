const page = document.documentElement;
const themeKey = "skiet-theme";

try {
  const saved = localStorage.getItem(themeKey);
  if (saved === "light" || saved === "dark") page.dataset.theme = saved;
} catch {
  // Follow the system when browser storage is unavailable.
}

document.addEventListener("DOMContentLoaded", () => {
  const menu = document.querySelector("#theme");
  const toggle = menu.querySelector("summary");
  const choices = menu.querySelectorAll("input");
  const theme = page.dataset.theme || "system";

  for (const choice of choices) choice.checked = choice.value === theme;
  menu.hidden = false;

  menu.addEventListener("change", (event) => {
    const value = event.target.value;
    if (value === "system") delete page.dataset.theme;
    else page.dataset.theme = value;

    try {
      if (value === "system") localStorage.removeItem(themeKey);
      else localStorage.setItem(themeKey, value);
    } catch {
      // The choice still works for this page.
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menu.open) {
      menu.open = false;
      toggle.focus();
    }
  });

  function closeOutside(event) {
    if (!menu.contains(event.target)) menu.open = false;
  }

  document.addEventListener("click", closeOutside);
  document.addEventListener("focusin", closeOutside);
});
