<script setup>
import GlobalNotification from '../components/GlobalNotification.vue'
import BasePagination from '../components/BasePagination.vue'
import BaseSelect from '../components/BaseSelect.vue'
// Daftar dan perubahan role tetap diautorisasi oleh backend.
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { confirmAction } from '../shared/alert'
import { admin } from '../services/admin'
import { useSessionStore } from '../stores/session'
import { invalidatePage } from '../shared/pageCache'
const router = useRouter()
const session = useSessionStore()
const profile = ref(null), users = ref([]), roles = ref([]), state = ref('loading'), busy = ref(false), error = ref(''), offset = ref(0)
const selected = reactive({}), selectedPermissions = reactive({})
const permissions = ref([]), editingRole = ref(null)
const roleOrder = { super_admin: 0, admin: 1, analyst: 2, user: 3 }
async function load() {
  state.value = 'loading'; error.value = ''
  try {
    profile.value = await session.loadProfile(true)
    const canManage = profile.value.permissions.includes('role.manage')
    const [list, roleList, permissionList] = await Promise.all([
      profile.value.permissions.includes('user.view') ? admin.users(offset.value) : Promise.resolve([]),
      canManage ? admin.roles() : Promise.resolve([]),
      canManage ? admin.permissions() : Promise.resolve([]),
    ])
    users.value = list
    roles.value = [...roleList].sort((a, b) => (roleOrder[a.code] ?? 4) - (roleOrder[b.code] ?? 4) || a.name.localeCompare(b.name, 'id'))
    permissions.value = permissionList
    for (const user of list) selected[user.id] = user.roles.length === 1 ? user.roles[0] : ''
    for (const role of roleList) selectedPermissions[role.code] = [...role.permissions]
    state.value = 'ready'
  } catch (err) { error.value = err.message; state.value = err.status === 403 ? 'denied' : 'error' }
}
async function save(user) {
  if (busy.value || selected[user.id] === user.roles[0] && user.roles.length === 1) return
  error.value = ''
  const role = selected[user.id]
  if (!roles.value.some(item => item.code === role)) { error.value = 'Pilih satu role untuk pengguna'; return }
  busy.value = true
  try {
    const result = await confirmAction('Ubah role pengguna?', `Role untuk ${user.email} akan diubah menjadi ${roleName(role)}.`, 'Ya, simpan')
    if (!result.isConfirmed) return
    await admin.assign(user.id, [role])
    if (user.id === profile.value.id) { await session.loadProfile(true); await router.replace('/'); return }
    await load()
  } catch (err) { error.value = err.message } finally { busy.value = false }
}
function roleName(code) {
  return roles.value.find(role => role.code === code)?.name || ({ user: 'User', analyst: 'Analyst', admin: 'Admin', super_admin: 'Super Admin' })[code] || code || 'Belum ditetapkan'
}
async function refresh() {
  if (busy.value || state.value === 'loading') return
  invalidatePage('/users')
  await load()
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
  <section class="market-data-page administration-page min-w-0">
    <header class="page-heading">
      <div>
        <p class="eyebrow">ADMINISTRASI</p>
        <h1>Pengguna dan role</h1>
        <p class="intro">Lihat akun dan kelola penugasan role sesuai izin Anda.</p>
      </div>
      <BaseButton variant="primary" type="button" :disabled="busy || state === 'loading'" @click="refresh">{{ state === 'loading' ? 'Memuat...' : 'Perbarui' }}</BaseButton>
    </header>
    <GlobalNotification />
    <section class="panel min-w-0" aria-labelledby="users-title">
      <div class="market-panel-heading">
        <p class="eyebrow">AKUN PENGGUNA</p>
        <h2 id="users-title">Daftar pengguna</h2>
        <p class="intro">Setiap akun memiliki satu role. Hak akses mengikuti permission pada role tersebut.</p>
      </div>
      <p v-if="state === 'loading'" role="status">Memuat pengguna...</p>
      <p v-else-if="state === 'denied'" role="alert">Anda tidak memiliki izin administrasi.</p>
      <p v-else-if="state === 'error'" role="alert">{{ error }} <BaseButton @click="load">Coba lagi</BaseButton></p>
      <template v-else>
        <p v-if="error" class="auth-error" role="alert">{{ error }}</p>
        <p v-if="!profile.permissions.includes('user.view')">Akses daftar pengguna tidak tersedia untuk permission Anda.</p>
        <p v-else-if="!users.length">Tidak ada pengguna pada halaman ini.</p>
        <div v-else class="market-table-wrap" role="region" aria-label="Daftar pengguna" tabindex="0">
          <table>
            <thead>
              <tr>
                <th scope="col">Pengguna</th>
                <th scope="col">Status</th>
                <th scope="col">Role</th>
                <th v-if="profile.permissions.includes('role.manage') || profile.permissions.includes('user.update')" scope="col" class="text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="user in users" :key="user.id">
                <td><strong>{{ user.email }}</strong></td>
                <td>{{ user.is_active ? 'Aktif' : 'Tidak aktif' }}</td>
                <td>{{ user.roles.length === 1 ? roleName(user.roles[0]) : 'Perlu penetapan role' }}</td>
                <td v-if="profile.permissions.includes('role.manage') || profile.permissions.includes('user.update')" class="text-right">
                  <div class="flex flex-wrap items-center justify-end gap-3">
                  <form v-if="profile.permissions.includes('role.manage')" @submit.prevent="save(user)">
                    <fieldset class="admin-role-options" :disabled="busy">
                      <legend class="sr-only">Role untuk {{ user.email }}</legend>
                      <BaseSelect v-model="selected[user.id]" :options="roles.map(role => ({ value: role.code, label: role.name }))" placeholder="Pilih satu role" :searchable="false" required :disabled="busy" :aria-label="'Role untuk ' + user.email" />
                      <small v-if="user.roles.length > 1">Akun lama memiliki beberapa role. Pilih satu role untuk menggantikannya.</small>
                      <BaseButton variant="primary" type="submit" :disabled="busy || !selected[user.id] || (user.roles.length === 1 && selected[user.id] === user.roles[0])">Simpan</BaseButton>
                    </fieldset>
                  </form>
                  <BaseButton v-if="profile.permissions.includes('user.update')" type="button" :disabled="busy" @click="toggleStatus(user)">{{ user.is_active ? 'Nonaktifkan akun' : 'Aktifkan akun' }}</BaseButton>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <BasePagination v-if="profile.permissions.includes('user.view') && (users.length || offset)" :offset="offset" :page-size="20" :has-more="users.length === 20" :disabled="busy" label="Halaman pengguna" @change="offset = $event; load()" />
      </template>
    </section>
    <section v-if="state === 'ready' && profile.permissions.includes('role.manage')" class="panel min-w-0" aria-labelledby="role-permissions-title">
      <div class="market-panel-heading">
        <p class="eyebrow">HAK AKSES</p>
        <h2 id="role-permissions-title">Permission per role</h2>
        <p class="intro">Perubahan berlaku untuk semua pengguna dengan role tersebut. Permission dasar Super Admin dilindungi.</p>
      </div>
      <p v-if="!roles.length">Belum ada role yang tersedia.</p>
      <article v-for="role in roles" :key="role.code" class="role-editor">
        <div class="role-editor-header">
          <div><strong>{{ role.name }}</strong><small>{{ role.permissions.length }} permission</small></div>
          <BaseButton type="button" :disabled="busy" :aria-expanded="editingRole === role.code" :aria-controls="'role-permissions-' + role.code" @click="editingRole = editingRole === role.code ? null : role.code">{{ editingRole === role.code ? 'Tutup' : 'Ubah permission' }}</BaseButton>
        </div>
        <form v-if="editingRole === role.code" :id="'role-permissions-' + role.code" @submit.prevent="savePermissions(role)">
          <fieldset :disabled="busy">
            <legend>Permission {{ role.name }}</legend>
            <label v-for="permission in permissions" :key="permission.code"><input v-model="selectedPermissions[role.code]" type="checkbox" :value="permission.code"><span>{{ permission.code }}<small>{{ permission.description }}</small></span></label>
          </fieldset>
          <div class="admin-form-actions"><BaseButton variant="primary" type="submit" :disabled="busy">Simpan permission</BaseButton></div>
        </form>
      </article>
    </section>

  </section>
</template>
