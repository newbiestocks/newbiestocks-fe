import { notify } from './notifications.js'

// Pesan validasi browser diterjemahkan tanpa mengganti aturan setiap form.
export function validationMessage(field) {
  const validity = field.validity
  if (validity.valueMissing) return field.type === 'checkbox' ? 'Centang pilihan ini untuk melanjutkan.' : 'Kolom ini wajib diisi.'
  if (validity.typeMismatch) return field.type === 'email' ? 'Masukkan alamat email yang valid.' : field.type === 'url' ? 'Masukkan alamat URL yang valid.' : 'Masukkan nilai yang valid.'
  if (validity.patternMismatch) return field.title || 'Format isian tidak sesuai.'
  if (validity.tooShort) return `Masukkan minimal ${field.minLength} karakter.`
  if (validity.tooLong) return `Masukkan maksimal ${field.maxLength} karakter.`
  if (validity.rangeUnderflow) return `Nilai minimal adalah ${field.min}.`
  if (validity.rangeOverflow) return `Nilai maksimal adalah ${field.max}.`
  if (validity.stepMismatch) return 'Masukkan nilai sesuai kelipatan yang diperbolehkan.'
  if (validity.badInput) return 'Masukkan nilai yang valid.'
  return ''
}

export function installFormValidation(documentTarget) {
  const errors = new WeakMap()
  let nextId = 0
  let firstInvalid = null
  documentTarget.addEventListener('invalid', event => {
    const field = event.target
    if (!field.validity || !field.insertAdjacentElement) return
    event.preventDefault()
    const message = field.validity.customError ? field.validationMessage : validationMessage(field)
    if (!message) return
    let error = errors.get(field)
    if (!error) {
      error = documentTarget.createElement('span')
      error.id = `form-error-${++nextId}`
      error.className = 'form-field-error'
      error.setAttribute('role', 'alert')
      field.insertAdjacentElement('afterend', error)
      errors.set(field, error)
      const describedBy = (field.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean)
      describedBy.push(error.id)
      field.setAttribute('aria-describedby', describedBy.join(' '))
    }
    error.textContent = message
    field.setAttribute('aria-invalid', 'true')
    if (!firstInvalid) {
      firstInvalid = field
      notify('warning', 'Periksa isian form', message)
      queueMicrotask(() => { firstInvalid?.focus(); firstInvalid = null })
    }
  }, true)
  const clear = event => {
    const field = event.target
    const error = errors.get(field)
    if (!error) return
    const describedBy = (field.getAttribute('aria-describedby') || '').split(/\s+/).filter(id => id && id !== error.id)
    if (describedBy.length) field.setAttribute('aria-describedby', describedBy.join(' '))
    else field.removeAttribute('aria-describedby')
    field.removeAttribute('aria-invalid')
    error.remove()
    errors.delete(field)
  }
  documentTarget.addEventListener('input', clear, true)
  documentTarget.addEventListener('change', clear, true)
}
