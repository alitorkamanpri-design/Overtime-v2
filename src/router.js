import { renderMonthPage, getSelectedMonth } from './pages/month.js'
import { renderRegisterPage } from './pages/register.js'
import { renderRemindersPage } from './pages/reminders.js'
import { renderProfilePage } from './pages/profile.js'
import { renderOnboardingPage } from './pages/onboarding.js'
import { renderReportPage } from './pages/report.js'
import { renderCalendarPage } from './pages/calendar.js'
import { clearHeaderOffset, renderAppHeader, renderBottomNav } from './ui/shell.js'
import { api } from './api/api.js'

function parseRoute() {
  const raw = location.hash || '#/month'
  const [path] = raw.split('?')
  const normalized = path === '#/' || path === '#' ? '#/month' : path
  return normalized
}

export function startRouter({ headerEl, mainEl, navEl, onRoute }) {
  const ctx = {
    refresh() {
      render()
    },
  }
  let lastRoute = ''

  function render() {
    let route = parseRoute()

    if (api.needsOnboarding() && route !== '#/onboarding') {
      location.hash = '#/onboarding'
      route = '#/onboarding'
    }

    const hideNav = route === '#/onboarding'
    const hideHeader = route === '#/onboarding'
    const isRegister = route.startsWith('#/register')

    headerEl.hidden = hideHeader
    if (hideHeader) {
      headerEl.innerHTML = ''
      clearHeaderOffset()
    } else {
      renderAppHeader(headerEl, {
        route: isRegister ? '#/month' : route,
        yearMonth: getSelectedMonth(),
        onMonthChange: () => render(),
      })
    }

    document.querySelectorAll('.register-sheet-page').forEach((node) => node.remove())
    mainEl.innerHTML = ''
    if (route === '#/onboarding') renderOnboardingPage(mainEl, ctx)
    else if (isRegister) {
      renderMonthPage(mainEl, ctx)
      renderRegisterPage(document.body, ctx)
    } else if (route === '#/reminders') renderRemindersPage(mainEl, ctx)
    else if (route === '#/profile') renderProfilePage(mainEl, ctx)
    else if (route === '#/report') renderReportPage(mainEl, ctx)
    else if (route === '#/calendar') renderCalendarPage(mainEl, ctx)
    else renderMonthPage(mainEl, ctx)

    if (hideNav) {
      navEl.innerHTML = ''
      navEl.hidden = true
    } else {
      navEl.hidden = false
      renderBottomNav(navEl, isRegister ? '#/month' : route)
    }

    onRoute?.(route)
    if (!isRegister && route !== lastRoute) window.scrollTo(0, 0)
    lastRoute = route
  }

  window.addEventListener('hashchange', render)
  api.subscribe(() => render())
  render()
  return { render }
}
