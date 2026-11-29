// Lindungi halaman dengan pemeriksaan sesi backend. Halaman dimuat lazy agar bundle awal kecil.
// meta.permission hanya mengatur tampilan; otorisasi sebenarnya tetap dilakukan backend.
import { createRouter, createWebHistory } from 'vue-router'
import { useSessionStore } from './stores/session'
import AppLayout from './components/layout/AppLayout.vue'
import { canOpenPage, pagePermissions } from './shared/pagePermissions'
import { beginLoading } from './shared/loading'
const page = (path, title, permission) => ({ path, component: null, meta: { title, permission } })
const children = [
  ['/', 'Dashboard', () => import('./pages/Dashboard.vue')],
  ['/stocks', 'Data Saham', () => import('./pages/Stocks.vue')],
  ['/fundamental', 'Fundamental', () => import('./pages/Fundamental.vue')],
  ['/screener', 'Screener', () => import('./pages/Screener.vue')],
  ['/portfolios', 'Portofolio', () => import('./pages/Portfolio.vue')],
  ['/risk', 'Kalkulator Risiko', () => import('./pages/Risk.vue')],
  ['/paper', 'Latihan Trading', () => import('./pages/Paper.vue')],
  ['/backtests', 'Backtest', () => import('./pages/Backtest.vue')],
  ['/intelligence', 'Market Intelligence', () => import('./pages/MarketIntelligence.vue'), 'market.view'],
  ['/news', 'Berita', () => import('./pages/News.vue')],
  ['/calendar', 'Kalender Ekonomi', () => import('./pages/Calendar.vue')],
  ['/account', 'Keamanan Akun', () => import('./pages/Account.vue')],
  ['/source-settings', 'Pengaturan Sumber Data', () => import('./pages/SourceSettings.vue')],
  ['/users', 'Pengguna dan Role', () => import('./pages/Users.vue'), 'user.view'],
  ['/audit', 'Audit Akses', () => import('./pages/Audit.vue'), 'system.audit'],
  ['/models', 'Registry Model', () => import('./pages/Models.vue'), 'model.manage'],
].map(([path, title, component, permission]) => ({ ...page(path, title, permission), component }))
const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/login', component: () => import('./pages/Login.vue') },
    {
      path: '/', component: AppLayout, meta: { requiresAuth: true },
      children: [...children, { path: ':pathMatch(.*)*', component: () => import('./pages/NotFound.vue'), meta: { title: 'Tidak ditemukan' } }],
    },
  ],
})
const navigationLoading = new WeakMap()
let finishPreviousNavigation
router.beforeEach(async (to) => {
  finishPreviousNavigation?.()
  finishPreviousNavigation = beginLoading()
  navigationLoading.set(to, finishPreviousNavigation)
  if (!to.matched.some(record => record.meta.requiresAuth)) return true
  const session = useSessionStore()
  try { await session.verify() } catch { session.clear(); return '/login' }
  if (pagePermissions[to.path]) {
    try { await session.loadProfile(true) } catch { return '/' }
    if (!canOpenPage(session, to.path)) return '/'
  }
  return true
})
router.afterEach(to => { navigationLoading.get(to)?.(); navigationLoading.delete(to) })
router.onError((_error, to) => { navigationLoading.get(to)?.(); navigationLoading.delete(to) })
export default router
