// Old addresses that end in .html show the short one.
if (/\.html$/.test(location.pathname) && location.protocol !== 'file:') history.replaceState(null, '', location.pathname.replace(/(index)?\.html$/, '') + location.search + location.hash)
// Runs before the page is drawn so the saved choice never flashes.
const page = document.documentElement
page.classList.add('script')
if (window.WebGL2RenderingContext) page.classList.add('solid')
let saved
try { saved = localStorage.getItem('skiet-theme') } catch {}
if (saved === 'light' || saved === 'dark') page.dataset.theme = saved
