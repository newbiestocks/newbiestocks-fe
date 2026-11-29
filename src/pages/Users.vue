<script setup>
import GlobalNotification from '../components/GlobalNotification.vue'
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
const issuerClassifications = ref([]), classificationNotes = reactive({}), classificationOffset = ref(0)
async function load() {
  state.value = 'loading'; error.value = ''
  try {
    profile.value = await auth.profile()
    const canManage = profile.value.permissions.includes('role.manage')
    const canReviewIssuer = profile.value.permissions.includes('issuer.classification.manage')
    const [list, roleList, permissionList, classificationList] = await Promise.all([
      profile.value.permissions.includes('user.view') ? admin.users(offset.value) : Promise.resolve([]),
      canManage ? admin.roles() : Promise.resolve([]),
      canManage ? admin.permissions() : Promise.resolve([]),
      canReviewIssuer ? admin.issuerClassifications('pending', classificationOffset.value) : Promise.resolve([]),
    ])
    users.value = list; roles.value = roleList; permissions.value = permissionList
    issuerClassifications.value = classificationList
    for (const item of classificationList) classificationNotes[item.id] ||= ''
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
async function reviewIssuerClassification(item, status) {
  const note = (classificationNotes[item.id] || '').trim()
  if (note.length < 5) { error.value = 'Catatan review minimal 5 karakter'; return }
  const answer = await confirmAction(
    status === 'approved' ? 'Setujui klasifikasi sektor?' : 'Tolak klasifikasi sektor?',
    `${item.symbol} — ${item.sector_code} ${item.sector_name}. Keputusan review dicatat permanen.`,
    status === 'approved' ? 'Ya, setujui' : 'Ya, tolak',
  )
  if (!answer.isConfirmed) return
  busy.value = true; error.value = ''
  try {
    await admin.reviewIssuerClassification(item.id, status, note)
    classificationNotes[item.id] = ''
    await load()
  } catch (err) { error.value = err.message } finally { busy.value = false }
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
  <section class="market-data-page min-w-0">
    <header class="page-heading">
      <div>
        <p class="eyebrow">ADMINISTRASI</p>
        <h1>Pengguna dan role</h1>
        <p class="intro">Lihat akun dan kelola penugasan role sesuai izin Anda.</p>
      </div>
    </header>
    <GlobalNotification /><section class="panel bg-(--surface) [border:1px_solid_var(--line)] rounded-[14px] p-[22px] m-[20px_0] max-w-[960px]"><p v-if="state === 'loading'">Memuat pengguna...</p><p v-else-if="state === 'denied'" role="alert">Anda tidak memiliki izin administrasi.</p><p v-else-if="state === 'error'" role="alert">{{ error }} <BaseButton @click="load">Coba lagi</BaseButton></p><template v-else><p v-if="error" class="auth-error" role="alert">{{ error }}</p><p v-if="!profile.permissions.includes('user.view')">Akses daftar pengguna tidak tersedia untuk permission Anda.</p><p v-else-if="!users.length">Tidak ada pengguna pada halaman ini.</p><ul v-else class="admin-users [list-style:none] m-[0] p-[0]"><li v-for="user in users" :key="user.id"><div><strong>{{ user.email }}</strong><small>{{ user.is_active ? 'Aktif' : 'Tidak aktif' }} - Role: {{ user.roles.join(', ') || 'Tidak ada' }}</small><BaseButton v-if="profile.permissions.includes('user.update')" class="user-status-button [justify-self:start]" :disabled="busy" @click="toggleStatus(user)">{{ user.is_active ? 'Nonaktifkan akun' : 'Aktifkan akun' }}</BaseButton></div><form v-if="profile.permissions.includes('role.manage')" @submit.prevent="save(user)"><fieldset :disabled="busy"><legend>Role pengguna</legend><label v-for="role in roles" :key="role.code"><input v-model="selected[user.id]" type="checkbox" :value="role.code"> {{ role.name }}</label><BaseButton variant="primary" class="action">Simpan role</BaseButton></fieldset></form></li></ul><div class="favorite-pagination flex gap-[12px]"><BaseButton v-if="offset > 0" @click="offset -= 20; load()">Sebelumnya</BaseButton><BaseButton v-if="users.length === 20" @click="offset += 20; load()">Berikutnya</BaseButton></div></template></section><section v-if="state === 'ready' && profile.permissions.includes('role.manage')" class="panel bg-(--surface) [border:1px_solid_var(--line)] rounded-[14px] p-[22px] m-[20px_0] max-w-[960px]"><h2>Permission per role</h2><p v-if="error" role="alert" class="auth-error">{{ error }}</p><p>Perubahan berlaku untuk semua pengguna dengan role tersebut. Permission dasar Super Admin dilindungi.</p><div v-for="role in roles" :key="role.code" class="role-editor [border-top:1px_solid_var(--line)] p-[16px_0]"><div class="role-editor-header flex justify-between gap-[12px] items-center"><strong>{{ role.name }}</strong><BaseButton @click="editingRole = editingRole === role.code ? null : role.code">{{ editingRole === role.code ? 'Tutup' : 'Ubah permission' }}</BaseButton></div><form v-if="editingRole === role.code" @submit.prevent="savePermissions(role)"><fieldset :disabled="busy"><legend>Permission {{ role.name }}</legend><label v-for="permission in permissions" :key="permission.code"><input v-model="selectedPermissions[role.code]" type="checkbox" :value="permission.code"><span>{{ permission.code }}<small>{{ permission.description }}</small></span></label><BaseButton variant="primary" class="action">Simpan permission</BaseButton></fieldset></form></div></section>
    <section v-if="state === 'ready' && profile.permissions.includes('issuer.classification.manage')" class="panel bg-(--surface) [border:1px_solid_var(--line)] rounded-[14px] p-[22px] m-[20px_0] max-w-[960px]">
      <h2>Review klasifikasi sektor issuer (IDX-IC)</h2>
      <p>Hanya evidence resmi yang boleh disetujui. Periksa issuer, sektor, masa berlaku, URL sumber, dan evidence sebelum memberi keputusan. Tidak ada klasifikasi otomatis dari ticker atau entry point XBRL.</p>
      <p v-if="!issuerClassifications.length">Tidak ada klasifikasi pending pada halaman ini.</p>
      <article v-for="item in issuerClassifications" :key="item.id" class="role-editor [border-top:1px_solid_var(--line)] p-[16px_0]">
        <strong>{{ item.symbol }} — {{ item.sector_code }} {{ item.sector_name }}</strong>
        <small>Efektif: {{ item.effective_from }} sampai {{ item.effective_to || 'seterusnya' }} · Available: {{ item.available_at }}</small>
        <small>Evidence: {{ item.evidence_ref }}</small>
        <a :href="item.source_url" target="_blank" rel="noopener noreferrer">Buka sumber resmi</a>
        <label>Catatan review<BaseInput multiline v-model="classificationNotes[item.id]" rows="2" maxlength="500" minlength="5" required :disabled="busy"></BaseInput></label>
        <div class="role-editor-header flex justify-between gap-[12px] items-center">
          <BaseButton :disabled="busy" @click="reviewIssuerClassification(item, 'approved')">Approve</BaseButton>
          <BaseButton :disabled="busy" @click="reviewIssuerClassification(item, 'rejected')">Reject</BaseButton>
        </div>
      </article>
      <div class="favorite-pagination flex gap-[12px]">
        <BaseButton v-if="classificationOffset > 0" :disabled="busy" @click="classificationOffset -= 20; load()">Sebelumnya</BaseButton>
        <BaseButton v-if="issuerClassifications.length === 20" :disabled="busy" @click="classificationOffset += 20; load()">Berikutnya</BaseButton>
      </div>
    </section>
  </section></template>
