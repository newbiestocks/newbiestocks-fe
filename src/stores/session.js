import { dismissNotification } from '../shared/notifications.js'
import { clearQueryCache, queryVersion } from '../shared/queryCache.js'
// Store sesi: profil, permission, dan preferensi akun dibagi ke seluruh aplikasi.
import { defineStore } from 'pinia'
import { auth } from '../services/auth.js'
import { settings } from '../services/settings.js'

const THEME_KEY = 'newbiestocks-theme'
const RECHECK_MS = 60_000
const systemTheme = () => (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
export const useSessionStore = defineStore('session', {
  state: () => ({
    profile: null,
    profileVersion: '',
    themeVersion: '',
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
      if (this.profile && !force && this.profileVersion === queryVersion('account')) return this.profile
      const version = queryVersion('account')
      const profile = await auth.profile()
      if (version !== queryVersion('account')) throw new DOMException('Session changed', 'AbortError')
      // Forced permission checks preserve loaded data unless the identity/permissions changed.
      if (this.profile && (this.profile.id !== profile.id || JSON.stringify([...(this.profile.permissions || [])].sort()) !== JSON.stringify([...(profile.permissions || [])].sort()))) clearQueryCache()
      this.profile = profile; this.profileVersion = queryVersion('account')
      return this.profile
    },
    async loadTheme() {
      if (this.themeLoaded && this.themeVersion === queryVersion('settings')) return
      this.themeError = ''
      try {
        const version = queryVersion('settings')
        const saved = await settings.get()
        if (version !== queryVersion('settings')) return
        if (saved.theme) { this.theme = saved.theme; this.applyTheme() }
        this.sourcePreferences = {
          price_source: saved.price_source || null,
          fundamental_source: saved.fundamental_source || null,
        }
        this.themeLoaded = true; this.themeVersion = version
      } catch (err) { this.themeError = err.message }
    },
    async saveSourcePreferences(preferences) {
      const saved = await settings.setSourcePreferences(preferences)
      this.sourcePreferences = {
        price_source: saved.price_source || null,
        fundamental_source: saved.fundamental_source || null,
      }
      this.themeVersion = queryVersion('settings')
      return this.sourcePreferences
    },
    async toggleTheme() {
      const next = this.theme === 'dark' ? 'light' : 'dark'
      this.themeBusy = true; this.themeError = ''
      try { await settings.setTheme(next); this.theme = next; this.applyTheme(); this.themeVersion = queryVersion('settings') }
      catch (err) { this.themeError = err.message }
      finally { this.themeBusy = false }
    },
    clear() {
      dismissNotification()
      clearQueryCache()
      this.profile = null; this.profileVersion = ''; this.themeVersion = ''; this.checkedAt = 0; this.themeLoaded = false; this.themeError = ''
      this.sourcePreferences = { price_source: null, fundamental_source: null }
    },
  },
})
