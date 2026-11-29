import test from 'node:test'
import assert from 'node:assert/strict'
import { summarizeNewsProviders } from '../src/shared/newsStatus.js'

test('RSS success remains visible when supplementary GDELT fails', () => {
  const result = summarizeNewsProviders([{ provider:'gdelt',status:'failed',last_success:null },{ provider:'rss.primary',status:'ok',last_success:'2026-11-29T04:00:00Z' }])
  assert.equal(result.label, 'Sebagian sumber berhasil')
  assert.equal(result.lastSuccess, '2026-11-29T04:00:00Z')
})
test('news status handles no sync, running, and fallback', () => {
  assert.equal(summarizeNewsProviders().label, 'Belum pernah sinkron')
  assert.equal(summarizeNewsProviders([{status:'running'}]).label, 'Sinkronisasi berjalan')
  assert.equal(summarizeNewsProviders([], {status:'failed',last_success:'bad'}).lastSuccess,null)
  assert.equal(summarizeNewsProviders([], {status:'ok'}).label, 'Sinkronisasi berhasil')
})
