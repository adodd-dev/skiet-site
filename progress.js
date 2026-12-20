// Fills in how far each milestone is, straight from the project's issues on GitHub.
// The page already says what each step is for, so nothing is missing if GitHub can't be reached.
const ISSUES = 'https://api.github.com/repos/adodd-dev/skiet/issues?state=all&per_page=100'
// GitHub answers 60 requests an hour from one address, so this asks every two minutes at most.
const FRESH = 115e3, AGAIN = 120e3
const steps = [...document.querySelectorAll('[data-milestone]')]
const fresh = document.querySelector('#live')
const make = (tag, values, ...inside) => { const element = Object.assign(document.createElement(tag), values); element.append(...inside); return element }

const ask = async () => {
  let kept
  try { kept = JSON.parse(localStorage.getItem('skiet-progress')) } catch {}
  if (kept && Date.now() - kept.at < FRESH) return kept
  try {
    const issues = []
    for (let page = 1; issues.length === (page - 1) * 100 && page < 5; page++) {
      const answer = await fetch(`${ISSUES}&page=${page}`, { headers: { accept: 'application/vnd.github+json' } })
      if (!answer.ok) throw Error(answer.status)
      issues.push(...await answer.json())
    }
    kept = {
      at: Date.now(),
      tasks: issues.filter(issue => !issue.pull_request && issue.milestone).map(({ number, title, state, html_url, milestone, closed_at }) => (
        { number, title, done: state === 'closed', link: html_url, step: milestone.title, over: milestone.state === 'closed', when: closed_at })),
    }
    try { localStorage.setItem('skiet-progress', JSON.stringify(kept)) } catch {}
  } catch (error) {
    // Out of requests or offline: the last known numbers are better than none.
    if (!kept) throw error
  }
  return kept
}

const show = ({ tasks }) => {
  // The page lists the steps in order. The first one that isn't finished is being worked on.
  const open = [...new Set(steps.map(step => step.dataset.milestone))].filter(name => !tasks.some(task => task.step === name && task.over))
  for (const step of steps) {
    const name = step.dataset.milestone, place = open.indexOf(name), over = place < 0
    const mine = tasks.filter(task => task.step === name).sort((a, b) => b.done - a.done || a.number - b.number)
    const done = mine.filter(task => task.done).length
    const state = over ? 'Finished' : place === 0 ? 'Being worked on now' : place === 1 ? 'Next' : 'Later'
    step.style.setProperty('--done', over ? 1 : mine.length ? done / mine.length : 0)
    step.classList.toggle('now', place === 0)
    for (const line of step.querySelectorAll('[data-state]')) line.textContent = state
    for (const line of step.querySelectorAll('[data-count]')) {
      line.textContent = over ? 'Finished' : mine.length ? `${done} of ${mine.length} tasks done` : ''
    }
    for (const list of step.querySelectorAll('[data-tasks]')) {
      list.hidden = !mine.length
      list.replaceChildren(...mine.map((task, i) => {
        const link = make('a', { href: task.link, className: task.done ? 'done' : '', title: task.title }, make('span', { className: 'unseen', textContent: `${task.title}, ${task.done ? 'done' : 'open'}` }))
        const item = make('li', {}, link)
        item.style.setProperty('--i', i)
        return item
      }))
    }
  }
  const first = tasks.filter(task => task.step === open[0])
  Object.assign(document.documentElement.dataset, { done: first.filter(task => task.done).length, tasks: first.length })
  if (!fresh) return
  const latest = tasks.filter(task => task.done).sort((a, b) => b.when.localeCompare(a.when))[0]
  fresh.hidden = false
  fresh.replaceChildren('Live from GitHub. ', ...latest ? ['Last finished: ', make('a', { className: 'link', href: latest.link, textContent: latest.title })] : [])
}

let last = 0
const refresh = async () => {
  if (document.hidden || Date.now() - last < FRESH) return
  last = Date.now()
  try { show(await ask()) } catch {}
}
if (steps.length) {
  refresh()
  setInterval(refresh, AGAIN)
  addEventListener('visibilitychange', refresh)
}
