// Hindari saran riwayat browser pada formulir yang dirender dinamis.
export function disableAutocomplete(root) {
  const apply = node => {
    if (node.nodeType !== 1) return
    if (node.matches('form, input, textarea')) node.setAttribute('autocomplete', 'off')
    node.querySelectorAll('form, input, textarea').forEach(field => field.setAttribute('autocomplete', 'off'))
  }
  apply(root)
  const observer = new MutationObserver(records => {
    for (const record of records) for (const node of record.addedNodes) apply(node)
  })
  observer.observe(root, { childList: true, subtree: true })
}
