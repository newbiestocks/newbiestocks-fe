import test from 'node:test'
import assert from 'node:assert/strict'
import { cachedQuery, peekQuery, clearQueryCache, invalidateQueries } from '../src/shared/queryCache.js'

test('same query shares an in-flight read and callers receive independent copies', async () => {
  clearQueryCache()
  let calls = 0, finish
  const loader = () => { calls++; return new Promise(resolve => { finish = resolve }) }
  const one = cachedQuery('portfolio', 'same', loader)
  const two = cachedQuery('portfolio', 'same', loader)
  await Promise.resolve()
  assert.equal(calls, 1)
  finish({ rows: [1] })
  const [first, second] = await Promise.all([one, two])
  first.rows.push(2)
  assert.deepEqual(second.rows, [1])
  assert.deepEqual(peekQuery('portfolio', 'same').rows, [1])
  await cachedQuery('portfolio', 'same', loader)
  assert.equal(calls, 1)
})

test('invalidated in-flight responses cannot replace a fresh result', async () => {
  clearQueryCache()
  let finish
  const old = cachedQuery('portfolio', 'entry', () => new Promise(resolve => { finish = resolve }))
  const rejected = assert.rejects(old, { name: 'AbortError' })
  await Promise.resolve()
  invalidateQueries('portfolio')
  await cachedQuery('portfolio', 'entry', async () => ({ amount: 20 }))
  finish({ amount: 10 })
  await rejected
  assert.equal(peekQuery('portfolio', 'entry').amount, 20)
})

test('session changes discard protected cached and pending data', async () => {
  clearQueryCache()
  await cachedQuery('portfolio', 'ready', async () => ({ owner: 'first' }))
  let finish
  const pending = cachedQuery('portfolio', 'pending', () => new Promise(resolve => { finish = resolve }))
  const rejected = assert.rejects(pending, { name: 'AbortError' })
  await Promise.resolve()
  clearQueryCache()
  finish({ owner: 'first' })
  await rejected
  assert.equal(peekQuery('portfolio', 'ready'), undefined)
  assert.deepEqual(await cachedQuery('portfolio', 'ready', async () => ({ owner: 'second' })), { owner: 'second' })
})

test('expired responses and failures are not reused', async () => {
  clearQueryCache()
  let calls = 0
  await cachedQuery('market', 'expired', async () => ++calls, { ttl: 0 })
  await cachedQuery('market', 'expired', async () => ++calls)
  assert.equal(calls, 2)
  await assert.rejects(cachedQuery('market', 'failure', async () => { throw new Error('offline') }))
  assert.equal(await cachedQuery('market', 'failure', async () => 'recovered'), 'recovered')
})
