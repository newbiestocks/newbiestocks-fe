<script setup>
import { onMounted, reactive, ref } from 'vue'
import { portfolio } from '../services/portfolio'

const accounts = ref([])
const selected = ref('')
const rows = ref([])
const state = ref('loading')
const error = ref('')
const offset = ref(0)
const activeId = ref(null)
const saving = ref(false)
const deleting = ref(false)
const tagsInput = ref('')
const draft = reactive({ thesis: '', setup: '', execution_notes: '', emotion: '', lesson: '' })

async function load() {
  state.value = 'loading'
  error.value = ''
  try {
    if (!accounts.value.length) accounts.value = await portfolio.list(0)
    if (!selected.value && accounts.value.length) selected.value = String(accounts.value[0].id)
    rows.value = selected.value ? await portfolio.journalEntries(Number(selected.value), offset.value) : []
    state.value = 'ready'
  } catch (e) {
    error.value = e.message || 'Jurnal tidak dapat dimuat.'
    state.value = e.status === 403 ? 'denied' : 'error'
  }
}

function edit(row) {
  activeId.value = row.id
  draft.thesis = row.thesis || ''
  draft.setup = row.setup || ''
  draft.execution_notes = row.execution_notes || ''
  draft.emotion = row.emotion || ''
  draft.lesson = row.lesson || ''
  tagsInput.value = Array.isArray(row.tags) ? row.tags.join(', ') : ''
}

function cancelEdit() {
  activeId.value = null
  tagsInput.value = ''
  Object.assign(draft, { thesis: '', setup: '', execution_notes: '', emotion: '', lesson: '' })
}

async function save(row) {
  if (!selected.value) return
  saving.value = true
  error.value = ''
  try {
    const tags = [...new Set(tagsInput.value.split(',').map(tag => tag.trim().toLowerCase()).filter(Boolean))]
    if (tags.length > 10 || tags.some(tag => tag.length > 30)) {
      throw new Error('Maksimal 10 tag, masing-masing maksimal 30 karakter.')
    }
    await portfolio.saveJournalEntry(Number(selected.value), row.id, { ...draft, tags })
    cancelEdit()
    await load()
  } catch (e) {
    error.value = e.message || 'Catatan jurnal gagal disimpan.'
  } finally {
    saving.value = false
  }
}

async function remove(row) {
  if (!selected.value || !row.journal_id) return
  if (!window.confirm('Hapus catatan jurnal untuk transaksi ini? Riwayat transaksi tidak akan dihapus.')) return
  deleting.value = true
  error.value = ''
  try {
    await portfolio.deleteJournalEntry(Number(selected.value), row.id)
    cancelEdit()
    await load()
  } catch (e) {
    error.value = e.message || 'Catatan jurnal gagal dihapus.'
  } finally {
    deleting.value = false
  }
}

function money(v) {
  if (v == null || v === '') return '—'
  return 'Rp ' + new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(Number(v))
}
function time(v) {
  if (!v) return '—'
  const date = new Date(v)
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(date) + ' WIB'
}
async function change() {
  offset.value = 0
  cancelEdit()
  await load()
}
onMounted(load)
</script>

<template>
  <section class="journal-page">
    <header class="page-heading">
      <div>
        <p class="eyebrow">EVALUASI TRANSAKSI</p>
        <h1>Trading Journal</h1>
        <p class="intro">Catat alasan transaksi, setup, kondisi emosi, dan evaluasi setelah transaksi. Semua catatan tersimpan di portofolio akun Anda; tidak terhubung ke broker.</p>
      </div>
    </header>

    <section class="panel">
      <div class="journal-toolbar">
        <label>Portofolio
          <select v-model="selected" @change="change">
            <option value="">Pilih portofolio</option>
            <option v-for="a in accounts" :key="a.id" :value="String(a.id)">{{ a.name }}</option>
          </select>
        </label>
        <p class="journal-hint">Catatan melekat pada transaksi dan dapat diperbarui kapan saja.</p>
      </div>
      <p v-if="error" class="journal-error" role="alert">{{ error }}</p>
      <p v-if="state === 'loading'">Memuat jurnal...</p>
      <p v-else-if="state === 'denied'" role="alert">Tidak memiliki izin melihat transaksi portofolio.</p>
      <p v-else-if="state === 'error'" role="alert">{{ error }} <button type="button" @click="load">Coba lagi</button></p>
      <p v-else-if="!rows.length">Belum ada transaksi pada portofolio ini. Catat transaksi BUY/SELL melalui menu Portofolio, lalu tambahkan evaluasinya di sini.</p>
      <div v-else class="market-table-wrap">
        <table>
          <thead><tr><th>Waktu</th><th>Emiten</th><th>Sisi</th><th>Jumlah</th><th>Harga</th><th>Biaya</th><th>Nilai</th><th>Jurnal</th></tr></thead>
          <tbody>
            <template v-for="r in rows" :key="r.id">
              <tr>
                <td>{{ time(r.created_at) }}</td>
                <td><strong>{{ r.symbol }}</strong></td>
                <td><span :class="r.side === 'BUY' ? 'journal-buy' : 'journal-sell'">{{ r.side }}</span></td>
                <td>{{ r.quantity }}</td>
                <td>{{ money(r.price) }}</td>
                <td>{{ money(r.fee) }}</td>
                <td>{{ money(r.gross ?? Number(r.quantity) * Number(r.price)) }}</td>
                <td><button type="button" @click="activeId === r.id ? cancelEdit() : edit(r)">{{ r.journal_id ? 'Edit catatan' : 'Tulis catatan' }}</button></td>
              </tr>
              <tr v-if="activeId === r.id" class="journal-editor-row">
                <td colspan="8">
                  <form class="journal-editor" @submit.prevent="save(r)">
                    <div class="journal-editor-heading"><strong>{{ r.symbol }} · {{ r.side }} · {{ time(r.created_at) }}</strong><span>Catatan pribadi</span></div>
                    <div class="journal-fields">
                      <label>Thesis / alasan transaksi<textarea v-model="draft.thesis" rows="2" maxlength="2000" placeholder="Mengapa transaksi ini dilakukan?"></textarea></label>
                      <label>Setup strategi<input v-model="draft.setup" maxlength="120" placeholder="Contoh: breakout, pullback, value"></label>
                      <label>Catatan eksekusi<textarea v-model="draft.execution_notes" rows="2" maxlength="2000" placeholder="Kondisi entry/exit, slippage, disiplin eksekusi..."></textarea></label>
                      <label>Kondisi emosi<input v-model="draft.emotion" maxlength="120" placeholder="Contoh: tenang, FOMO, ragu"></label>
                      <label>Pelajaran / evaluasi<textarea v-model="draft.lesson" rows="2" maxlength="2000" placeholder="Apa yang berjalan baik dan apa yang perlu diperbaiki?"></textarea></label>
                      <label>Tag (pisahkan dengan koma)<input v-model="tagsInput" maxlength="320" placeholder="swing, breakout, risk-management"></label>
                    </div>
                    <div class="journal-actions">
                      <button class="action" type="submit" :disabled="saving || deleting">{{ saving ? 'Menyimpan...' : 'Simpan catatan' }}</button>
                      <button type="button" :disabled="saving || deleting" @click="cancelEdit">Batal</button>
                      <button v-if="r.journal_id" type="button" class="journal-delete" :disabled="saving || deleting" @click="remove(r)">{{ deleting ? 'Menghapus...' : 'Hapus catatan' }}</button>
                    </div>
                  </form>
                </td>
              </tr>
              <tr v-else-if="r.journal_id" class="journal-summary-row">
                <td colspan="8">
                  <span v-if="r.setup" class="journal-tag">{{ r.setup }}</span>
                  <span v-for="tag in (r.tags || [])" :key="tag" class="journal-tag">{{ tag }}</span>
                  <span v-if="r.thesis" class="journal-summary-text">{{ r.thesis }}</span>
                  <span v-else class="journal-summary-text">Catatan tersimpan</span>
                </td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>
      <div class="favorite-pagination">
        <button v-if="offset > 0" type="button" @click="offset = Math.max(0, offset - 20); load()">Sebelumnya</button>
        <button v-if="rows.length === 20" type="button" @click="offset += 20; load()">Berikutnya</button>
      </div>
    </section>
  </section>
</template>

<style scoped>
.journal-toolbar{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-bottom:14px}
.journal-toolbar label{display:grid;gap:6px;min-width:min(100%,260px);color:var(--muted);font-size:.78rem;font-weight:650}
.journal-toolbar select,.journal-fields input,.journal-fields textarea{width:100%;min-height:38px;padding:9px 10px;border:1px solid var(--line);border-radius:8px;background:var(--surface);color:var(--ink);font:inherit}
.journal-hint,.journal-summary-text{color:var(--muted);font-size:.76rem}
.journal-error{color:var(--error)}
.journal-buy{color:var(--success);font-weight:750}.journal-sell{color:var(--error);font-weight:750}
.journal-editor-row>td{padding:0!important;background:var(--app-bg)}
.journal-editor{padding:16px;border:1px solid var(--line);border-radius:10px}
.journal-editor-heading{display:flex;justify-content:space-between;gap:12px;margin-bottom:12px}
.journal-editor-heading span{color:var(--muted);font-size:.75rem}
.journal-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.journal-fields label{display:grid;gap:6px;color:var(--muted);font-size:.76rem;font-weight:650}
.journal-fields textarea{resize:vertical;min-height:72px}
.journal-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}
.journal-delete{color:var(--error)}
.journal-tag{display:inline-flex;margin:2px 5px 2px 0;padding:3px 7px;border:1px solid var(--line);border-radius:99px;color:var(--muted);font-size:.68rem}
.journal-summary-row td{padding-top:5px!important}
@media(max-width:700px){.journal-fields{grid-template-columns:1fr}.journal-editor-heading{flex-direction:column}}
</style>
