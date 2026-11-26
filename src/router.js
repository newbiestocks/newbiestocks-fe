// Lindungi halaman dengan pemeriksaan sesi backend. Halaman dimuat lazy agar bundle awal kecil.
// meta.permission hanya mengatur tampilan; otorisasi sebenarnya tetap dilakukan backend.
import { createRouter, createWebHistory } from 'vue-router'
import { useSessionStore } from './stores/session'
import AppLayout from './components/layout/AppLayout.vue'
const page = (path, title, permission) => ({ path, component: null, meta: { title, permission } })
const children = [
  ['/', 'Dashboard', () => import('./pages/Dashboard.vue')],
  ['/stocks', 'Data Saham', () => import('./pages/Stocks.vue')],
  ['/watchlist', 'Watchlist', () => import('./pages/Watchlist.vue')],
  ['/trade-plan', 'Trade Plan', () => import('./pages/TradePlan.vue')],
  ['/journal', 'Trading Journal', () => import('./pages/Journal.vue')],
  ['/dividends', 'Dividen & Pendapatan', () => import('./pages/Dividends.vue')],
  ['/corporate-actions', 'Corporate Action', () => import('./pages/CorporateActions.vue')],
  ['/notifications', 'Alert & Notifikasi', () => import('./pages/Notifications.vue')],
  ['/fundamental', 'Fundamental', () => import('./pages/Fundamental.vue')],
  ['/screener', 'Screener', () => import('./pages/Screener.vue')],
  ['/portfolios', 'Portofolio', () => import('./pages/Portfolio.vue')],
  ['/risk', 'Kalkulator Risiko', () => import('./pages/Risk.vue')],
  ['/paper', 'Paper Trading', () => import('./pages/Paper.vue')],
  ['/backtests', 'Backtest', () => import('./pages/Backtest.vue')],
  ['/intelligence', 'Market Intelligence', () => import('./pages/MarketIntelligence.vue'), 'market.view'],
  ['/news', 'Berita', () => import('./pages/News.vue')],
  ['/calendar', 'Kalender Ekonomi', () => import('./pages/Calendar.vue')],
  ['/account', 'Keamanan Akun', () => import('./pages/Account.vue')],
  ['/source-settings', 'Pengaturan Sumber Data', () => import('./pages/SourceSettings.vue')],
  ['/source-comparison', 'Perbandingan Sumber', () => import('./pages/SourceComparison.vue')],
  ['/market-sync-settings', 'Pengaturan Sinkronisasi Pasar', () => import('./pages/MarketSyncSettings.vue'), 'market.sync.config.manage'],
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
router.beforeEach(async (to) => {
  if (!to.matched.some(record => record.meta.requiresAuth)) return true
  const session = useSessionStore()
  try { await session.verify() } catch { session.clear(); return '/login' }
  if (to.meta.permission) {
    try { await session.loadProfile() } catch { return '/' }
    if (!session.can(to.meta.permission)) return '/'
  }
  return true
})
export default router
