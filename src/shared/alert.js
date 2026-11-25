// Semua konfirmasi menggunakan SweetAlert dengan tombol konsisten.
import Swal from 'sweetalert2'
export function confirmAction(title, text, confirmButtonText) {
  return Swal.fire({ title, text, icon: 'question', showCancelButton: true, confirmButtonText, cancelButtonText: 'Batal' })
}
export function showSuccess(title, text) { return Swal.fire({ title, text, icon: 'success' }) }
// Konfirmasi dengan alasan wajib (minimal 3 karakter); nilai alasan ada di result.value.
export function askReason(title, text, confirmButtonText) {
  return Swal.fire({ title, text, icon: 'warning', input: 'text', inputLabel: 'Alasan pembatalan', inputAttributes: { maxlength: 200 }, showCancelButton: true, confirmButtonText, cancelButtonText: 'Batal', inputValidator: value => (!value || value.trim().length < 3 ? 'Alasan minimal 3 karakter' : undefined), preConfirm: value => value.trim() })
}
