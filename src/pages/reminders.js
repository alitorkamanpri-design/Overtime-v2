import { el, ui } from '../ui/classes.js'
import { createButton, createCheckbox, createEmptyState, createField } from '../ui/components.js'
import { openBottomSheet, showToast, withLoading } from '../ui/feedback.js'
import { api } from '../api/api.js'

let noteQuery = ''
let noteFilter = 'active'
let noteSort = 'newest'
let editingId = null
let searchCaret = 0
let searchActive = false

function iconBtn(label, svg, onClick, danger = false) {
  const btn = el('button', {
    type: 'button',
    className: `${ui.btnIcon} ${danger ? 'text-danger' : ''}`,
    'aria-label': label,
    title: label,
  })
  btn.innerHTML = svg
  btn.addEventListener('click', onClick)
  return btn
}

const ICONS = {
  edit: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 20h4l10-10-4-4L4 16v4Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>`,
  archive: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 7h16v3H4V7Zm2 3h12v9H6v-9Z" stroke="currentColor" stroke-width="1.8"/><path d="M10 13h4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  trash: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 7h14M10 7V5h4v2M8 7v12h8V7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
}

export function renderRemindersPage(root, ctx) {
  const items = api.listReminders({ query: noteQuery, filter: noteFilter, sort: noteSort })
  root.innerHTML = ''
  const page = el('section', { className: 'animate-fade-in flex flex-col gap-lg' })
  page.appendChild(
    el('div', {}, [
      el('h2', { className: ui.pageTitle, text: 'یادداشت‌ها' }),
      el('p', {
        className: ui.helper,
        text: 'چک‌لیست محلی روی همین دستگاه. اعلان سیستمی یا یادآوری زمانی ندارد.',
      }),
    ]),
  )

  const formCard = el('form', {
    className: `${ui.card} ${ui.cardPad} flex flex-col gap-lg`,
  })
  const textField = createField({
    id: 'rm-text',
    label: 'متن یادداشت',
    placeholder: 'مثلاً: تحویل گزارش ماهانه',
  })
  let withCheckbox = true
  const check = createCheckbox({
    id: 'rm-has-check',
    label: 'نمایش چک‌باکس کنار متن',
    checked: true,
    onChange: (v) => {
      withCheckbox = v
    },
  })
  formCard.append(textField.wrap, check.wrap, createButton({ label: 'افزودن یادداشت', type: 'submit', block: true }))

  formCard.addEventListener('submit', async (e) => {
    e.preventDefault()
    textField.setError('')
    const text = textField.input.value.trim()
    if (!text) {
      textField.setError('متن یادداشت را بنویسید')
      textField.input.focus()
      return
    }
    try {
      await withLoading(() => api.createReminder({ text, hasCheckbox: withCheckbox }))
      textField.input.value = ''
      showToast('یادداشت اضافه شد', 'success')
      ctx.refresh()
    } catch (err) {
      showToast(err.message || 'خطا', 'error')
    }
  })
  page.appendChild(formCard)

  const tools = el('div', { className: `${ui.card} ${ui.cardPad} flex flex-col gap-md` })
  const search = createField({
    id: 'rm-search',
    label: 'جست‌وجو',
    value: noteQuery,
    placeholder: 'بخشی از متن یادداشت',
  })
  search.input.addEventListener('focus', () => {
    searchActive = true
  })
  search.input.addEventListener('input', () => {
    noteQuery = search.input.value
    searchCaret = search.input.selectionStart || 0
    searchActive = true
    ctx.refresh()
  })
  tools.appendChild(search.wrap)
  tools.appendChild(selectField('rm-filter', 'فیلتر', noteFilter, [
    ['active', 'فعال'],
    ['open', 'انجام‌نشده'],
    ['done', 'انجام‌شده'],
    ['plain', 'بدون چک‌باکس'],
    ['archived', 'آرشیو'],
  ], (value) => {
    noteFilter = value
    ctx.refresh()
  }))
  tools.appendChild(selectField('rm-sort', 'مرتب‌سازی', noteSort, [
    ['newest', 'جدیدترین'],
    ['oldest', 'قدیمی‌ترین'],
    ['status', 'وضعیت'],
  ], (value) => {
    noteSort = value
    ctx.refresh()
  }))
  tools.appendChild(
    createButton({
      label: 'آرشیو موارد انجام‌شده',
      variant: 'secondary',
      block: true,
      onClick: async () => {
        try {
          const count = await withLoading(() => api.archiveDoneReminders())
          showToast(count ? `${count} مورد آرشیو شد` : 'مورد انجام‌شده‌ای برای آرشیو نبود', 'success')
          ctx.refresh()
        } catch (err) {
          showToast(err.message || 'خطا', 'error')
        }
      },
    }),
  )
  page.appendChild(tools)

  if (!items.length) {
    page.appendChild(
      createEmptyState({
        title: noteFilter === 'archived' ? 'آرشیو خالی است' : 'یادداشتی ندارید',
        description: noteQuery ? 'نتیجه‌ای برای این جست‌وجو پیدا نشد.' : 'اولین یادداشت خود را بالا اضافه کنید.',
      }),
    )
  } else {
    const list = el('div', { className: 'flex flex-col gap-md', role: 'list' })
    items.forEach((item) => list.appendChild(renderNote(item, ctx)))
    page.appendChild(list)
  }

  root.appendChild(page)
  const restored = root.querySelector('#rm-search')
  if (restored && searchActive) {
    restored.focus()
    restored.setSelectionRange(searchCaret, searchCaret)
  }
}

function selectField(id, label, value, options, onChange) {
  const wrap = el('div', { className: 'w-full' })
  wrap.appendChild(el('label', { className: ui.label, for: id, text: label }))
  const box = el('div', { className: ui.inputWrap })
  const select = el('select', { id, className: ui.input })
  options.forEach(([optValue, optLabel]) => {
    const option = el('option', { value: optValue, text: optLabel })
    if (optValue === value) option.selected = true
    select.appendChild(option)
  })
  select.addEventListener('change', () => onChange(select.value))
  box.appendChild(select)
  wrap.appendChild(box)
  return wrap
}

function renderNote(item, ctx) {
  const card = el('article', {
    className: `${ui.card} ${ui.cardPad} flex items-start gap-md transition-all duration-200 ${
      item.done ? 'opacity-50' : 'opacity-100'
    }`,
    role: 'listitem',
  })

  if (item.hasCheckbox) {
    const box = el('input', {
      type: 'checkbox',
      className: 'w-5 h-5 mt-1 accent-primary shrink-0',
      checked: item.done,
      'aria-checked': item.done ? 'true' : 'false',
      'aria-label': 'انجام شد',
    })
    box.addEventListener('change', async () => {
      try {
        await withLoading(() => api.toggleReminder(item.id, box.checked), 'در حال به‌روزرسانی…')
        ctx.refresh()
      } catch (err) {
        showToast(err.message || 'خطا', 'error')
      }
    })
    card.appendChild(box)
  }

  const content = el('div', { className: 'min-w-0 flex-1 flex flex-col gap-sm' })
  if (editingId === item.id) {
    const editField = createField({
      id: `rm-edit-${item.id}`,
      label: 'ویرایش متن',
      value: item.text,
    })
    content.append(
      editField.wrap,
      createButton({
        label: 'ذخیره متن',
        onClick: async () => {
          const text = editField.input.value.trim()
          if (!text) {
            editField.setError('متن یادداشت را بنویسید')
            return
          }
          try {
            await withLoading(() => api.updateReminder(item.id, { text }))
            editingId = null
            showToast('یادداشت ویرایش شد', 'success')
            ctx.refresh()
          } catch (err) {
            showToast(err.message || 'خطا', 'error')
          }
        },
      }),
    )
  } else {
    content.appendChild(
      el('p', {
        className: `text-base text-text-primary leading-relaxed ${item.done ? 'line-through text-text-muted' : ''}`,
        text: item.text,
      }),
    )
    if (!item.hasCheckbox) {
      content.appendChild(el('p', { className: ui.muted, text: 'یادداشت متنی بدون وضعیت انجام' }))
    }
  }

  const actions = el('div', { className: 'flex items-center gap-xs shrink-0' })
  actions.append(
    iconBtn(editingId === item.id ? 'انصراف' : 'ویرایش', ICONS.edit, () => {
      editingId = editingId === item.id ? null : item.id
      ctx.refresh()
    }),
    iconBtn(item.archivedAt ? 'خروج از آرشیو' : 'آرشیو', ICONS.archive, async () => {
      try {
        await withLoading(() => api.archiveReminder(item.id, !item.archivedAt))
        ctx.refresh()
      } catch (err) {
        showToast(err.message || 'خطا', 'error')
      }
    }),
    iconBtn('حذف', ICONS.trash, async () => {
      const ok = await openBottomSheet({
        title: 'حذف یادداشت',
        body: 'این یادداشت حذف شود؟ این کار قابل بازگشت نیست.',
        confirmLabel: 'حذف',
        danger: true,
      })
      if (!ok) return
      try {
        await withLoading(() => api.deleteReminder(item.id))
        showToast('حذف شد', 'success')
        ctx.refresh()
      } catch (err) {
        showToast(err.message || 'خطا', 'error')
      }
    }, true),
  )

  card.append(content, actions)
  return card
}
