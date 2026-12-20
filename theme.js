// Runs before the page is drawn so the saved choice never flashes.
const page = document.documentElement
page.classList.add('script')
let saved
try { saved = localStorage.getItem('skiet-theme') } catch {}
if (saved === 'light' || saved === 'dark') page.dataset.theme = saved
