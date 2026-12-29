import { el, ui } from '../ui/classes.js'
import { createButton, createEmptyState, createTrendChart } from '../ui/components.js'
import { openBottomSheet, showToast, withLoading } from '../ui/feedback.js'
import { api } from '../api/api.js'
import {
  formatHours,
  formatMoney,
  formatPercentDelta,
  formatTimeFa,
  toFaDigits,
} from '../core/calc.js'
import { currentMonthKey, displayJalali, MONTH_NAMES } from '../core/jalali.js'

let selectedMonth = currentMonthKey()

export function getSelectedMonth() {
  return selectedMonth
}

export function setSelectedMonth(month) {
  selectedMonth = month
}

function downloadBlob(file) {
  const url = URL.createObjectURL(file.blob)
  const a = el('a', { href: url, download: file.filename })
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

function shortMonthLabel(yearMonth) {
  const month = Number(String(yearMonth).split('-')[1])
  return MONTH_NAMES[month - 1] || yearMonth
}

function renderHero(stats) {
  const currency = stats.currencyLabel || 'تومان'
  const amount = formatMoney(stats.amount, currency)
  const [amountNumber, ...unitParts] = amount.split(' ')
  const card = el('section', { className: 'glass-card bento-hero p-lg flex flex-col' })
  card.append(
    el('div', { className: 'flex items-center justify-between gap-md' }, [
      el('p', { className: ui.helper, text: 'درآمد کل ماه' }),
      el('span', { className: ui.badgeSuccess, text: `${toFaDigits(stats.count || 0)} رکورد` }),
    ]),
    el('p', {
      className: 'text-center font-black tabular-nums leading-tight my-sm',
      html: `<span style="font-size:clamp(1.75rem,6vw,2.25rem)">${amountNumber}</span> <span class="text-sm font-semibold text-text-secondary">${unitParts.join(' ') || currency}</span>`,
    }),
  )

  const pills = el('div', { className: 'grid grid-cols-2 gap-sm' })
  pills.append(
    el('div', { className: 'stat-pill stat-pill--emerald' }, [
      el('div', {
        className: 'w-8 h-8 rounded-lg flex items-center justify-center text-success bg-badge-success-bg shrink-0',
        text: '⏱',
      }),
      el('div', { className: 'min-w-0' }, [
        el('p', { className: 'text-sm font-extrabold tabular-nums text-text-primary', text: `${formatHours(stats.normalHours)} ساعت` }),
        el('p', { className: ui.muted, text: 'اضافه‌کاری عادی' }),
      ]),
    ]),
    el('div', { className: 'stat-pill stat-pill--amber' }, [
      el('div', {
        className: 'w-8 h-8 rounded-lg flex items-center justify-center text-accent bg-badge-holiday-bg shrink-0',
        text: '★',
      }),
      el('div', { className: 'min-w-0' }, [
        el('p', { className: 'text-sm font-extrabold tabular-nums text-text-primary', text: `${formatHours(stats.holidayHours)} ساعت` }),
        el('p', { className: ui.muted, text: 'تعطیل‌کاری' }),
      ]),
    ]),
  )
  card.appendChild(pills)
  card.appendChild(
    el('p', {
      className: `${ui.muted} mt-sm`,
      text: 'مبالغ تخمینی هستند و به‌عنوان حقوق قطعی یا تأییدشده شرکت محسوب نمی‌شوند.',
    }),
  )
  return card
}

async function editGoal(current, ctx) {
  const field = el('input', {
    id: 'goal-input',
    type: 'number',
    className: `${ui.input} border border-border-medium rounded-xl`,
    value: current ? String(current) : '',
    min: '0',
    step: '1000',
    inputmode: 'numeric',
    placeholder: 'مثلاً ۲۹۰۰۰۰۰۰',
  })
  const body = el('div', { className: 'flex flex-col gap-sm' }, [
    el('p', { className: ui.helper, text: 'سقف درآمد تخمینی این ماه را وارد کنید. این عدد روی محاسبه حقوق اثر ندارد.' }),
    field,
  ])
  const ok = await openBottomSheet({
    title: 'هدف مالی ماه',
    body,
    confirmLabel: 'ذخیره هدف',
  })
  if (!ok) return
  try {
    await withLoading(() => api.updateSettings({ monthlyGoal: Number(field.value) || 0 }))
    showToast('هدف مالی ذخیره شد', 'success')
    ctx.refresh()
  } catch (err) {
    showToast(err.message || 'خطا در ذخیره هدف', 'error')
  }
}

function renderGoal(stats, settings, ctx) {
  const goal = Number(settings.monthlyGoal) || 0
  const amount = Number(stats.amount) || 0
  const currency = stats.currencyLabel || 'تومان'
  const card = el('section', { className: `${ui.card} ${ui.cardPad} flex flex-col gap-sm` })
  const head = el('div', { className: 'flex items-center justify-between gap-md' })
  const percent = goal > 0 ? Math.min(100, Math.round((amount / goal) * 100)) : 0
  head.append(
    el('p', {
      className: 'text-sm font-semibold text-text-primary tabular-nums',
      text: goal > 0 ? `پیشرفت هدف مالی: ${toFaDigits(percent)}٪` : 'هدف مالی ماه',
    }),
    createButton({
      label: goal > 0 ? 'ویرایش' : 'تنظیم هدف',
      variant: 'ghost',
      onClick: () => editGoal(goal, ctx),
    }),
  )
  card.appendChild(head)
  if (goal > 0) {
    const track = el('div', { className: 'goal-track', role: 'progressbar', 'aria-valuenow': String(percent), 'aria-valuemin': '0', 'aria-valuemax': '100' })
    const fill = el('div', { className: 'goal-fill' })
    fill.style.width = `${percent}%`
    track.appendChild(fill)
    const remain = Math.max(0, goal - amount)
    card.append(
      track,
      el('p', {
        className: `${ui.muted} tabular-nums`,
        text: `${formatMoney(remain, currency)} تا هدف ${formatMoney(goal, currency)}`,
      }),
    )
  } else {
    card.appendChild(el('p', { className: ui.helper, text: 'برای دیدن پیشرفت، یک سقف درآمد ماهانه تعیین کنید.' }))
  }
  return card
}

function renderTrend(dashboard) {
  const card = el('section', { className: `${ui.card} ${ui.cardPad} flex flex-col gap-md` })
  const head = el('div', { className: 'flex items-center justify-between gap-md' })
  head.appendChild(el('h2', { className: ui.sectionTitle, text: 'روند ۶ ماه اخیر' }))
  const percent = formatPercentDelta(dashboard.comparison.amountPercent)
  if (dashboard.comparison.available && percent) {
    const tone =
      dashboard.comparison.amountDirection === 'up'
        ? ui.badgeSuccess
        : dashboard.comparison.amountDirection === 'down'
          ? 'inline-flex items-center gap-1.5 bg-badge-holiday-bg text-danger px-2.5 py-1 rounded-full text-xs font-medium'
          : ui.badgeNormal
    head.appendChild(el('span', { className: `${tone} tabular-nums`, text: percent }))
  }
  card.appendChild(head)

  if (!dashboard.trendHasData) {
    card.appendChild(el('p', { className: ui.helper, text: 'هنوز داده‌ای برای نمایش روند نیست.' }))
    return card
  }

  const useHours = dashboard.trend.every((point) => !point.amount)
  const metric = useHours ? 'hours' : 'amount'
  const currency = dashboard.current.currencyLabel || 'تومان'
  const summary = dashboard.trend
    .map((point) => {
      const value = useHours ? `${formatHours(point.totalHours)} ساعت` : formatMoney(point.amount, currency)
      return `${point.label}: ${value}`
    })
    .join('، ')

  card.appendChild(
    createTrendChart({
      points: dashboard.trend.map((point) => ({
        ...point,
        shortLabel: shortMonthLabel(point.yearMonth),
      })),
      selectedKey: dashboard.current.yearMonth,
      metric,
      summaryText: useHours ? `روند ساعات شش ماه اخیر. ${summary}` : `روند مبلغ تخمینی شش ماه اخیر. ${summary}`,
      formatValue: (value) => (useHours ? `${formatHours(value)} ساعت` : formatMoney(value, currency)),
    }),
  )
  return card
}

export function renderMonthPage(root, ctx) {
  selectedMonth = selectedMonth || currentMonthKey()
  const settings = api.getSettings()
  const entries = api.listOvertimes({ yearMonth: selectedMonth }).map((e) => api.enrich(e))
  const dashboard = api.dashboardStats(selectedMonth)

  root.innerHTML = ''
  const page = el('section', { className: 'animate-fade-in flex flex-col gap-lg' })

  page.appendChild(renderHero(dashboard.current))
  page.appendChild(renderGoal(dashboard.current, settings, ctx))

  if (entries.length || dashboard.comparison.available || dashboard.trendHasData) {
    page.appendChild(renderTrend(dashboard))
  }

  if (entries.length) {
    const actions = el('div', { className: 'grid grid-cols-2 gap-sm' })
    actions.append(
      createButton({
        label: 'خروجی JSON',
        variant: 'secondary',
        onClick: () => exportMonth('json'),
        attrs: { className: `${ui.btnSecondary} w-full` },
      }),
      createButton({
        label: 'خروجی CSV',
        variant: 'secondary',
        onClick: () => exportMonth('csv'),
        attrs: { className: `${ui.btnSecondary} w-full` },
      }),
    )
    page.appendChild(actions)
  }

  if (!entries.length) {
    page.appendChild(
      createEmptyState({
        title: 'رکوردی در این ماه نیست',
        description: 'اولین اضافه‌کاری این ماه را ثبت کنید.',
        action: createButton({
          label: 'ثبت اولین رکورد',
          onClick: () => {
            location.hash = '#/register'
          },
          block: true,
        }),
      }),
    )
  } else {
    const list = el('div', { className: 'flex flex-col gap-sm', role: 'list' })
    entries.forEach((entry) => list.appendChild(renderCard(entry, settings, ctx)))
    page.appendChild(list)
  }

  root.appendChild(page)

  async function exportMonth(format) {
    if (!entries.length) {
      const ok = await openBottomSheet({
        title: 'خروجی خالی',
        body: 'رکوردی نیست؛ باز هم خروجی گرفته شود؟',
        confirmLabel: 'خروجی بگیر',
      })
      if (!ok) return
    }
    try {
      const file = await withLoading(() => api.exportMonth(selectedMonth, format), 'در حال ساخت خروجی…')
      downloadBlob(file)
      showToast('خروجی ماه آماده شد', 'success')
    } catch (err) {
      showToast(err.message || 'خطا در خروجی', 'error')
    }
  }
}

function renderCard(entry, settings, ctx) {
  const card = el('article', {
    className: `${ui.card} animate-fade-in`,
    role: 'listitem',
  })
  const body = el('button', {
    type: 'button',
    className: 'w-full text-right p-md flex items-center gap-md',
  })
  const icon = el('div', {
    className: `w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
      entry.isHoliday ? 'bg-badge-holiday-bg text-badge-holiday-fg' : 'bg-badge-success-bg text-success'
    }`,
    text: entry.isHoliday ? '★' : '⏱',
  })
  const info = el('div', { className: 'min-w-0 flex-1' }, [
    el('p', { className: 'text-sm font-semibold text-text-primary tabular-nums', text: displayJalali(entry.dateJalali) }),
    el('p', {
      className: ui.muted,
      text: `${entry.isHoliday ? 'تعطیل‌کاری' : 'اضافه‌کاری عادی'} · ${formatTimeFa(entry.startTime)} تا ${formatTimeFa(entry.endTime)}`,
    }),
  ])
  const amounts = el('div', { className: 'text-left shrink-0' }, [
    el('p', { className: 'text-sm font-bold tabular-nums text-text-primary', text: `${formatHours(entry.totalHours)} ساعت` }),
    el('p', {
      className: `text-xs font-semibold tabular-nums ${entry.isHoliday ? 'text-accent' : 'text-success'}`,
      text: `+${formatMoney(entry.amount, settings.currencyLabel)}`,
    }),
  ])
  body.append(icon, info, amounts)
  body.addEventListener('click', () => {
    location.hash = `#/register?id=${entry.id}`
  })

  const actions = el('div', { className: 'flex gap-sm px-md pb-md' })
  actions.append(
    createButton({
      label: 'ویرایش',
      variant: 'secondary',
      onClick: () => {
        location.hash = `#/register?id=${entry.id}`
      },
      attrs: { className: `${ui.btnSecondary} flex-1` },
    }),
    createButton({
      label: 'حذف',
      variant: 'danger',
      onClick: async () => {
        const ok = await openBottomSheet({
          title: 'حذف اضافه‌کاری',
          body: 'این رکورد برای همیشه حذف شود؟',
          confirmLabel: 'حذف',
          danger: true,
        })
        if (!ok) return
        try {
          await withLoading(() => api.deleteOvertime(entry.id), 'در حال حذف…')
          showToast('حذف شد', 'success')
          ctx.refresh()
        } catch (err) {
          showToast(err.message || 'خطا در حذف', 'error')
        }
      },
      attrs: { className: `${ui.btnDanger} flex-1` },
    }),
  )
  card.append(body, actions)
  return card
}
