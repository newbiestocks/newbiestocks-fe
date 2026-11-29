import { ref } from 'vue'
import { invalidateQueries, queryVersion } from './queryCache.js'

const groups = {
  '/': ['market', 'portfolio', 'favorites', 'system', 'settings'],
  '/stocks': ['market', 'favorites'],
  '/fundamental': ['market', 'settings', 'issuer-classifications'],
  '/screener': ['market'],
  '/portfolios': ['portfolio', 'market'],
  '/risk': ['risk', 'settings'],
  '/paper': ['paper', 'market'],
  '/backtests': ['backtests', 'market'],
  '/intelligence': ['market', 'settings'],
  '/news': ['news', 'settings'],
  '/calendar': ['calendar'],
  '/account': ['account', 'notifications', 'settings'],
  '/source-settings': ['settings', 'market', 'system'],
  '/users': ['admin'], '/audit': ['admin'], '/models': ['models', 'market'],
}
const ready = new Map()
export const pageRefresh = ref({ path: '', revision: 0 })
export const pageSignature = path => (groups[path] || ['other']).map(group => queryVersion(group)).join('|')
export const isPageReady = path => ready.get(path) === pageSignature(path)
export const markPageReady = path => ready.set(path, pageSignature(path))
export const forgetPage = path => ready.delete(path)
export function invalidatePage(path) {
  for (const group of groups[path] || ['other']) invalidateQueries(group)
  forgetPage(path)
}
export function refreshPage(path) {
  invalidatePage(path)
  pageRefresh.value = { path, revision: pageRefresh.value.revision + 1 }
}
