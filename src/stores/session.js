// Store sesi: profil, permission, dan tema diambil sekali lalu dibagi ke seluruh aplikasi.
// Data tetap berasal dari backend; store ini hanya cache tampilan, bukan kontrol keamanan.
import { defineStore } from 'pinia'
import { auth } from '../services/auth'
import { settings } from '../services/settings'

const THEME_KEY = 'newbiestocks-theme'
const RECHECK_MS = 60_000 // Sesi diperiksa ulang ke backend paling cepat tiap 60 detik saat berpindah halaman.
const systemTheme = () => (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')

export const useSessionStore = defineStore('session', {
  state: () => ({
    profile: null,
    checkedAt: 0,
    theme: localStorage.getItem(THEME_KEY) || systemTheme(),
    themeLoaded: false,
    themeBusy: false,
    themeError: '',
    sourcePreferences: { price_source: null, fundamental_source: null },
  }),
  getters: {
    can: state => permission => !!state.profile?.permissions?.includes(permission),
  },
  actions: {
    // Pasang tema ke dokumen; dipanggil sebelum mount agar tidak berkedip.
    applyTheme() {
      document.documentElement.dataset.theme = this.theme
      localStorage.setItem(THEME_KEY, this.theme)
    },
    // Guard router: pastikan sesi masih sah. Melempar error (status 401) bila tidak.
    async verify() {
      if (this.checkedAt && Date.now() - this.checkedAt < RECHECK_MS) return
      await auth.me()
      this.checkedAt = Date.now()
    },
    async loadProfile(force = false) {
      if (this.profile && !force) return this.profile
      this.profile = await auth.profile()
      return this.profile
    },
    // Tema akun disimpan di backend sehingga ikut berpindah antar perangkat.
    async loadTheme() {
      if (this.themeLoaded) return
      this.themeError = ''
      try {
        const saved = await settings.get()
        if (saved.theme) { this.theme = saved.theme; this.applyTheme() }
        this.sourcePreferences = {
          price_source: saved.price_source || null,
          fundamental_source: saved.fundamental_source || null,
        }
        this.themeLoaded = true
      } catch (err) { this.themeError = err.message }
    },
    async saveSourcePreferences(preferences) {
      const saved = await settings.setSourcePreferences(preferences)
      this.sourcePreferences = {
        price_source: saved.price_source || null,
        fundamental_source: saved.fundamental_source || null,
      }
      return this.sourcePreferences
    },
    async toggleTheme() {
      const next = this.theme === 'dark' ? 'light' : 'dark'
      this.themeBusy = true; this.themeError = ''
      try { await settings.setTheme(next); this.theme = next; this.applyTheme() }
      catch (err) { this.themeError = err.message }
      finally { this.themeBusy = false }
    },
    // Dipanggil saat login/logout agar data akun sebelumnya tidak terbawa ke akun lain.
    clear() {
      this.profile = null; this.checkedAt = 0; this.themeLoaded = false; this.themeError = ''
      this.sourcePreferences = { price_source: null, fundamental_source: null }
    },
  },
})
