// Store sesi: profil, permission, dan preferensi akun dibagi ke seluruh aplikasi.
import { defineStore } from 'pinia'
import { auth } from '../services/auth'
import { settings } from '../services/settings'

const THEME_KEY = 'newbiestocks-theme'
const RECHECK_MS = 60_000
const systemTheme = () => (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
const DEFAULT_MARKET_PROVIDER_PREFERENCES = {
  primary_provider: 'bei_delayed',
  api_co_id_enabled: false,
  api_co_id_mode: 'candidate',
  api_co_id_verify: true,
  api_co_id_auto: true,
  api_co_id_max_candidates: 20,
}

export const useSessionStore = defineStore('session', {
  state: () => ({
    profile: null,
    checkedAt: 0,
    theme: localStorage.getItem(THEME_KEY) || systemTheme(),
    themeLoaded: false,
    themeBusy: false,
    themeError: '',
    sourcePreferences: { price_source: null, fundamental_source: null },
    marketProviderPreferences: { ...DEFAULT_MARKET_PROVIDER_PREFERENCES },
  }),
  getters: {
    can: state => permission => !!state.profile?.permissions?.includes(permission),
  },
  actions: {
    applyTheme() {
      document.documentElement.dataset.theme = this.theme
      localStorage.setItem(THEME_KEY, this.theme)
    },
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
        this.marketProviderPreferences = {
          ...DEFAULT_MARKET_PROVIDER_PREFERENCES,
          ...Object.fromEntries(Object.keys(DEFAULT_MARKET_PROVIDER_PREFERENCES).map(key => [key, saved[key] ?? DEFAULT_MARKET_PROVIDER_PREFERENCES[key]])),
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
    async saveMarketProviderPreferences(preferences) {
      const saved = await settings.setSourcePreferences(preferences)
      this.marketProviderPreferences = {
        ...DEFAULT_MARKET_PROVIDER_PREFERENCES,
        ...Object.fromEntries(Object.keys(DEFAULT_MARKET_PROVIDER_PREFERENCES).map(key => [key, saved[key] ?? DEFAULT_MARKET_PROVIDER_PREFERENCES[key]])),
      }
      return this.marketProviderPreferences
    },
    async toggleTheme() {
      const next = this.theme === 'dark' ? 'light' : 'dark'
      this.themeBusy = true; this.themeError = ''
      try { await settings.setTheme(next); this.theme = next; this.applyTheme() }
      catch (err) { this.themeError = err.message }
      finally { this.themeBusy = false }
    },
    clear() {
      this.profile = null; this.checkedAt = 0; this.themeLoaded = false; this.themeError = ''
      this.sourcePreferences = { price_source: null, fundamental_source: null }
      this.marketProviderPreferences = { ...DEFAULT_MARKET_PROVIDER_PREFERENCES }
    },
  },
})
