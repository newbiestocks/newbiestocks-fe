<script setup>
import CachedMenuPage from './CachedMenuPage.vue'
// Navigasi bersama untuk halaman setelah login; drawer menutup saat rute berubah.
import { computed, nextTick, onMounted, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { confirmAction } from '../../shared/alert'
import { auth } from '../../services/auth'
import { useSessionStore } from '../../stores/session'
import { canOpenPage } from '../../shared/pagePermissions'
import NotificationBell from '../notification/NotificationBell.vue'
import AccountMenu from './AccountMenu.vue'
import { LayoutDashboard, BriefcaseBusiness, ShieldCheck, Database, GitCompareArrows, ChartCandlestick, FlaskConical, Newspaper, UsersRound, ChartNoAxesCombined, ClipboardList, Search, CalendarDays, Landmark, BrainCircuit, X, Menu, PanelLeftClose, PanelLeftOpen, Sun, Moon } from 'lucide-vue-next'
const route = useRoute()
const router = useRouter()
const open = ref(false)
const content = ref(null)
const collapsed = ref(localStorage.getItem('newbiestocks-sidebar-collapsed') === 'true')
watch(collapsed, value => localStorage.setItem('newbiestocks-sidebar-collapsed', String(value)))
const sidebarTooltip = ref(null)
function hideSidebarTooltip() { sidebarTooltip.value = null }
function showSidebarTooltip(event, item) {
  const target = event.currentTarget
  const bounds = target.getBoundingClientRect()
  const sidebar = target.closest('aside').getBoundingClientRect()
  const left = sidebar.right + 8
  if (window.innerWidth - left < 64) return
  sidebarTooltip.value = { path: item.path, label: item.label, left, top: Math.max(24, Math.min(window.innerHeight - 24, bounds.top + bounds.height / 2)), maxWidth: Math.min(260, window.innerWidth - left - 8) }
}
function onKeydown(event) { if (event.key === 'Escape') { open.value = false; hideSidebarTooltip() } }
watch(collapsed, hideSidebarTooltip)
onMounted(() => { window.addEventListener('keydown', onKeydown); window.addEventListener('scroll', hideSidebarTooltip, true); window.addEventListener('resize', hideSidebarTooltip) })
onBeforeUnmount(() => { window.removeEventListener('keydown', onKeydown); window.removeEventListener('scroll', hideSidebarTooltip, true); window.removeEventListener('resize', hideSidebarTooltip) })
const error = ref('')
const session = useSessionStore()
const user = computed(() => session.profile)
// Menu yang memerlukan hak khusus ditampilkan hanya jika permission tersedia (hanya tampilan; backend tetap memeriksa).
const navigation = computed(() => [
  { path:'/', label:'Dashboard', icon:LayoutDashboard },
  { path:'/stocks', label:'Data Saham', icon:ChartCandlestick },
  { path:'/fundamental', label:'Fundamental', icon:Landmark },
  { path:'/screener', label:'Screener', icon:Search },
  { path:'/portfolios', label:'Portofolio', icon:BriefcaseBusiness },
  { path:'/risk', label:'Kalkulator Risiko', icon:ShieldCheck },
  { path:'/paper', label:'Latihan Trading', icon:FlaskConical },
  { path:'/backtests', label:'Backtest', icon:ChartNoAxesCombined },
  { path:'/intelligence', label:'Market Intelligence', icon:BrainCircuit, permission:'market.view' },
  { path:'/news', label:'Berita', icon:Newspaper },
  { path:'/calendar', label:'Kalender Ekonomi', icon:CalendarDays },
  { path:'/source-settings', label:'Sumber Data', icon:Database },
  { path:'/users', label:'Pengguna dan Role', icon:UsersRound, permission:'user.view' },
  { path:'/audit', label:'Audit Trail', icon:ClipboardList, permission:'system.audit' },
  { path:'/models', label:'Registry Model', icon:BrainCircuit, permission:'model.manage' },
].filter(item => canOpenPage(session, item.path)))
const profileError = ref('')
// Layout dipasang sekali; profil dan tema hanya diambil jika belum ada di store.
onMounted(async () => {
  try { await session.loadProfile() } catch (err) { profileError.value = err.message }
  await session.loadTheme()
})
watch(() => route.fullPath, () => { open.value = false; hideSidebarTooltip() })
watch(() => route.path, async () => {
  await nextTick()
  if (content.value) {
    content.value.scrollTop = 0
    content.value.scrollLeft = 0
  }
}, { flush: 'post' })
async function logout() {
  const result = await confirmAction('Keluar dari akun?', 'Anda dapat masuk kembali kapan saja.', 'Ya, keluar')
  if (!result.isConfirmed) return
  try { await auth.logout(); session.clear(); await router.replace('/login') } catch (err) { error.value = err.message }
}
</script>
<template>
  <div data-v-ui-43f34b0e class="app-shell flex h-[100vh] h-[100dvh] overflow-hidden bg-(--app-bg) text-(--ink)" :class="{ collapsed }">
    <button data-v-ui-43f34b0e v-if="open" class="sidebar-overlay" type="button" aria-label="Tutup menu" @click="open = false"></button>
    <aside data-v-ui-43f34b0e class="sidebar" :class="{ 'is-open': open }" aria-label="Navigasi utama">
      <div data-v-ui-43f34b0e class="sidebar-brand"><span data-v-ui-43f34b0e class="brand-mark">N</span><strong data-v-ui-43f34b0e>Newbie Stocks</strong><button data-v-ui-43f34b0e class="sidebar-close" type="button" aria-label="Tutup menu" @click="open = false"><X data-v-ui-43f34b0e :size="19" aria-hidden="true" /></button></div>
      <p data-v-ui-43f34b0e class="sidebar-label m-[26px_18px_10px] text-(--muted) text-[.65rem] font-[700] tracking-[.12em] whitespace-nowrap">MENU UTAMA</p>
      <nav data-v-ui-43f34b0e>
        <RouterLink data-v-ui-43f34b0e v-for="item in navigation" :key="item.path" :to="item.path" exact-active-class="active" :aria-label="item.label" :aria-describedby="sidebarTooltip?.path === item.path ? 'sidebar-menu-tooltip' : undefined" @mouseenter="showSidebarTooltip($event, item)" @mouseleave="hideSidebarTooltip" @focus="showSidebarTooltip($event, item)" @blur="hideSidebarTooltip" @click="hideSidebarTooltip">
          <component data-v-ui-43f34b0e :is="item.icon" class="nav-icon" :size="19" aria-hidden="true" />
          <span data-v-ui-43f34b0e class="nav-label">{{ item.label }}</span>
        </RouterLink>
      </nav>
    </aside>
    <Teleport to="body">
      <div v-if="sidebarTooltip" id="sidebar-menu-tooltip" role="tooltip" class="sidebar-menu-tooltip" :style="{ left: `${sidebarTooltip.left}px`, top: `${sidebarTooltip.top}px`, maxWidth: `${sidebarTooltip.maxWidth}px` }">{{ sidebarTooltip.label }}</div>
    </Teleport>
    <div data-v-ui-43f34b0e class="app-main">
      <header data-v-ui-43f34b0e class="app-topbar">
        <button data-v-ui-43f34b0e class="sidebar-toggle" type="button" aria-label="Buka menu" :aria-expanded="open" @click="open = true"><Menu data-v-ui-43f34b0e :size="19" aria-hidden="true" /></button>
        <button data-v-ui-43f34b0e class="sidebar-collapse" type="button" :aria-label="collapsed ? 'Perluas menu' : 'Ringkas menu'" @click="collapsed = !collapsed"><PanelLeftOpen data-v-ui-43f34b0e v-if="collapsed" :size="19" aria-hidden="true" /><PanelLeftClose data-v-ui-43f34b0e v-else :size="19" aria-hidden="true" /></button>
        <span data-v-ui-43f34b0e class="topbar-title [flex:1_1_auto] min-w-[0] overflow-hidden text-ellipsis whitespace-nowrap text-[1rem]">{{ route.meta.title || 'Dashboard' }}</span>
        <div data-v-ui-43f34b0e class="topbar-actions">
          <button data-v-ui-43f34b0e v-if="session.can('settings.manage')" class="icon-button" type="button" :disabled="session.themeBusy" :aria-label="session.theme === 'dark' ? 'Aktifkan tema terang' : 'Aktifkan tema gelap'" @click="session.toggleTheme()"><Sun data-v-ui-43f34b0e v-if="session.theme === 'dark'" :size="19" aria-hidden="true" /><Moon data-v-ui-43f34b0e v-else :size="19" aria-hidden="true" /></button>
          <NotificationBell data-v-ui-43f34b0e v-if="session.can('notification.manage')" />
          <span data-v-ui-43f34b0e class="topbar-divider w-[1px] h-[24px] bg-(--line)" aria-hidden="true"></span><AccountMenu data-v-ui-43f34b0e :user="user" @logout="logout" />
        </div>
      </header>
      <main ref="content" data-v-ui-43f34b0e class="app-content app-content-compact"><p data-v-ui-43f34b0e v-if="error" class="auth-error" role="alert">Keluar gagal: {{ error }}</p><p data-v-ui-43f34b0e v-if="profileError" class="auth-error" role="alert">Profil: {{ profileError }}</p><p data-v-ui-43f34b0e v-if="session.themeError" class="auth-error" role="alert">Pengaturan tema: {{ session.themeError }}</p><div data-v-ui-43f34b0e class="menu-card relative min-w-[0] p-[14px] [border:1px_solid_var(--line)] rounded-[8px] bg-(--surface)"><RouterView v-slot="{ Component, route: menuRoute }"><KeepAlive :max="20"><CachedMenuPage v-if="Component" :key="menuRoute.path" :component="Component" :path="menuRoute.path" /></KeepAlive></RouterView></div></main>
    </div>
  </div>
</template>
