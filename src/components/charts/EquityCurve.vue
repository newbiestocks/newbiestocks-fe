<script setup>
// Grafik garis sederhana (SVG) dengan sumbu nilai, area, dan tooltip saat disorot.
// Angka sumber tetap string desimal; Number() hanya dipakai untuk posisi gambar.
import { computed, ref } from 'vue'
const props = defineProps({
  points: { type: Array, required: true },
  valueKey: { type: String, default: 'equity' },
  label: { type: String, default: 'Grafik estimasi nilai ekuitas' },
  prefix: { type: String, default: '' },
  referenceLines: { type: Array, default: () => [] },
})
// Ruang di kiri untuk label sumbu Y; ukuran viewBox tetap agar proporsi tidak terdistorsi.
const W = 600, H = 240, L = 64, R = 14, T = 14, B = 26
const hover = ref(null)
const values = computed(() => props.points.map(item => Number(item[props.valueKey])))
const scale = computed(() => {
  const v = values.value
  if (!v.length) return null
  const refs = props.referenceLines.map(line => Number(line.value)).filter(Number.isFinite)
  const min = Math.min(...v, ...refs), max = Math.max(...v, ...refs)
  // Rentang nol (semua nilai sama) diberi bantalan agar garis berada di tengah.
  const pad = max === min ? Math.abs(max || 1) * 0.05 : (max - min) * 0.08
  return { lo: min - pad, hi: max + pad }
})
const xAt = i => (values.value.length === 1 ? (L + W - R) / 2 : L + i * (W - L - R) / (values.value.length - 1))
const yAt = v => T + (scale.value.hi - v) / (scale.value.hi - scale.value.lo) * (H - T - B)
const coords = computed(() => (scale.value ? values.value.map((v, i) => [xAt(i), yAt(v)]) : []))
const line = computed(() => coords.value.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' '))
const area = computed(() => {
  if (coords.value.length < 2) return ''
  const first = coords.value[0], last = coords.value[coords.value.length - 1]
  return `${line.value} ${last[0].toFixed(1)},${H - B} ${first[0].toFixed(1)},${H - B}`
})
const fmt = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 })
const ticks = computed(() => {
  if (!scale.value) return []
  const { lo, hi } = scale.value
  return [hi, (hi + lo) / 2, lo].map(v => ({ y: yAt(v), text: `${props.prefix}${fmt.format(v)}` }))
})
function onMove(event) {
  if (!coords.value.length) return
  const box = event.currentTarget.getBoundingClientRect()
  const x = (event.clientX - box.left) / box.width * W
  let best = 0
  coords.value.forEach(([cx], i) => { if (Math.abs(cx - x) < Math.abs(coords.value[best][0] - x)) best = i })
  hover.value = best
}
// Indeks sorotan bisa usang saat data berganti, jadi dipastikan masih ada.
const active = computed(() => (hover.value === null || !props.points[hover.value] ? null : { point: props.points[hover.value], at: coords.value[hover.value] }))
</script>
<template>
  <div class="equity-chart">
    <p v-if="!points.length" class="chart-empty" role="status">Belum ada data untuk digambar.</p>
    <div v-else class="chart-frame">
      <svg :viewBox="`0 0 ${W} ${H}`" role="img" :aria-label="label" @pointermove="onMove" @pointerleave="hover = null">
        <g v-for="tick in ticks" :key="tick.y">
          <line :x1="L" :x2="W - R" :y1="tick.y" :y2="tick.y" class="chart-grid" />
          <text :x="L - 8" :y="tick.y + 4" text-anchor="end" class="chart-axis">{{ tick.text }}</text>
        </g>
        <polygon v-if="area" :points="area" class="chart-area" />
        <g v-for="reference in referenceLines" :key="reference.label"><line :x1="L" :x2="W - R" :y1="yAt(Number(reference.value))" :y2="yAt(Number(reference.value))" :class="'chart-reference chart-reference-' + (reference.kind || 'entry')" vector-effect="non-scaling-stroke" /><text :x="W - R - 3" :y="yAt(Number(reference.value)) - 4" text-anchor="end" class="chart-reference-label">{{ reference.label }} {{ prefix }}{{ fmt.format(Number(reference.value)) }}</text></g>
        <polyline :points="line" class="chart-line" vector-effect="non-scaling-stroke" />
        <circle v-if="points.length === 1" :cx="coords[0][0]" :cy="coords[0][1]" r="4" class="chart-dot" />
        <g v-if="active">
          <line :x1="active.at[0]" :x2="active.at[0]" :y1="T" :y2="H - B" class="chart-cursor" />
          <circle :cx="active.at[0]" :cy="active.at[1]" r="4.5" class="chart-dot" />
        </g>
      </svg>
      <div v-if="active" class="chart-tooltip" :style="{ left: `${active.at[0] / W * 100}%` }" role="status">
        <strong>{{ prefix }}{{ active.point[valueKey] }}</strong><span>{{ active.point.date }}</span>
      </div>
    </div>
    <div v-if="points.length" class="equity-chart-labels"><span>{{ points[0].date }}</span><span>{{ points[points.length - 1].date }} - {{ prefix }}{{ points[points.length - 1][valueKey] }}</span></div>
  </div>
</template>

<style scoped>
.chart-reference{stroke-width:1.3;stroke-dasharray:5 4}
.chart-reference-entry{stroke:#2563eb}.chart-reference-stop{stroke:#dc2626}
.chart-reference-trailing{stroke:#d97706}.chart-reference-target{stroke:#16a34a}
.chart-reference-label{font-size:9px;fill:currentColor;paint-order:stroke;stroke:var(--surface);stroke-width:3px;stroke-linejoin:round}
</style>
