import { el, ui } from '../ui/classes.js'
import {
  createButton,
  createJalaliStepper,
  createSwitch,
  createTextarea,
  createTime24,
} from '../ui/components.js'
import { openBottomSheet, showToast, withLoading } from '../ui/feedback.js'
import { api } from '../api/api.js'
import {
  calcAmount,
  durationHours,
  formatHours,
  formatMoney,
  formatTimeFa,
  parseTimeToMinutes,
} from '../core/calc.js'
import { displayJalali, jalaliMonthKey, parseJalali } from '../core/jalali.js'
import { setSelectedMonth } from './month.js'

function getQuery() {
  const raw = location.hash.split('?')[1] || ''
  return new URLSearchParams(raw)
}

function getQueryId() {
  return getQuery().get('id')
}

function closeSheet() {
  location.hash = '#/month'
}

export function renderRegisterPage(root, ctx) {
  const editId = getQueryId()
  const existing = editId ? api.getOvertime(editId) : null
  const settings = api.getSettings()

  const overlay = el('div', {
    className: 'register-sheet-page',
    role: 'dialog',
    'aria-modal': 'true',
    'aria-label': existing ? 'ویرایش اضافه‌کاری' : 'ثبت اضافه‌کاری',
  })
  const sheet = el('div', { className: 'register-sheet animate-sheet-up' })
  overlay.appendChild(sheet)

  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) closeSheet()
  })

  if (editId && !existing) {
    sheet.append(
      el('h2', { className: ui.sectionTitle, text: 'رکورد پیدا نشد' }),
      el('p', { className: ui.helper, text: 'شناسه ویرایش نامعتبر است.' }),
      createButton({
        label: 'ثبت جدید',
        onClick: () => {
          location.hash = '#/register'
          ctx.refresh()
        },
        block: true,
      }),
    )
    root.appendChild(overlay)
    return
  }

  const queryDate = getQuery().get('date')
  const state = {
    dateJalali: existing?.dateJalali || (parseJalali(queryDate) ? queryDate : undefined),
    startTime: existing?.startTime || '18:00',
    endTime: existing?.endTime || '21:00',
    isHoliday: Boolean(existing?.isHoliday),
    note: existing?.note || '',
  }

  const handle = el('div', { className: 'w-10 h-1 rounded-full bg-border-medium mx-auto mb-md' })
  const head = el('div', { className: 'flex items-center justify-between gap-md mb-md' }, [
    el('h2', {
      className: ui.sectionTitle,
      text: existing ? 'ویرایش اضافه‌کاری' : 'ثبت اضافه‌کاری',
    }),
    createButton({
      label: 'بستن',
      variant: 'ghost',
      onClick: closeSheet,
    }),
  ])
  sheet.append(handle, head)

  const form = el('form', {
    className: 'flex flex-col gap-md',
    novalidate: true,
  })

  const holidayHint = el('p', { className: ui.muted, text: '' })
  const dateStepper = createJalaliStepper({
    id: 'ot-date',
    value: state.dateJalali || existing?.dateJalali,
    onChange: (v) => {
      state.dateJalali = v
      applyHolidaySuggestion()
      updatePreview()
    },
  })
  state.dateJalali = dateStepper.getValue()

  const startField = createTime24({
    id: 'ot-start',
    label: 'ساعت شروع',
    value: state.startTime,
    stepMinutes: settings.timeStepMinutes || 15,
  })
  const endField = createTime24({
    id: 'ot-end',
    label: 'ساعت پایان',
    value: state.endTime,
    stepMinutes: settings.timeStepMinutes || 15,
  })

  const holiday = createSwitch({
    id: 'ot-holiday',
    label: 'روز تعطیل است',
    checked: state.isHoliday,
    onChange: (v) => {
      state.isHoliday = v
      updatePreview()
    },
  })

  const noteField = createTextarea({
    id: 'ot-note',
    label: 'یادداشت (اختیاری)',
    value: state.note,
    placeholder: 'توضیح کوتاه…',
  })

  const preview = el('div', {
    className: 'rounded-2xl bg-bg-tertiary border border-border-light p-md flex items-center justify-between gap-md',
    'aria-live': 'polite',
  })

  const templates = api.listShiftTemplates()
  const templateWrap = el('div', { className: 'flex flex-col gap-sm' })
  templateWrap.appendChild(el('p', { className: ui.label, text: 'قالب شیفت' }))
  if (!templates.length) {
    templateWrap.appendChild(
      el('p', { className: ui.muted, text: 'قالبی ذخیره نشده. از پروفایل می‌توانید الگوی ساعت بسازید.' }),
    )
  } else {
    const chips = el('div', { className: 'h-scroll' })
    templates.forEach((item) => {
      const chip = el('button', {
        type: 'button',
        className: 'range-pill tabular-nums',
        text: `${item.name} (${formatTimeFa(item.startTime)}–${formatTimeFa(item.endTime)})`,
      })
      chip.addEventListener('click', () => {
        startField.setValue(item.startTime)
        endField.setValue(item.endTime)
        updatePreview()
      })
      chips.appendChild(chip)
    })
    templateWrap.appendChild(chips)
  }

  form.append(dateStepper.wrap, holidayHint, templateWrap, startField.wrap, endField.wrap, holiday.row, noteField.wrap, preview)

  const actions = el('div', { className: 'flex flex-col gap-md' })
  actions.appendChild(
    createButton({
      label: existing ? 'به‌روزرسانی' : 'ذخیره',
      type: 'submit',
      block: true,
    }),
  )
  form.appendChild(actions)

  const syncState = () => {
    state.dateJalali = dateStepper.getValue()
    state.startTime = startField.input.value
    state.endTime = endField.input.value
    state.note = noteField.input.value
  }

  const applyHolidaySuggestion = () => {
    const info = api.holidayInfo(state.dateJalali)
    if (!settings.suggestHolidays) {
      holidayHint.textContent = ''
      return
    }
    if (!info?.covered) {
      holidayHint.textContent = 'برای این سال فهرست تعطیلات رسمی موجود نیست؛ وضعیت تعطیل را دستی انتخاب کنید.'
      return
    }
    if (!existing && info.covered) {
      state.isHoliday = Boolean(info.isOfficialHoliday)
      holiday.setChecked(state.isHoliday)
    }
    holidayHint.textContent = info.isOfficialHoliday
      ? `پیشنهاد تقویم: ${info.title}. تصمیم نهایی با شماست.`
      : ''
  }

  const updatePreview = () => {
    syncState()
    const hours = durationHours(state.startTime, state.endTime)
    const calc = calcAmount(
      {
        startTime: state.startTime,
        endTime: state.endTime,
        isHoliday: state.isHoliday,
      },
      settings,
    )
    preview.innerHTML = ''
    preview.append(
      el('div', {}, [
        el('p', { className: 'text-sm text-text-secondary tabular-nums', text: `${formatHours(hours)} ساعت` }),
        el('p', {
          className: ui.muted,
          text: state.isHoliday ? `ضریب تعطیل ×${settings.holidayMultiplier}` : 'بدون ضریب تعطیل',
        }),
      ]),
      el('p', {
        className: 'text-md font-bold text-success tabular-nums',
        text: formatMoney(calc.amount, settings.currencyLabel),
      }),
    )
  }

  ;[startField.input, endField.input, noteField.input].forEach((input) => {
    input.addEventListener('input', updatePreview)
    input.addEventListener('change', updatePreview)
  })

  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    syncState()

    if (!parseJalali(state.dateJalali)) {
      showToast('تاریخ شمسی معتبر نیست', 'error')
      return
    }
    if (parseTimeToMinutes(state.startTime) == null) {
      showToast('ساعت شروع معتبر نیست', 'error')
      return
    }
    if (parseTimeToMinutes(state.endTime) == null) {
      showToast('ساعت پایان معتبر نیست', 'error')
      return
    }

    if (state.startTime === state.endTime) {
      const ok24 = await openBottomSheet({
        title: 'مدت ۲۴ ساعته؟',
        body: 'شروع و پایان یکسان است؛ سیستم این را ۲۴ ساعت حساب می‌کند. ادامه می‌دهید؟',
        confirmLabel: 'بله، ادامه',
        cancelLabel: 'اصلاح می‌کنم',
      })
      if (!ok24) return
    }

    const overlaps = api.findOverlaps({
      dateJalali: state.dateJalali,
      startTime: state.startTime,
      endTime: state.endTime,
      excludeId: existing?.id,
    })
    if (overlaps.length) {
      const dates = [...new Set(overlaps.map((item) => displayJalali(item.dateJalali)))].join('، ')
      const ok = await openBottomSheet({
        title: 'همپوشانی زمانی',
        body: `این بازه با ${overlaps.length} رکورد موجود هم‌پوشانی دارد (${dates}). شیفت شبانه با روز مجاور هم بررسی شده. باز هم ذخیره شود؟`,
        confirmLabel: 'ذخیره',
        cancelLabel: 'انصراف',
        danger: true,
      })
      if (!ok) return
    }

    try {
      let saved
      await withLoading(async () => {
        if (existing) saved = await api.updateOvertime(existing.id, state)
        else saved = await api.createOvertime(state)
      })
      setSelectedMonth(jalaliMonthKey(saved.dateJalali))
      showToast(existing ? 'به‌روزرسانی شد' : 'ثبت شد', 'success')
      location.hash = '#/month'
      ctx.refresh()
    } catch (error) {
      showToast(error.message || 'خطا در ذخیره', 'error')
    }
  })

  sheet.appendChild(form)

  if (!settings.hourlyRate) {
    sheet.appendChild(
      el('div', { className: `${ui.card} ${ui.cardPad} flex flex-col gap-md mt-md` }, [
        el('p', {
          className: ui.helper,
          text: 'نرخ ساعتی هنوز صفر است. از پروفایل مبلغ هر ساعت را تنظیم کنید.',
        }),
        createButton({
          label: 'رفتن به تنظیمات',
          variant: 'secondary',
          onClick: () => {
            location.hash = '#/profile'
          },
          block: true,
        }),
      ]),
    )
  }

  root.appendChild(overlay)
  applyHolidaySuggestion()
  updatePreview()
}
