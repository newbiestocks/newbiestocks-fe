<script setup>
// Navigasi bersama untuk halaman setelah login; drawer menutup saat rute berubah.
import { computed, onMounted, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { confirmAction } from '../../shared/alert'
import { auth } from '../../services/auth'
import { useSessionStore } from '../../stores/session'
import NotificationBell from '../notification/NotificationBell.vue'
import AccountMenu from './AccountMenu.vue'
import { LayoutDashboard, BriefcaseBusiness, ShieldCheck, Settings, Database, GitCompareArrows, ChartCandlestick, FlaskConical, Newspaper, UsersRound, ChartNoAxesCombined, ClipboardList, Search, CalendarDays, Landmark, BrainCircuit, Star, BellRing, ClipboardPenLine, WalletCards, CalendarClock, Clock3, X, Menu, PanelLeftClose, PanelLeftOpen, Sun, Moon } from 'lucide-vue-next'
const route = useRoute()
const router = useRouter()
const open = ref(false)
const collapsed = ref(localStorage.getItem('newbiestocks-sidebar-collapsed') === 'true')
watch(collapsed, value => localStorage.setItem('newbiestocks-sidebar-collapsed', String(value)))
function onKeydown(event) { if (event.key === 'Escape') open.value = false }
onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
const error = ref('')
const session = useSessionStore()
const user = computed(() => session.profile)
// Menu yang memerlukan hak khusus ditampilkan hanya jika permission tersedia (hanya tampilan; backend tetap memeriksa).
const navigation = computed(() => [
  { path:'/', label:'Dashboard', icon:LayoutDashboard },
  { path:'/stocks', label:'Data Saham', icon:ChartCandlestick },
  { path:'/watchlist', label:'Watchlist', icon:Star },
  { path:'/trade-plan', label:'Trade Plan', icon:ClipboardPenLine },
  { path:'/journal', label:'Trading Journal', icon:ClipboardList },
  { path:'/dividends', label:'Dividen & Pendapatan', icon:WalletCards },
  { path:'/corporate-actions', label:'Corporate Action', icon:CalendarClock },
  { path:'/notifications', label:'Alert & Notifikasi', icon:BellRing },
  { path:'/fundamental', label:'Fundamental', icon:Landmark },
  { path:'/screener', label:'Screener', icon:Search },
  { path:'/portfolios', label:'Portofolio', icon:BriefcaseBusiness },
  { path:'/risk', label:'Kalkulator Risiko', icon:ShieldCheck },
  { path:'/paper', label:'Paper Trading', icon:FlaskConical },
  { path:'/backtests', label:'Backtest', icon:ChartNoAxesCombined },
  { path:'/intelligence', label:'Market Intelligence', icon:BrainCircuit, permission:'market.view' },
  { path:'/news', label:'Berita', icon:Newspaper },
  { path:'/calendar', label:'Kalender Ekonomi', icon:CalendarDays },
  { path:'/account', label:'Keamanan Akun', icon:Settings },
  { path:'/source-settings', label:'Sumber Data', icon:Database },
  { path:'/source-comparison', label:'Perbandingan Sumber', icon:GitCompareArrows },
  { path:'/market-sync-settings', label:'Pengaturan Sinkronisasi', icon:Clock3, permission:'market.sync.config.manage' },
  { path:'/users', label:'Pengguna dan Role', icon:UsersRound, permission:'user.view' },
  { path:'/audit', label:'Audit Akses', icon:ClipboardList, permission:'system.audit' },
  { path:'/models', label:'Registry Model', icon:BrainCircuit, permission:'model.manage' },
].filter(item => !item.permission || session.can(item.permission)))
const profileError = ref('')
// Layout dipasang sekali; profil dan tema hanya diambil jika belum ada di store.
onMounted(async () => {
  try { await session.loadProfile() } catch (err) { profileError.value = err.message }
  await session.loadTheme()
})
watch(() => route.fullPath, () => { open.value = false })
async function logout() {
  const result = await confirmAction('Keluar dari akun?', 'Anda dapat masuk kembali kapan saja.', 'Ya, keluar')
  if (!result.isConfirmed) return
  try { await auth.logout(); session.clear(); await router.replace('/login') } catch (err) { error.value = err.message }
}
</script>
<template>
  <div class="app-shell" :class="{ collapsed }">
    <button v-if="open" class="sidebar-overlay" type="button" aria-label="Tutup menu" @click="open = false"></button>
    <aside class="sidebar" :class="{ 'is-open': open }" aria-label="Navigasi utama">
      <div class="sidebar-brand"><span class="brand-mark">N</span><strong>newbiestocks</strong><button class="sidebar-close" type="button" aria-label="Tutup menu" @click="open = false"><X :size="19" aria-hidden="true" /></button></div>
      <p class="sidebar-label">MENU UTAMA</p>
      <nav>
        <RouterLink v-for="item in navigation" :key="item.path" :to="item.path" exact-active-class="active" :title="item.label">
          <component :is="item.icon" class="nav-icon" :size="19" aria-hidden="true" />
          <span class="nav-label">{{ item.label }}</span>
        </RouterLink>
      </nav>
      <div class="sidebar-foot"><span>Rekomendasi dan simulasi</span></div>
    </aside>
    <div class="app-main">
      <header class="app-topbar">
        <button class="sidebar-toggle" type="button" aria-label="Buka menu" :aria-expanded="open" @click="open = true"><Menu :size="19" aria-hidden="true" /></button>
        <button class="sidebar-collapse" type="button" :aria-label="collapsed ? 'Perluas menu' : 'Ringkas menu'" @click="collapsed = !collapsed"><PanelLeftOpen v-if="collapsed" :size="19" aria-hidden="true" /><PanelLeftClose v-else :size="19" aria-hidden="true" /></button>
        <span class="topbar-title">{{ route.meta.title || 'Dashboard' }}</span>
        <div class="topbar-actions">
          <button class="icon-button" type="button" :disabled="session.themeBusy" :aria-label="session.theme === 'dark' ? 'Aktifkan tema terang' : 'Aktifkan tema gelap'" @click="session.toggleTheme()"><Sun v-if="session.theme === 'dark'" :size="19" aria-hidden="true" /><Moon v-else :size="19" aria-hidden="true" /></button>
          <NotificationBell />
          <span class="topbar-divider" aria-hidden="true"></span><AccountMenu :user="user" @logout="logout" />
        </div>
      </header>
      <main class="app-content"><p v-if="error" class="auth-error" role="alert">Keluar gagal: {{ error }}</p><p v-if="profileError" class="auth-error" role="alert">Profil: {{ profileError }}</p><p v-if="session.themeError" class="auth-error" role="alert">Pengaturan tema: {{ session.themeError }}</p><RouterView /></main>
      <footer class="app-footer">newbiestocks - Informasi dan pencatatan pribadi</footer>
    </div>
  </div>
</template>
