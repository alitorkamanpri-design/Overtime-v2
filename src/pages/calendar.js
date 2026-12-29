import { el, ui } from '../ui/classes.js'
import { api } from '../api/api.js'
import { toFaDigits } from '../core/calc.js'
import {
  WEEKDAY_NAMES,
  currentMonthKey,
  daysInJalaliMonth,
  formatJalali,
  jalaliWeekday,
  monthLabel,
  todayJalaliString,
} from '../core/jalali.js'
import { getSelectedMonth } from './month.js'

export function renderCalendarPage(root) {
  const yearMonth = getSelectedMonth() || currentMonthKey()
  const [year, month] = yearMonth.split('-').map(Number)
  const days = daysInJalaliMonth(year, month)
  const firstWeekday = jalaliWeekday(formatJalali(year, month, 1)) || 0
  const today = todayJalaliString()
  const coverage = api.holidayCoverage()
  const records = api.listOvertimes({ yearMonth })
  const holidayRecordDays = new Set(records.filter((item) => item.isHoliday).map((item) => item.dateJalali))
  const recordDays = new Set(records.map((item) => item.dateJalali))
  const settings = api.getSettings()

  root.innerHTML = ''
  const page = el('section', { className: 'animate-fade-in flex flex-col gap-lg' })
  page.appendChild(
    el('div', {}, [
      el('h2', { className: ui.pageTitle, text: 'تقویم شمسی' }),
      el('p', {
        className: ui.helper,
        text: 'روزهای دارای رکورد و تعطیل رسمی مشخص شده‌اند. انتخاب روز فقط فرم ثبت را باز می‌کند.',
      }),
    ]),
  )

  const card = el('div', { className: `${ui.card} ${ui.cardPad} flex flex-col gap-md` })
  const head = el('div', { className: 'grid grid-cols-7 gap-xs' })
  WEEKDAY_NAMES.forEach((name) => {
    head.appendChild(el('div', { className: 'text-center text-xs text-text-muted', text: name.slice(0, 1) }))
  })
  card.appendChild(head)

  const grid = el('div', { className: 'grid grid-cols-7 gap-xs', role: 'grid', 'aria-label': monthLabel(yearMonth) })
  for (let i = 0; i < firstWeekday; i += 1) {
    grid.appendChild(el('div', { className: 'h-11' }))
  }
  for (let day = 1; day <= days; day += 1) {
    const dateJalali = formatJalali(year, month, day)
    const holiday = api.holidayInfo(dateJalali)
    const hasRecord = recordDays.has(dateJalali)
    const isFriday = jalaliWeekday(dateJalali) === 6
    const classes = [
      'relative h-11 rounded-xl text-sm font-medium border transition-colors duration-150 tabular-nums',
      dateJalali === today ? 'border-primary shadow-focus' : 'border-border-light',
      holiday?.isOfficialHoliday ? 'bg-badge-holiday-bg text-badge-holiday-fg' : 'bg-bg-tertiary text-text-primary',
      isFriday && !holiday?.isOfficialHoliday ? 'text-danger' : '',
    ]
    const btn = el('button', {
      type: 'button',
      className: classes.join(' '),
      text: toFaDigits(day),
      'aria-label': `${toFaDigits(day)} ${monthLabel(yearMonth)}${holiday?.title ? `، ${holiday.title}` : ''}${hasRecord ? '، دارای رکورد' : ''}`,
      onClick: () => {
        location.hash = `#/register?date=${dateJalali}`
      },
    })
    if (hasRecord) {
      const dot = el('span', {
        className: `absolute bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full ${
          holidayRecordDays.has(dateJalali) ? 'bg-accent' : 'bg-success'
        }`,
        'aria-hidden': 'true',
      })
      btn.appendChild(dot)
    }
    grid.appendChild(btn)
  }
  card.appendChild(grid)
  card.appendChild(
    el('p', {
      className: ui.muted,
      text: 'نقطه سبز یعنی رکورد عادی، نقطه کهربایی یعنی تعطیل‌کاری. رنگ کهربایی روز یعنی تعطیل رسمی. جمعه فقط آخر هفته است.',
    }),
  )
  page.appendChild(card)

  const source = el('div', { className: `${ui.card} ${ui.cardPad} flex flex-col gap-sm` }, [
    el('h3', { className: ui.sectionTitle, text: 'منبع تعطیلات' }),
    el('p', { className: ui.helper, text: coverage.source }),
    el('p', { className: ui.muted, text: coverage.sourceDetail }),
    el('p', {
      className: `${ui.muted} tabular-nums`,
      text: `سال‌های پوشش‌داده‌شده: ${coverage.years.map((item) => toFaDigits(item)).join('، ')}`,
    }),
    el('p', { className: ui.muted, text: coverage.lunarCaveat }),
  ])
  if (!coverage.years.includes(year)) {
    source.appendChild(
      el('p', {
        className: ui.helper,
        text: 'برای این سال فهرست تعطیلات رسمی موجود نیست؛ ثبت همچنان ممکن است و وضعیت تعطیل دستی می‌ماند.',
      }),
    )
  } else if (settings.suggestHolidays === false) {
    source.appendChild(
      el('p', { className: ui.helper, text: 'پیشنهاد خودکار تعطیل در تنظیمات خاموش است.' }),
    )
  }
  page.appendChild(source)
  root.appendChild(page)
}
