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
  <div ref="root" class="account-menu relative min-w-[0]">
    <button ref="trigger" class="account-trigger" type="button" aria-haspopup="menu" :aria-expanded="open" :title="user?.email" @click="open = !open">
      <span class="topbar-avatar grid [place-items:center] [flex:none] w-[34px] h-[34px] rounded-[50%] bg-(--accent-soft) text-(--blue) text-[.85rem] font-[800]" aria-hidden="true">{{ initial }}</span>
      <span class="topbar-user">{{ user?.email || 'Memuat akun...' }}</span>
      <ChevronDown class="account-chevron" :class="{ flipped: open }" :size="16" aria-hidden="true" />
    </button>
    <div v-if="open" class="account-popover absolute z-[40] right-[0] top-[calc(100%_+_8px)] w-[min(260px,calc(100vw_-_32px))] bg-(--surface) [border:1px_solid_var(--line)] rounded-[12px] shadow-[0_14px_36px_var(--overlay)] p-[6px] font-[400]" role="menu" aria-label="Menu pengguna">
      <div class="account-popover-head grid gap-[3px] p-[10px_12px_12px] [border-bottom:1px_solid_var(--line)] mb-[6px] min-w-[0]"><strong>{{ user?.email || 'Akun' }}</strong><small>{{ roles }}</small></div>
      <RouterLink v-if="user?.permissions?.includes('account.view')" to="/account" role="menuitem" class="account-item flex items-center gap-[10px] w-full p-[10px_12px] [border:0] rounded-[8px] [background:none] text-(--ink) text-[.88rem] text-left [text-decoration:none] cursor-pointer"><ShieldCheck :size="17" aria-hidden="true" />Keamanan Akun</RouterLink>
      <button type="button" role="menuitem" class="account-item account-logout flex items-center gap-[10px] w-full p-[10px_12px] [border:0] rounded-[8px] [background:none] text-(--ink) text-[.88rem] text-left [text-decoration:none] cursor-pointer text-(--error)" @click="logout"><LogOut :size="17" aria-hidden="true" />Keluar</button>
    </div>
  </div>
</template>
