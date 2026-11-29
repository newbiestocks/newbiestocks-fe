// Pasang Vue, state bersama, router, dan token tampilan.
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import BaseInput from './components/BaseInput.vue'
import BaseButton from './components/BaseButton.vue'
import router from './router.js'
import './assets/styles/style.css'
import { useSessionStore } from './stores/session.js'
import { installFormValidation } from './shared/formValidation.js'
import { disableAutocomplete } from './shared/autocomplete.js'
import { installApiCache } from './shared/apiCache'
import { installApiLoading } from './shared/loading'
import { installApiNotifications } from './shared/notifications'
installApiLoading()
installApiCache()
installApiNotifications()
installFormValidation(document)
const pinia = createPinia()
disableAutocomplete(document.querySelector('#app'))
// Terapkan tema tersimpan sebelum halaman tampil agar tidak berkedip.
useSessionStore(pinia).applyTheme()
createApp(App).component('BaseInput', BaseInput).component('BaseButton', BaseButton).use(pinia).use(router).mount('#app')
