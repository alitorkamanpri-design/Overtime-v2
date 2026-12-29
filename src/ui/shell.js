import { el, ui } from './classes.js'
import { monthLabel, shiftMonth } from '../core/jalali.js'
import { getSelectedMonth, setSelectedMonth } from '../pages/month.js'

const NAV = [
  { hash: '#/month', label: 'ماه', icon: iconCalendar },
  { hash: '#/report', label: 'گزارش', icon: iconChart },
  { hash: '#/register', label: 'ثبت', icon: iconPlus, fab: true },
  { hash: '#/reminders', label: 'یادداشت', icon: iconNote },
  { hash: '#/profile', label: 'پروفایل', icon: iconUser },
]

const SEGMENTS = [
  { hash: '#/month', label: 'داشبورد' },
  { hash: '#/calendar', label: 'تقویم' },
  { hash: '#/report', label: 'گزارش' },
]

function iconCalendar() {
  return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2" stroke="currentColor" stroke-width="1.8"/><path d="M3 10h18M8 3v4M16 3v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`
}

function iconChart() {
  return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 19V5M4 19h16" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M8 15v-4M12 15V8M16 15v-7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`
}

function iconPlus() {
  return `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 6v12M6 12h12" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`
}

function iconNote() {
  return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M7 4h10a2 2 0 0 1 2 2v14l-4-2-4 2-4-2-4 2V6a2 2 0 0 1 2-2Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9 9h6M9 13h4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`
}

function iconUser() {
  return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="8" r="3.5" stroke="currentColor" stroke-width="1.8"/><path d="M5 19a7 7 0 0 1 14 0" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`
}

function isMonthFamily(hash) {
  return (
    hash === '#/month' ||
    hash === '#/' ||
    hash === '' ||
    hash.startsWith('#/month') ||
    hash.startsWith('#/calendar') ||
    hash.startsWith('#/report')
  )
}

export function renderAppHeader(container, { route, onMonthChange }) {
  container.innerHTML = ''
  const yearMonth = getSelectedMonth()
  const wrap = el('header', {
    className: 'sticky top-0 z-40 safe-top',
  })
  wrap.style.background = 'linear-gradient(180deg, var(--bg-base) 70%, transparent)'
  wrap.style.backdropFilter = 'blur(10px)'

  const inner = el('div', {
    className: 'max-w-md mx-auto px-lg py-md flex flex-col gap-md',
  })

  const top = el('div', { className: 'flex items-center justify-between gap-md' })
  const brand = el('div', { className: 'flex items-center gap-sm min-w-0' }, [
    el('div', {
      className:
        'w-9 h-9 rounded-xl flex items-center justify-center text-sm font-extrabold text-primary border border-badge-success-fg/30 bg-badge-success-bg',
      text: 'ا',
      'aria-hidden': 'true',
    }),
    el('h1', { className: 'text-md font-extrabold text-text-primary truncate', text: 'اضافه‌کاری' }),
  ])

  const capsule = el('div', { className: 'month-capsule' })
  const prev = el('button', {
    type: 'button',
    className: 'w-6 h-6 rounded-full text-text-secondary',
    'aria-label': 'ماه قبل',
    text: '‹',
  })
  const next = el('button', {
    type: 'button',
    className: 'w-6 h-6 rounded-full text-text-secondary',
    'aria-label': 'ماه بعد',
    text: '›',
  })
  const label = el('span', {
    className: 'text-xs font-bold text-text-primary px-xs tabular-nums',
    text: monthLabel(yearMonth),
  })
  prev.addEventListener('click', () => {
    setSelectedMonth(shiftMonth(getSelectedMonth(), -1))
    onMonthChange?.()
  })
  next.addEventListener('click', () => {
    setSelectedMonth(shiftMonth(getSelectedMonth(), 1))
    onMonthChange?.()
  })
  capsule.append(prev, label, next)
  top.append(brand, capsule)
  inner.appendChild(top)

  if (isMonthFamily(route) && !route.startsWith('#/register')) {
    const seg = el('div', { className: 'segmented-control', role: 'tablist', 'aria-label': 'نمای ماه' })
    SEGMENTS.forEach((item) => {
      const active =
        item.hash === '#/month'
          ? route === '#/month' || route === '#/' || route === ''
          : route.startsWith(item.hash)
      const btn = el('button', {
        type: 'button',
        className: `segmented-btn ${active ? 'is-active' : ''}`,
        role: 'tab',
        'aria-selected': active ? 'true' : 'false',
        text: item.label,
      })
      btn.addEventListener('click', () => {
        location.hash = item.hash
      })
      seg.appendChild(btn)
    })
    inner.appendChild(seg)
  }

  wrap.appendChild(inner)
  container.appendChild(wrap)

  requestAnimationFrame(() => {
    document.documentElement.style.setProperty('--header-offset', `${wrap.offsetHeight}px`)
  })
}

export function renderHeaderStats(container, payload) {
  renderAppHeader(container, { route: '#/month', ...payload })
}

export function clearHeaderOffset() {
  document.documentElement.style.setProperty('--header-offset', '0px')
}

export function renderBottomNav(container, activeHash) {
  container.innerHTML = ''
  const nav = el('nav', {
    className: 'fixed bottom-0 inset-x-0 z-50 safe-bottom-nav',
    'aria-label': 'ناوبری اصلی',
  })
  nav.style.background = 'var(--bg-glass)'
  nav.style.backdropFilter = 'blur(16px)'
  nav.style.borderTop = '1px solid var(--border-glass)'

  const row = el('div', {
    className: 'max-w-md mx-auto flex items-end h-[70px] px-xs',
  })

  NAV.forEach((item) => {
    if (item.fab) {
      const slot = el('div', { className: 'flex-1 flex items-start justify-center' })
      const btn = el('button', {
        type: 'button',
        className: 'fab-btn',
        'aria-label': 'ثبت اضافه‌کاری',
      })
      btn.innerHTML = item.icon()
      btn.addEventListener('click', () => {
        location.hash = '#/register'
      })
      slot.appendChild(btn)
      row.appendChild(slot)
      return
    }

    const active =
      (item.hash === '#/month' &&
        (activeHash === '#/month' ||
          activeHash === '#/' ||
          activeHash === '' ||
          activeHash.startsWith('#/month') ||
          activeHash.startsWith('#/calendar'))) ||
      (item.hash === '#/report' && activeHash.startsWith('#/report')) ||
      (item.hash === '#/reminders' && activeHash.startsWith('#/reminders')) ||
      (item.hash === '#/profile' && activeHash.startsWith('#/profile'))
    const a = el('a', {
      href: item.hash,
      className: `${ui.navItem} ${active ? ui.navActive : ui.navIdle}`,
      'aria-current': active ? 'page' : null,
    })
    a.innerHTML = `${item.icon()}<span>${item.label}</span>`
    row.appendChild(a)
  })

  nav.appendChild(row)
  container.appendChild(nav)
}
