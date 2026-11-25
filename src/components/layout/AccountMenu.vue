<script setup>
// Dropdown pengguna menyediakan pintasan keamanan akun dan aksi keluar.
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ChevronDown, ShieldCheck, LogOut } from 'lucide-vue-next'
const props = defineProps({ user: { type: Object, default: null } })
const emit = defineEmits(['logout'])
const route = useRoute()
const open = ref(false), root = ref(null), trigger = ref(null)
const initial = computed(() => (props.user?.email?.[0] || '?').toUpperCase())
const roles = computed(() => props.user?.roles?.map(role => role.name).join(', ') || 'Belum ada peran')
function onPointer(event) { if (open.value && !root.value?.contains(event.target)) open.value = false }
function onKey(event) { if (event.key === 'Escape' && open.value) { open.value = false; trigger.value?.focus() } }
function logout() { open.value = false; emit('logout') }
watch(() => route.fullPath, () => { open.value = false })
onMounted(() => { document.addEventListener('pointerdown', onPointer); window.addEventListener('keydown', onKey) })
onBeforeUnmount(() => { document.removeEventListener('pointerdown', onPointer); window.removeEventListener('keydown', onKey) })
</script>
<template>
  <div ref="root" class="account-menu">
    <button ref="trigger" class="account-trigger" type="button" aria-haspopup="menu" :aria-expanded="open" :title="user?.email" @click="open = !open">
      <span class="topbar-avatar" aria-hidden="true">{{ initial }}</span>
      <span class="topbar-user">{{ user?.email || 'Memuat akun...' }}</span>
      <ChevronDown class="account-chevron" :class="{ flipped: open }" :size="16" aria-hidden="true" />
    </button>
    <div v-if="open" class="account-popover" role="menu" aria-label="Menu pengguna">
      <div class="account-popover-head"><strong>{{ user?.email || 'Akun' }}</strong><small>{{ roles }}</small></div>
      <RouterLink to="/account" role="menuitem" class="account-item"><ShieldCheck :size="17" aria-hidden="true" />Keamanan Akun</RouterLink>
      <button type="button" role="menuitem" class="account-item account-logout" @click="logout"><LogOut :size="17" aria-hidden="true" />Keluar</button>
    </div>
  </div>
</template>
