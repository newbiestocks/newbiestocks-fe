import test from 'node:test'
import assert from 'node:assert/strict'
import { clearQueryCache, invalidateQueries } from '../src/shared/queryCache.js'
import { isPageReady, markPageReady, refreshPage, pageRefresh } from '../src/shared/pageCache.js'

test('menu readiness follows relevant data changes and session identity', () => {
  clearQueryCache()
  markPageReady('/news'); markPageReady('/portfolios')
  assert.equal(isPageReady('/news'), true)
  invalidateQueries('portfolio')
  assert.equal(isPageReady('/news'), true)
  assert.equal(isPageReady('/portfolios'), false)
  refreshPage('/news')
  assert.equal(isPageReady('/news'), false)
  assert.equal(pageRefresh.value.path, '/news')
  markPageReady('/news')
  clearQueryCache()
  assert.equal(isPageReady('/news'), false)
})
