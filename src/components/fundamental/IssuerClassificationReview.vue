<script setup>
import { onMounted, reactive, ref } from 'vue'
import BasePagination from '../BasePagination.vue'
import { confirmAction } from '../../shared/alert'
import { admin } from '../../services/admin'
const issuerClassifications = ref([]), classificationNotes = reactive({}), classificationOffset = ref(0)
const state = ref('loading'), busy = ref(false), error = ref('')
async function load() {
  state.value = 'loading'; error.value = ''
  try {
    issuerClassifications.value = await admin.issuerClassifications('pending', classificationOffset.value)
    for (const item of issuerClassifications.value) classificationNotes[item.id] ||= ''
    state.value = 'ready'
  } catch (err) { error.value = err.message; state.value = err.status === 403 ? 'denied' : 'error' }
}
function safeLink(value) {
  try { const url = new URL(value); return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : '' } catch { return '' }
}
async function reviewIssuerClassification(item, status) {
  if (busy.value) return
  const note = (classificationNotes[item.id] || '').trim()
  if (note.length < 5) { error.value = 'Catatan review minimal 5 karakter'; return }
  busy.value = true; error.value = ''
  try {
    const answer = await confirmAction(
      status === 'approved' ? 'Setujui klasifikasi sektor?' : 'Tolak klasifikasi sektor?',
      `${item.symbol} - ${item.sector_code} ${item.sector_name}. Keputusan review dicatat permanen.`,
      status === 'approved' ? 'Ya, setujui' : 'Ya, tolak',
    )
    if (!answer.isConfirmed) return
    await admin.reviewIssuerClassification(item.id, status, note)
    classificationNotes[item.id] = ''
    await load()
  } catch (err) { error.value = err.message } finally { busy.value = false }
}
onMounted(load)
</script>
<template>
    <section class="panel min-w-0 bg-(--surface) [border:1px_solid_var(--line)]" aria-labelledby="issuer-review-title">
      <div class="market-panel-heading">
        <p class="eyebrow">KLASIFIKASI SEKTOR</p>
        <h2 id="issuer-review-title">Review klasifikasi emiten (IDX-IC)</h2>
        <p class="intro">Periksa emiten, sektor, masa berlaku, dan bukti dari sumber resmi sebelum memberi keputusan.</p>
      </div>
      <p v-if="state === 'loading'" role="status">Memuat klasifikasi sektor...</p>
      <p v-else-if="state === 'denied'" role="alert">Anda tidak memiliki izin review klasifikasi sektor.</p>
      <p v-else-if="state === 'error'" role="alert">{{ error }} <BaseButton type="button" @click="load">Coba lagi</BaseButton></p>
      <template v-else>
      <p v-if="error" role="alert">{{ error }}</p>
      <p v-if="!issuerClassifications.length">Tidak ada klasifikasi pending pada halaman ini.</p>
      <article v-for="item in issuerClassifications" :key="item.id" class="role-editor">
        <div class="market-panel-heading">
          <strong>{{ item.symbol }} &mdash; {{ item.sector_code }} {{ item.sector_name }}</strong>
          <small>Efektif: {{ item.effective_from }} sampai {{ item.effective_to || 'seterusnya' }} &middot; Available: {{ item.available_at }}</small>
          <small>Evidence: {{ item.evidence_ref }}</small>
          <a v-if="safeLink(item.source_url)" :href="safeLink(item.source_url)" target="_blank" rel="noopener noreferrer">Buka sumber resmi</a>
        </div>
        <label class="admin-review-note">Catatan review<BaseInput multiline v-model="classificationNotes[item.id]" rows="2" maxlength="500" minlength="5" required :disabled="busy" /></label>
        <div class="admin-form-actions">
          <BaseButton variant="primary" :disabled="busy" @click="reviewIssuerClassification(item, 'approved')">Setujui</BaseButton>
          <BaseButton :disabled="busy" @click="reviewIssuerClassification(item, 'rejected')">Tolak</BaseButton>
        </div>
      </article>
      <BasePagination v-if="issuerClassifications.length || classificationOffset" :offset="classificationOffset" :page-size="20" :has-more="issuerClassifications.length === 20" :disabled="busy" label="Halaman review klasifikasi" @change="classificationOffset = $event; load()" />
      </template>
    </section>
</template>
