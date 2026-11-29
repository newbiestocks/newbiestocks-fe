import test from 'node:test'
import assert from 'node:assert/strict'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createPinia } from 'pinia'
import { createServer } from 'vite'

test('status panel renders its initial loading state before status data exists', async () => {
  const previousWindow = globalThis.window
  const previousStorage = globalThis.localStorage
  globalThis.window = { matchMedia: () => ({ matches: false }) }
  globalThis.localStorage = { getItem: () => null }
  let server
  try {
    server = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
    const component = (await server.ssrLoadModule('/src/components/market/DataStatus.vue')).default
    const app = createSSRApp({ render: () => h(component) })
    app.use(createPinia())
    app.component('BaseButton', { render() { return h('button', this.$slots.default?.()) } })
    app.component('RouterLink', { render() { return h('a', this.$slots.default?.()) } })
    const html = await renderToString(app)
    assert.match(html, /Memeriksa pembaruan data/)
    assert.doesNotMatch(html, /Diperiksa /)
  } finally {
    await server?.close()
    if (previousWindow === undefined) delete globalThis.window
    else globalThis.window = previousWindow
    if (previousStorage === undefined) delete globalThis.localStorage
    else globalThis.localStorage = previousStorage
  }
})
