// Satu pintu notifikasi aplikasi agar seluruh halaman memakai tampilan konsisten.
import Swal from 'sweetalert2'
import { notify, dismissNotification } from './notifications.js'

const palette = {
  success: '#16a34a',
  error: '#dc2626',
  warning: '#d97706',
  info: '#0891b2',
  question: '#3b82f6',
}

const themed = {
  buttonsStyling: false,
  heightAuto: false,
  showClass: { popup: 'ui-modal-enter', backdrop: 'ui-backdrop-enter' },
  hideClass: { popup: 'ui-modal-leave', backdrop: 'ui-backdrop-leave' },
  customClass: {
    popup: 'ns-alert-popup',
    title: 'ns-alert-title',
    htmlContainer: 'ns-alert-message',
    confirmButton: 'ns-alert-button ns-alert-button-primary',
    cancelButton: 'ns-alert-button ns-alert-button-secondary',
    denyButton: 'ns-alert-button ns-alert-button-danger',
    actions: 'ns-alert-actions',
    input: 'ns-alert-input',
    validationMessage: 'ns-alert-validation',
    closeButton: 'ns-alert-close',
  },
}

export function showToast(type, title, text = '') {
  return notify(type, title, text)
}

export const showSuccess = (title, text = '') => showToast('success', title, text)
export const showError = (title, text = '') => showToast('error', title, text)
export const showWarning = (title, text = '') => showToast('warning', title, text)
export const showInfo = (title, text = '') => showToast('info', title, text)

export function confirmAction(title, text = '', confirmButtonText = 'Ya, lanjutkan', options = {}) {
  return Swal.fire({
    ...themed,
    title,
    text,
    icon: options.compact ? undefined : 'question',
    customClass: {
      ...themed.customClass,
      popup: options.compact ? 'ns-alert-popup ns-alert-compact' : themed.customClass.popup,
      confirmButton: options.variant === 'danger' ? 'ns-alert-button ns-alert-button-danger' : themed.customClass.confirmButton,
    },
    iconColor: palette.question,
    showCancelButton: true,
    confirmButtonText,
    cancelButtonText: 'Batal',
    reverseButtons: true,
    focusCancel: true,
  })
}

export const showSuccessDialog = (title, text = '') => showToast('success', title, text)
export const showErrorDialog = (title, text = '') => showToast('error', title, text)

// Konfirmasi dengan alasan wajib; nilai alasan tersedia pada result.value.
export function askReason(title, text, confirmButtonText = 'Konfirmasi') {
  return Swal.fire({
    ...themed,
    title,
    text,
    icon: 'warning',
    iconColor: palette.warning,
    input: 'text',
    inputLabel: 'Alasan pembatalan',
    inputAttributes: { maxlength: 200, autocomplete: 'off' },
    showCancelButton: true,
    confirmButtonText,
    cancelButtonText: 'Batal',
    reverseButtons: true,
    focusCancel: true,
    inputValidator: value => (!value || value.trim().length < 3 ? 'Alasan minimal 3 karakter' : undefined),
    preConfirm: value => value.trim(),
  })
}

export function showLoading(title = 'Memproses...', text = 'Mohon tunggu sebentar.') {
  return Swal.fire({
    ...themed,
    title,
    text,
    allowOutsideClick: false,
    allowEscapeKey: false,
    didOpen: () => Swal.showLoading(),
  })
}

export const closeAlert = () => { dismissNotification(); return Swal.close() }

// API ringkas untuk pemanggilan konsisten dari seluruh halaman.
export const alert = {
  success: showSuccess,
  error: showError,
  warning: showWarning,
  info: showInfo,
  toast: showToast,
  confirm: ({ title, text = '', confirmText = 'Ya, lanjutkan', cancelText = 'Batal' }) =>
    Swal.fire({ ...themed, title, text, icon: 'question', iconColor: palette.question, showCancelButton: true, confirmButtonText: confirmText, cancelButtonText: cancelText, reverseButtons: true, focusCancel: true }),
  loading: showLoading,
  close: closeAlert,
}


// Vue renders into this element; no HTML strings from market data are injected.
export function showContentDialog(content, options = {}) {
  return Swal.fire({ ...themed, html: content, showConfirmButton: false, showCloseButton: false, ...options })
}

export function closeContentDialog(content) {
  if (content && Swal.getHtmlContainer()?.contains(content)) Swal.close()
}
