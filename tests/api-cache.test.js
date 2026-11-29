import test from 'node:test'
import assert from 'node:assert/strict'
import { installApiCache } from '../src/shared/apiCache.js'
import { clearQueryCache } from '../src/shared/queryCache.js'

test('all-menu API reuse respects query keys, mutations, errors and session checks', async t => {
  const previous = globalThis.window
  const requests = []
  globalThis.window = {
    location: { origin: 'http://localhost', href: 'http://localhost/' },
    fetch: async (input, options = {}) => {
      const path = new URL(input instanceof Request ? input.url : input, 'http://localhost').pathname
      requests.push({ path, method: options.method || 'GET' })
      return new Response(JSON.stringify({ number: requests.length }), {
        status: path.endsWith('/failure') ? 503 : 200,
        headers: { 'content-type': 'application/json', ...(path.endsWith('/private') ? { 'cache-control': 'no-store' } : {}) },
      })
    },
  }
  installApiCache()
  const read = async (url, options) => (await window.fetch(url, options)).json()
  try {
    await t.test('same parameters reuse data, including concurrent reads', async () => {
      clearQueryCache(); requests.length = 0
      const [one, two] = await Promise.all([read('/api/v1/news?offset=0&limit=20'), read('/api/v1/news?limit=20&offset=0')])
      assert.deepEqual(one, two)
      await read('/api/v1/news?offset=0&limit=20')
      assert.equal(requests.length, 1)
      await read('/api/v1/news?offset=20&limit=20')
      assert.equal(requests.length, 2)
    })
    await t.test('mutation refreshes affected data but preserves unrelated menus', async () => {
      clearQueryCache(); requests.length = 0
      await read('/api/v1/portfolios')
      await read('/api/v1/paper/accounts')
      await read('/api/v1/portfolios/purchases', { method: 'POST', body: '{}' })
      await read('/api/v1/portfolios')
      await read('/api/v1/paper/accounts')
      assert.equal(requests.length, 4)
    })
    await t.test('read-only POST queries reuse matching inputs only', async () => {
      clearQueryCache(); requests.length = 0
      await read('/api/v1/risk/position-size', { method: 'POST', body: '{"capital":100}' })
      await read('/api/v1/risk/position-size', { method: 'POST', body: '{"capital":100}' })
      await read('/api/v1/risk/position-size', { method: 'POST', body: '{"capital":200}' })
      assert.equal(requests.length, 2)
    })
    await t.test('session verification, no-store and explicit fresh reads bypass reuse', async () => {
      clearQueryCache(); requests.length = 0
      for (let index = 0; index < 2; index++) {
        await read('/api/v1/auth/me')
        await read('/api/v1/news/private')
        await read('/api/v1/news', { apiCache: false })
      }
      assert.equal(requests.length, 6)
    })
    await t.test('concurrent failures have independent bodies and are not retained', async () => {
      clearQueryCache(); requests.length = 0
      await Promise.all([read('/api/v1/news/failure'), read('/api/v1/news/failure')])
      assert.equal(requests.length, 1)
      await read('/api/v1/news/failure')
      assert.equal(requests.length, 2)
    })
    await t.test('session reset prevents reuse of private responses', async () => {
      clearQueryCache(); requests.length = 0
      await read('/api/v1/portfolios')
      clearQueryCache()
      await read('/api/v1/portfolios')
      assert.equal(requests.length, 2)
    })
  } finally {
    clearQueryCache()
    globalThis.window = previous
  }
})
