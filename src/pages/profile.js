import { el, ui } from '../ui/classes.js'
import { createButton, createField, createSwitch, createTime24 } from '../ui/components.js'
import { openBottomSheet, showToast, withLoading } from '../ui/feedback.js'
import { api } from '../api/api.js'
import { applyTheme, resolveTheme } from '../core/theme.js'
import { formatTimeFa } from '../core/calc.js'

function downloadBlob(file) {
  const url = URL.createObjectURL(file.blob)
  const a = el('a', { href: url, download: file.filename })
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

function sectionCard(title) {
  const card = el('div', { className: `${ui.card} ${ui.cardPad} flex flex-col gap-md` })
  card.appendChild(el('h3', { className: ui.sectionTitle, text: title }))
  return card
}

export function renderProfilePage(root, ctx) {
  const settings = api.getSettings()
  root.innerHTML = ''
  const page = el('section', { className: 'animate-fade-in flex flex-col gap-lg' })

  page.appendChild(
    el('div', {}, [
      el('h2', { className: ui.pageTitle, text: 'پروفایل و تنظیمات' }),
      el('p', {
        className: ui.helper,
        text: settings.displayName ? `سلام ${settings.displayName}` : 'تنظیمات محاسبه و ظاهر اپ',
      }),
    ]),
  )

  page.appendChild(
    el('div', {
      className: `${ui.card} px-lg py-md text-sm text-text-secondary leading-normal`,
      role: 'note',
      text: 'اطلاعات شما فعلاً روی همین دستگاه و در حافظه مرورگر ذخیره می‌شود. برای انتقال به دستگاه دیگر، نسخه پشتیبان تهیه کنید.',
    }),
  )

  const finance = sectionCard('مالی و هدف')
  const form = el('form', { className: 'flex flex-col gap-md' })
  const nameField = createField({
    id: 'pf-name',
    label: 'نام نمایشی',
    value: settings.displayName || '',
    placeholder: 'مثلاً علی',
  })
  const rateField = createField({
    id: 'pf-rate',
    label: `مبلغ هر ساعت (${settings.currencyLabel})`,
    type: 'number',
    value: String(settings.hourlyRate ?? 0),
    attrs: { min: '0', step: '1000', inputmode: 'numeric' },
  })
  const multiField = createField({
    id: 'pf-multi',
    label: 'ضریب روز تعطیل',
    type: 'number',
    value: String(settings.holidayMultiplier ?? 1.5),
    attrs: { min: '1', step: '0.1', inputmode: 'decimal' },
  })
  const goalField = createField({
    id: 'pf-goal',
    label: `هدف مالی ماه (${settings.currencyLabel})`,
    type: 'number',
    value: String(settings.monthlyGoal ?? 0),
    attrs: { min: '0', step: '1000', inputmode: 'numeric' },
  })
  const holidaySuggest = createSwitch({
    id: 'pf-holiday-suggest',
    label: 'پیشنهاد تعطیل رسمی هنگام ثبت',
    checked: settings.suggestHolidays !== false,
  })

  form.append(
    nameField.wrap,
    rateField.wrap,
    el('p', {
      className: ui.muted,
      text: 'نرخ جدید فقط روی ثبت‌های بعدی اثر دارد؛ مبلغ رکوردهای قبلی ثابت می‌ماند.',
    }),
    multiField.wrap,
    goalField.wrap,
    holidaySuggest.row,
    createButton({ label: 'ذخیره تنظیمات مالی', type: 'submit', block: true }),
  )

  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    const patch = {
      displayName: nameField.input.value.trim(),
      hourlyRate: Number(rateField.input.value) || 0,
      holidayMultiplier: Number(multiField.input.value) || 1,
      monthlyGoal: Number(goalField.input.value) || 0,
      suggestHolidays: holidaySuggest.checked,
    }
    if (patch.hourlyRate < 0) {
      rateField.setError('نرخ ساعتی نامعتبر است')
      rateField.input.focus()
      return
    }
    rateField.setError('')
    if (patch.holidayMultiplier < 1) {
      multiField.setError('ضریب تعطیل باید حداقل ۱ باشد')
      multiField.input.focus()
      return
    }
    multiField.setError('')
    if (patch.monthlyGoal < 0) {
      goalField.setError('هدف مالی نامعتبر است')
      goalField.input.focus()
      return
    }
    goalField.setError('')
    try {
      await withLoading(() => api.updateSettings(patch))
      showToast('تنظیمات ذخیره شد', 'success')
      ctx.refresh()
    } catch (err) {
      showToast(err.message || 'خطا', 'error')
    }
  })
  finance.appendChild(form)
  page.appendChild(finance)

  const appearance = sectionCard('نمایش و تم')
  const darkOn = resolveTheme(settings.theme) === 'dark'
  const themeSwitch = createSwitch({
    id: 'pf-theme-switch',
    label: 'حالت تیره',
    checked: darkOn,
    onChange: async (on) => {
      const theme = on ? 'dark' : 'light'
      applyTheme(theme)
      try {
        await api.updateSettings({ theme })
      } catch (err) {
        showToast(err.message || 'خطا در تغییر تم', 'error')
      }
    },
  })
  appearance.append(
    el('p', { className: ui.helper, text: 'تم تیره پیش‌فرض است. با این سوییچ بین تیره و روشن جابه‌جا شوید.' }),
    themeSwitch.row,
  )
  page.appendChild(appearance)

  page.appendChild(renderShiftTemplates(ctx))

  const backup = sectionCard('پشتیبان‌گیری')
  backup.append(
    el('p', {
      className: ui.helper,
      text: 'خروجی شامل تنظیمات، اضافه‌کاری، یادداشت و فراداده است. اگر فایل نامعتبر باشد، داده فعلی عوض نمی‌شود.',
    }),
    createButton({
      label: 'خروجی پشتیبان',
      variant: 'secondary',
      block: true,
      onClick: async () => {
        try {
          const file = await withLoading(() => api.exportBackup(), 'در حال ساخت پشتیبان…')
          downloadBlob(file)
          showToast('پشتیبان آماده شد', 'success')
        } catch (err) {
          showToast(err.message || 'خطا', 'error')
        }
      },
    }),
    createButton({
      label: 'بازیابی از فایل',
      variant: 'secondary',
      block: true,
      onClick: () => fileInput.click(),
    }),
  )

  const fileInput = el('input', {
    type: 'file',
    accept: 'application/json,.json',
    className: 'hidden',
  })
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0]
    fileInput.value = ''
    if (!file) return
    const ok = await openBottomSheet({
      title: 'بازیابی پشتیبان',
      body: 'داده‌های فعلی با فایل انتخابی جایگزین می‌شوند. ادامه می‌دهید؟',
      confirmLabel: 'بازیابی',
      danger: true,
    })
    if (!ok) return
    try {
      const text = await file.text()
      const data = JSON.parse(text)
      await withLoading(() => api.restoreBackup(data), 'در حال بازیابی…')
      showToast('بازیابی انجام شد', 'success')
      ctx.refresh()
    } catch (err) {
      showToast(err.message || 'فایل نامعتبر است', 'error')
    }
  })
  backup.appendChild(fileInput)
  page.appendChild(backup)

  const dangerZone = sectionCard('داده و نسخه')
  dangerZone.append(
    el('p', { className: ui.helper, text: 'نسخه اپ: ۲.۲.۱' }),
    createButton({
      label: 'اول پشتیبان بگیر',
      variant: 'secondary',
      block: true,
      onClick: async () => {
        try {
          const file = await withLoading(() => api.exportBackup(), 'در حال ساخت پشتیبان…')
          downloadBlob(file)
          showToast('پشتیبان آماده شد', 'success')
        } catch (err) {
          showToast(err.message || 'خطا', 'error')
        }
      },
    }),
    createButton({
      label: 'پاک‌سازی همه داده‌ها',
      variant: 'danger',
      block: true,
      onClick: async () => {
        const ok = await openBottomSheet({
          title: 'پاک‌سازی کامل',
          body: 'همه اضافه‌کاری‌ها، یادداشت‌ها و تنظیمات پاک می‌شوند. مطمئن هستید؟ پیشنهاد: اول پشتیبان بگیرید.',
          confirmLabel: 'پاک شود',
          danger: true,
        })
        if (!ok) return
        try {
          await withLoading(() => api.resetAll(), 'در حال پاک‌سازی…')
          showToast('داده‌ها ریست شد', 'success')
          location.hash = '#/onboarding'
          ctx.refresh()
        } catch (err) {
          showToast(err.message || 'خطا', 'error')
        }
      },
    }),
  )

  page.appendChild(dangerZone)
  root.appendChild(page)
}

let editingTemplateId = null

function renderShiftTemplates(ctx) {
  const editing = editingTemplateId ? api.listShiftTemplates().find((item) => item.id === editingTemplateId) : null
  const card = sectionCard('قالب‌های شیفت')
  card.appendChild(
    el('p', {
      className: ui.helper,
      text: 'الگوی ساعت شروع و پایان را ذخیره کنید. انتخاب قالب فقط ساعت فرم ثبت را پر می‌کند و به‌تنهایی رکورد نمی‌سازد.',
    }),
  )

  const nameField = createField({
    id: 'sh-name',
    label: 'نام قالب',
    value: editing?.name || '',
    placeholder: 'مثلاً شیفت عصر',
  })
  const startField = createTime24({
    id: 'sh-start',
    label: 'ساعت شروع',
    value: editing?.startTime || '15:00',
  })
  const endField = createTime24({
    id: 'sh-end',
    label: 'ساعت پایان',
    value: editing?.endTime || '23:00',
  })
  card.append(
    nameField.wrap,
    startField.wrap,
    endField.wrap,
    createButton({
      label: editing ? 'به‌روزرسانی قالب' : 'ذخیره قالب',
      block: true,
      onClick: async () => {
        try {
          const payload = {
            name: nameField.input.value,
            startTime: startField.input.value,
            endTime: endField.input.value,
          }
          await withLoading(() =>
            editing ? api.updateShiftTemplate(editing.id, payload) : api.createShiftTemplate(payload),
          )
          editingTemplateId = null
          showToast(editing ? 'قالب به‌روز شد' : 'قالب ذخیره شد', 'success')
          ctx.refresh()
        } catch (err) {
          showToast(err.message || 'خطا', 'error')
        }
      },
    }),
  )
  if (editing) {
    card.appendChild(
      createButton({
        label: 'انصراف از ویرایش',
        variant: 'secondary',
        block: true,
        onClick: () => {
          editingTemplateId = null
          ctx.refresh()
        },
      }),
    )
  }

  const templates = api.listShiftTemplates()
  if (!templates.length) {
    card.appendChild(el('p', { className: ui.muted, text: 'هنوز قالبی ندارید. نمونه‌ها اجباری نیستند.' }))
  } else {
    templates.forEach((item) => {
      const row = el('div', { className: 'flex items-center justify-between gap-md border-t border-border-light pt-md' })
      row.append(
        el('div', { className: 'min-w-0' }, [
          el('p', { className: 'text-sm font-medium text-text-primary', text: item.name }),
          el('p', { className: `${ui.muted} tabular-nums`, text: `${formatTimeFa(item.startTime)} تا ${formatTimeFa(item.endTime)}` }),
        ]),
        createButton({
          label: 'ویرایش',
          variant: 'ghost',
          onClick: () => {
            editingTemplateId = item.id
            ctx.refresh()
          },
        }),
        createButton({
          label: 'حذف',
          variant: 'ghost',
          onClick: async () => {
            const ok = await openBottomSheet({
              title: 'حذف قالب شیفت',
              body: 'این قالب حذف شود؟',
              confirmLabel: 'حذف',
              danger: true,
            })
            if (!ok) return
            try {
              await withLoading(() => api.deleteShiftTemplate(item.id))
              ctx.refresh()
            } catch (err) {
              showToast(err.message || 'خطا', 'error')
            }
          },
          attrs: { className: `${ui.btnGhost} text-danger` },
        }),
      )
      card.appendChild(row)
    })
  }
  return card
}
