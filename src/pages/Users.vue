<script setup>
// Daftar dan perubahan role tetap diautorisasi oleh backend.
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { confirmAction } from '../shared/alert'
import { admin } from '../services/admin'
import { auth } from '../services/auth'
const router = useRouter()
const profile = ref(null), users = ref([]), roles = ref([]), state = ref('loading'), busy = ref(false), error = ref(''), offset = ref(0)
const selected = reactive({}), selectedPermissions = reactive({})
const permissions = ref([]), editingRole = ref(null)
async function load() {
  state.value = 'loading'; error.value = ''
  try {
    profile.value = await auth.profile()
    const canManage = profile.value.permissions.includes('role.manage')
    const [list, roleList, permissionList] = await Promise.all([admin.users(offset.value), canManage ? admin.roles() : Promise.resolve([]), canManage ? admin.permissions() : Promise.resolve([])])
    users.value = list; roles.value = roleList; permissions.value = permissionList
    for (const user of list) selected[user.id] = [...user.roles]
    for (const role of roleList) selectedPermissions[role.code] = [...role.permissions]
    state.value = 'ready'
  } catch (err) { error.value = err.message; state.value = err.status === 403 ? 'denied' : 'error' }
}
async function save(user) {
  error.value = ''
  if (!selected[user.id]?.length) { error.value = 'Pilih setidaknya satu role'; return }
  const result = await confirmAction('Ubah role pengguna?', `Role untuk ${user.email} akan diubah.`, 'Ya, simpan')
  if (!result.isConfirmed) return
  busy.value = true
  try {
    await admin.assign(user.id, selected[user.id])
    if (user.id === profile.value.id) { await router.replace('/'); return }
    await load()
  } catch (err) { error.value = err.message } finally { busy.value = false }
}
async function toggleStatus(user) {
  const next = !user.is_active
  const answer = await confirmAction(next ? 'Aktifkan akun?' : 'Nonaktifkan akun?', next ? `Akun ${user.email} dapat login kembali.` : `Sesi ${user.email} akan dicabut.`, next ? 'Ya, aktifkan' : 'Ya, nonaktifkan')
  if (!answer.isConfirmed) return
  busy.value = true; error.value = ''
  try { await admin.updateStatus(user.id, next); if (user.id === profile.value.id && !next) { await router.replace('/login'); return }; await load() }
  catch (err) { error.value = err.message } finally { busy.value = false }
}
async function savePermissions(role) {
  error.value = ''
  const answer = await confirmAction('Ubah permission role?', `Perubahan ${role.name} berlaku untuk semua pengguna dengan role ini.`, 'Ya, simpan')
  if (!answer.isConfirmed) return
  busy.value = true
  try { await admin.setPermissions(role.code, selectedPermissions[role.code]); editingRole.value = null; await load() }
  catch (err) { error.value = err.message } finally { busy.value = false }
}
onMounted(load)
</script>
<template>
  <section><p class="eyebrow">ADMINISTRASI</p><h1>Pengguna dan role</h1><p class="intro">Lihat akun dan kelola penugasan role sesuai izin Anda.</p><section class="panel"><p v-if="state === 'loading'">Memuat pengguna...</p><p v-else-if="state === 'denied'" role="alert">Anda tidak memiliki izin administrasi.</p><p v-else-if="state === 'error'" role="alert">{{ error }} <button @click="load">Coba lagi</button></p><template v-else><p v-if="error" class="auth-error" role="alert">{{ error }}</p><p v-if="!users.length">Tidak ada pengguna pada halaman ini.</p><ul v-else class="admin-users"><li v-for="user in users" :key="user.id"><div><strong>{{ user.email }}</strong><small>{{ user.is_active ? 'Aktif' : 'Tidak aktif' }} - Role: {{ user.roles.join(', ') || 'Tidak ada' }}</small><button v-if="profile.permissions.includes('user.update')" class="user-status-button" :disabled="busy" @click="toggleStatus(user)">{{ user.is_active ? 'Nonaktifkan akun' : 'Aktifkan akun' }}</button></div><form v-if="profile.permissions.includes('role.manage')" @submit.prevent="save(user)"><fieldset :disabled="busy"><legend>Role pengguna</legend><label v-for="role in roles" :key="role.code"><input v-model="selected[user.id]" type="checkbox" :value="role.code"> {{ role.name }}</label><button class="action">Simpan role</button></fieldset></form></li></ul><div class="favorite-pagination"><button v-if="offset > 0" @click="offset -= 20; load()">Sebelumnya</button><button v-if="users.length === 20" @click="offset += 20; load()">Berikutnya</button></div></template></section><section v-if="state === 'ready' && profile.permissions.includes('role.manage')" class="panel"><h2>Permission per role</h2><p v-if="error" role="alert" class="auth-error">{{ error }}</p><p>Perubahan berlaku untuk semua pengguna dengan role tersebut. Permission dasar Super Admin dilindungi.</p><div v-for="role in roles" :key="role.code" class="role-editor"><div class="role-editor-header"><strong>{{ role.name }}</strong><button @click="editingRole = editingRole === role.code ? null : role.code">{{ editingRole === role.code ? 'Tutup' : 'Ubah permission' }}</button></div><form v-if="editingRole === role.code" @submit.prevent="savePermissions(role)"><fieldset :disabled="busy"><legend>Permission {{ role.name }}</legend><label v-for="permission in permissions" :key="permission.code"><input v-model="selectedPermissions[role.code]" type="checkbox" :value="permission.code"><span>{{ permission.code }}<small>{{ permission.description }}</small></span></label><button class="action">Simpan permission</button></fieldset></form></div></section></section></template>
