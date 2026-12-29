import { el, ui } from '../ui/classes.js'
import { createButton, createEmptyState, createJalaliStepper, createKpiCard } from '../ui/components.js'
import { showToast, withLoading } from '../ui/feedback.js'
import { api } from '../api/api.js'
import { formatHours, formatMoney, formatTimeFa, toFaDigits } from '../core/calc.js'
import { currentMonthKey, monthLabel, todayJalaliString } from '../core/jalali.js'
import { getSelectedMonth } from './month.js'

const TYPES = [
  { id: 'day', label: 'روزانه' },
  { id: 'week', label: 'هفتگی' },
  { id: 'month', label: 'ماهانه' },
  { id: 'year', label: 'سالانه' },
  { id: 'custom', label: 'بازه دلخواه' },
]

let reportType = 'month'
let reportDate = todayJalaliString()
let customFrom = todayJalaliString()
let customTo = todayJalaliString()

function downloadBlob(file) {
  const url = URL.createObjectURL(file.blob)
  const a = el('a', { href: url, download: file.filename })
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

function currentQuery() {
  if (reportType === 'month') {
    return { type: 'month', yearMonth: getSelectedMonth() || currentMonthKey(), date: reportDate }
  }
  if (reportType === 'year') {
    return { type: 'year', year: Number((getSelectedMonth() || currentMonthKey()).slice(0, 4)), date: reportDate }
  }
  if (reportType === 'custom') {
    return { type: 'custom', from: customFrom, to: customTo }
  }
  return { type: reportType, date: reportDate }
}

export function renderReportPage(root, ctx) {
  root.innerHTML = ''
  const page = el('section', { className: 'animate-fade-in flex flex-col gap-lg report-page' })
  page.appendChild(
    el('div', { className: 'no-print' }, [
      el('h2', { className: ui.pageTitle, text: 'گزارش کارکرد' }),
      el('p', {
        className: ui.helper,
        text: 'مبالغ از مبلغ ذخیره‌شده هر رکورد خوانده می‌شوند و تخمینی هستند.',
      }),
    ]),
  )

  const typeRow = el('div', { className: 'no-print h-scroll' })
  TYPES.forEach((type) => {
    const btn = el('button', {
      type: 'button',
      className: `range-pill ${reportType === type.id ? 'is-active' : ''}`,
      text: type.label,
    })
    btn.addEventListener('click', () => {
      reportType = type.id
      ctx.refresh()
    })
    typeRow.appendChild(btn)
  })
  page.appendChild(typeRow)

  const filters = el('div', { className: `${ui.card} ${ui.cardPad} flex flex-col gap-md no-print` })
  if (reportType === 'custom') {
    const fromStepper = createJalaliStepper({
      id: 'rp-from',
      value: customFrom,
      onChange: (value) => {
        customFrom = value
        ctx.refresh()
      },
    })
    const toStepper = createJalaliStepper({
      id: 'rp-to',
      value: customTo,
      onChange: (value) => {
        customTo = value
        ctx.refresh()
      },
    })
    filters.append(
      el('p', { className: ui.label, text: 'از تاریخ' }),
      fromStepper.wrap,
      el('p', { className: ui.label, text: 'تا تاریخ' }),
      toStepper.wrap,
    )
  } else if (reportType === 'month') {
    filters.appendChild(
      el('p', { className: `${ui.helper} tabular-nums`, text: `ماه انتخاب‌شده در داشبورد: ${monthLabel(getSelectedMonth())}` }),
    )
  } else if (reportType === 'year') {
    filters.appendChild(
      el('p', {
        className: `${ui.helper} tabular-nums`,
        text: `سال گزارش از ماه انتخاب‌شده داشبورد گرفته می‌شود: ${toFaDigits(String(getSelectedMonth()).slice(0, 4))}`,
      }),
    )
  } else {
    const stepper = createJalaliStepper({
      id: 'rp-date',
      value: reportDate,
      onChange: (value) => {
        reportDate = value
        ctx.refresh()
      },
    })
    filters.appendChild(stepper.wrap)
  }
  page.appendChild(filters)

  let report
  try {
    report = api.buildReport(currentQuery())
  } catch (err) {
    page.appendChild(
      createEmptyState({
        title: 'بازه نامعتبر است',
        description: err.message || 'تاریخ گزارش را اصلاح کنید.',
      }),
    )
    root.appendChild(page)
    return
  }

  const printHead = el('div', { className: 'print-only hidden' }, [
    el('h1', { className: ui.pageTitle, text: 'گزارش اضافه‌کاری' }),
    el('p', { className: ui.helper, text: `بازه: ${report.range.label}` }),
    el('p', { className: ui.muted, text: `زمان تولید: ${new Date(report.generatedAt).toLocaleString('fa-IR')}` }),
    el('p', {
      className: ui.helper,
      text: 'مبالغ تخمینی هستند و به‌عنوان حقوق قطعی شرکت محسوب نمی‌شوند.',
    }),
  ])
  page.appendChild(printHead)

  page.appendChild(el('p', { className: `${ui.helper} tabular-nums`, text: `بازه گزارش: ${report.range.label}` }))

  const currency = report.stats.currencyLabel || 'تومان'
  page.appendChild(
    el('div', { className: ui.kpiGrid }, [
      createKpiCard({ label: 'جمع ساعات', value: formatHours(report.stats.totalHours), hint: 'ساعت' }),
      createKpiCard({ label: 'مبلغ تخمینی', value: formatMoney(report.stats.amount, currency) }),
      createKpiCard({ label: 'ساعات عادی', value: formatHours(report.stats.normalHours), hint: 'ساعت' }),
      createKpiCard({ label: 'ساعات تعطیل', value: formatHours(report.stats.holidayHours), hint: 'ساعت' }),
    ]),
  )

  const actions = el('div', { className: 'grid grid-cols-3 gap-sm no-print' })
  actions.append(
    createButton({
      label: 'CSV',
      variant: 'secondary',
      onClick: () => exportReport('csv'),
      attrs: { className: `${ui.btnSecondary} w-full px-sm` },
    }),
    createButton({
      label: 'JSON',
      variant: 'secondary',
      onClick: () => exportReport('json'),
      attrs: { className: `${ui.btnSecondary} w-full px-sm` },
    }),
    createButton({
      label: 'PDF',
      onClick: () => window.print(),
      attrs: { className: `${ui.btnPrimary} w-full px-sm` },
    }),
  )
  page.appendChild(actions)

  if (!report.rows.length) {
    page.appendChild(
      createEmptyState({
        title: 'رکوردی در این بازه نیست',
        description: 'برای این بازه اضافه‌کاری ثبت نشده است.',
        action: createButton({
          label: 'ثبت رکورد',
          onClick: () => {
            location.hash = '#/register'
          },
          block: true,
        }),
      }),
    )
  } else {
    const tableWrap = el('div', { className: `${ui.card} overflow-x-auto` })
    const table = el('table', { className: 'w-full text-sm text-right report-table tabular-nums' })
    const thead = el('thead', {}, [
      el('tr', { className: 'border-b border-border-light' }, [
        'تاریخ',
        'شروع',
        'پایان',
        'مدت',
        'نوع',
        'نرخ',
        'ضریب',
        'مبلغ',
        'یادداشت',
      ].map((label) => el('th', { className: 'px-md py-sm font-medium text-text-secondary', text: label }))),
    ])
    const tbody = el('tbody')
    report.rows.forEach((row) => {
      tbody.appendChild(
        el('tr', { className: 'border-b border-border-light' }, [
          el('td', { className: 'px-md py-sm', text: row.dateLabel }),
          el('td', { className: 'px-md py-sm', text: formatTimeFa(row.startTime) }),
          el('td', { className: 'px-md py-sm', text: formatTimeFa(row.endTime) }),
          el('td', { className: 'px-md py-sm', text: formatHours(row.totalHours) }),
          el('td', { className: 'px-md py-sm', text: row.dayType }),
          el('td', { className: 'px-md py-sm', text: formatMoney(row.rateApplied, currency) }),
          el('td', { className: 'px-md py-sm', text: toFaDigits(row.multiplierApplied) }),
          el('td', { className: 'px-md py-sm', text: formatMoney(row.amount, currency) }),
          el('td', { className: 'px-md py-sm', text: row.note || '—' }),
        ]),
      )
    })
    table.append(thead, tbody)
    tableWrap.appendChild(table)
    page.appendChild(tableWrap)
  }

  root.appendChild(page)

  async function exportReport(format) {
    try {
      const file = await withLoading(() => api.exportReport(currentQuery(), format), 'در حال ساخت خروجی…')
      downloadBlob(file)
      showToast('خروجی گزارش آماده شد', 'success')
    } catch (err) {
      showToast(err.message || 'خطا در خروجی', 'error')
    }
  }
}
