import test from 'node:test'
import assert from 'node:assert/strict'
import { installFormValidation, validationMessage } from '../src/shared/formValidation.js'

test('required, format, and numeric limits have Indonesian messages', () => {
  assert.equal(validationMessage({ validity: { valueMissing: true }, type: 'text' }), 'Kolom ini wajib diisi.')
  assert.equal(validationMessage({ validity: { typeMismatch: true }, type: 'email' }), 'Masukkan alamat email yang valid.')
  assert.equal(validationMessage({ validity: { rangeUnderflow: true }, min: '1' }), 'Nilai minimal adalah 1.')
  assert.equal(validationMessage({ validity: { patternMismatch: true }, title: '' }), 'Format isian tidak sesuai.')
})

test('inline errors appear below invalid fields and disappear after editing', async () => {
  const events = {}
  const node = { setAttribute() {}, remove() { this.removed = true } }
  installFormValidation({ addEventListener(name, callback) { events[name] = callback }, createElement() { return node } })
  const attributes = {}
  const field = { type: 'text', validity: { valueMissing: true, customError: false }, insertAdjacentElement(position, error) { assert.equal(position, 'afterend'); assert.equal(error, node) }, getAttribute(name) { return attributes[name] }, setAttribute(name, value) { attributes[name] = value }, removeAttribute(name) { delete attributes[name] }, focus() {} }
  let prevented = false
  events.invalid({ target: field, preventDefault() { prevented = true } })
  assert.equal(prevented, true)
  assert.equal(node.textContent, 'Kolom ini wajib diisi.')
  assert.equal(attributes['aria-invalid'], 'true')
  assert.equal(attributes['aria-describedby'], node.id)
  events.input({ target: field })
  assert.equal(node.removed, true)
  assert.equal(attributes['aria-invalid'], undefined)
  await Promise.resolve()
})
