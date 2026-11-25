// Pasang Vue, state bersama, router, dan token tampilan.
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router.js'
import './assets/styles/main.css'
import { useSessionStore } from './stores/session.js'
const pinia = createPinia()
createApp(App).use(pinia).use(router).mount('#app')
// Terapkan tema tersimpan sebelum halaman tampil agar tidak berkedip.
useSessionStore(pinia).applyTheme()
