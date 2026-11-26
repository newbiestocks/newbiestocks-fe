<script setup>
import { computed, onMounted, ref } from 'vue'
import { portfolio } from '../services/portfolio'
import { getCalendar } from '../services/calendar'
const accounts=ref([]),selected=ref(''),rows=ref([]),allRows=ref([]),state=ref('loading'),error=ref(''),offset=ref(0),pageSize=20
const calendarRows=ref([]),calendarState=ref('loading'),calendarError=ref('')
const pageTotal=computed(()=>rows.value.reduce((sum,row)=>sum+Number(row.amount||0),0))
async function load(){state.value='loading';error.value='';try{if(!accounts.value.length)accounts.value=await portfolio.list(0);if(!selected.value&&accounts.value.length)selected.value=String(accounts.value[0].id);allRows.value=selected.value?await portfolio.cashEntries(Number(selected.value),offset.value):[];rows.value=allRows.value.filter(x=>x.direction==='DIVIDEND');state.value='ready'}catch(e){error.value=e.message;state.value=e.status===403?'denied':'error'}}
function money(v){const n=Number(v);return v==null||v===''||!Number.isFinite(n)?'—':'Rp '+new Intl.NumberFormat('id-ID').format(n)}
function time(v){if(!v)return '—';const date=new Date(v);return Number.isNaN(date.getTime())?'—':new Intl.DateTimeFormat('id-ID',{dateStyle:'medium',timeZone:'Asia/Jakarta'}).format(date)}
function isDividendEvent(item){return /dividen|dividend|cum div|ex div/i.test(String(item.title||''))}
function safeLink(value){try{const url=new URL(value);return ['http:','https:'].includes(url.protocol)&&!url.username&&!url.password?url.href:''}catch{return ''}}
async function loadCalendar(){
  calendarState.value='loading';calendarError.value=''
  try{const result=await getCalendar({},0,100);calendarRows.value=(result.data||[]).filter(isDividendEvent);calendarState.value='ready'}
  catch(e){calendarError.value=e.message||'Kalender dividen tidak dapat dimuat.';calendarState.value=e.status===403?'denied':'error'}
}
onMounted(()=>{load();loadCalendar()})
</script>
<template><section><header class="page-heading"><div><p class="eyebrow">PENDAPATAN INVESTASI</p><h1>Dividen & Pendapatan</h1><p class="intro">Rekap dividen tunai yang dicatat manual pada ledger portofolio. Bukan estimasi dividen yang belum dibayarkan.</p></div></header><section class="panel"><h2>Portofolio</h2><label>Pilih portofolio<select v-model="selected" @change="offset=0;load()"><option value="">Pilih portofolio</option><option v-for="a in accounts" :key="a.id" :value="String(a.id)">{{a.name}}</option></select></label><p v-if="state==='loading'">Memuat pendapatan...</p><p v-else-if="state==='denied'" role="alert">Tidak memiliki izin melihat portofolio.</p><p v-else-if="state==='error'" role="alert">{{error}} <button @click="load">Coba lagi</button></p><p v-else-if="!rows.length">Belum ada dividen yang dicatat. Dividen dapat dicatat melalui mutasi kas pada menu Portofolio dengan menyertakan referensi bukti pembayaran.</p><div v-else>
<div class="dividend-summary"><article><span>Catatan dividen pada halaman</span><strong>{{rows.length}}</strong></article><article><span>Total dividen pada halaman</span><strong>{{money(pageTotal)}}</strong></article></div>
<div class="market-table-wrap"><table><thead><tr><th>Tanggal</th><th>Jenis</th><th>Jumlah</th><th>Catatan bukti</th></tr></thead><tbody><tr v-for="r in rows" :key="r.id"><td>{{time(r.created_at)}}</td><td>Dividen tunai</td><td>{{money(r.amount)}}</td><td>{{r.note||'—'}}</td></tr></tbody></table></div>
</div>
<div class="favorite-pagination"><button v-if="offset>0" @click="offset=Math.max(0,offset-pageSize);load()">Sebelumnya</button><button v-if="allRows.length===pageSize" @click="offset+=pageSize;load()">Berikutnya</button></div></section>
<section class="panel">
<h2>Pengumuman dividen dari kalender impor</h2>
<p class="dividend-note">Bagian ini menampilkan peristiwa dividen yang ditemukan pada 90 hari ke depan di kalender perusahaan yang sudah diimpor. Periksa tautan sumber untuk tanggal cum, ex, pencatatan, dan pembayaran; informasi yang tidak tersedia tidak akan diperkirakan.</p>
<p v-if="calendarState==='loading'">Memuat kalender dividen...</p>
<p v-else-if="calendarState==='denied'" role="alert">Tidak memiliki izin melihat kalender perusahaan.</p>
<p v-else-if="calendarState==='error'" role="alert">{{calendarError}} <button type="button" @click="loadCalendar">Coba lagi</button></p>
<p v-else-if="!calendarRows.length">Belum ada peristiwa dividen pada 100 entri kalender terbaru. Periksa sumber resmi BEI untuk pembaruan.</p>
<div v-else class="market-table-wrap"><table><thead><tr><th>Tanggal</th><th>Peristiwa</th><th>Sumber</th><th>Diimpor</th></tr></thead><tbody>
<tr v-for="item in calendarRows" :key="item.id"><td>{{time(item.scheduled_at)}}</td><td>{{item.title}}</td><td><a v-if="safeLink(item.source_url)" :href="safeLink(item.source_url)" target="_blank" rel="noopener noreferrer">{{item.source||'Buka sumber'}} ↗</a><span v-else>{{item.source||'—'}}</span></td><td>{{time(item.fetched_at)}}</td></tr>
</tbody></table></div>
<a class="dividend-source" href="https://www.idx.co.id/id/perusahaan-tercatat/aksi-korporasi" target="_blank" rel="noopener noreferrer">Periksa aksi korporasi di situs resmi BEI ↗</a>
</section>
</section></template>
<style scoped>
.dividend-summary{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:12px 0}
.dividend-summary article{padding:11px;border:1px solid var(--line);border-radius:9px;background:var(--app-bg)}
.dividend-summary span{display:block;color:var(--muted);font-size:.7rem}
.dividend-summary strong{display:block;margin-top:5px;font-size:1rem;font-variant-numeric:tabular-nums}
.dividend-note{color:var(--muted);font-size:.76rem;line-height:1.5}
.dividend-source{display:inline-block;margin-top:12px;color:var(--blue);font-size:.76rem;font-weight:700;text-decoration:none}
@media(max-width:600px){.dividend-summary{grid-template-columns:1fr}}
</style>