<script setup>
import { hasReachedEnd } from './scroll'
defineProps({
  items: { type: Array, default: () => [] },
  activeSymbol: { type: String, default: '' },
  hasMore: { type: Boolean, default: false },
  loadingMore: { type: Boolean, default: false },
})
const emit = defineEmits(['select', 'load-more'])

function onScroll(event) {
  const track = event.currentTarget
  if (hasReachedEnd(track)) emit('load-more')
}

function linePoints(points) {
  const values = points.map(point => Number(point.close_price)).filter(Number.isFinite)
  if (!values.length) return ''
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min
  return values.map((value, index) => {
    const x = values.length === 1 ? 50 : index / (values.length - 1) * 100
    const y = span ? 27 - ((value - min) / span) * 20 : 17
    return `${x.toFixed(1)},${y.toFixed(1)}`
  }).join(' ')
}
function price(value) {
  if (value == null || !Number.isFinite(Number(value))) return '—'
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(Number(value))
}
function change(value) {
  if (value == null || !Number.isFinite(Number(value))) return '—'
  const n = Number(value)
  return `${n > 0 ? '+' : ''}${n.toFixed(2)}%`
}
</script>

<template>
  <section data-v-ui-c3f5ffc3 class="stock-ticker min-w-[0] w-full overflow-hidden" aria-label="Grafik mini pergerakan saham">
    <div data-v-ui-c3f5ffc3 class="ticker-track flex gap-[10px] overflow-x-auto [overscroll-behavior-x:contain] [scroll-snap-type:x_proximity] p-[2px_1px_9px] [scrollbar-width:thin] [scrollbar-color:var(--line)_transparent]" :class="{ 'ticker-track-single': items.length === 1 && !hasMore }" @scroll.passive="onScroll">
      <button data-v-ui-c3f5ffc3
        v-for="(item, index) in items"
        :key="item.symbol + ':' + item.source"
        type="button"
        class="ticker-card"
        :disabled="item.missing"
        :class="{ active: activeSymbol === item.symbol }"
        :style="{ '--ticker-delay': `${Math.min(index, 6) * 45}ms` }"
        :aria-label="`Pilih saham ${item.symbol}`"
        :aria-pressed="activeSymbol === item.symbol"
        @click="emit('select', item)"
      >
        <span data-v-ui-c3f5ffc3 class="ticker-top">
          <strong data-v-ui-c3f5ffc3>{{ item.symbol }}</strong>
          <span data-v-ui-c3f5ffc3 class="ticker-source max-w-[90px] overflow-hidden text-ellipsis whitespace-nowrap text-(--muted) text-[.61rem] font-[600]">{{ item.sourceLabel || (item.marketDate ? 'BEI EOD' : item.source) }}</span>
        </span>
        <span data-v-ui-c3f5ffc3 class="ticker-value-row">
          <strong data-v-ui-c3f5ffc3 class="ticker-price text-[1.05rem] [font-variant-numeric:tabular-nums] tracking-[-.02em] whitespace-nowrap">Rp {{ price(item.lastPrice) }}</strong>
          <span data-v-ui-c3f5ffc3 class="ticker-change text-[.68rem] font-[750] [font-variant-numeric:tabular-nums] whitespace-nowrap" :class="(item.changeValue ?? item.changePct) > 0 ? 'positive' : (item.changeValue ?? item.changePct) < 0 ? 'negative' : 'neutral'">
            {{ item.changeValue != null ? `${Number(item.changeValue) > 0 ? '+' : ''}Rp ${price(item.changeValue)}` : change(item.changePct) }}
          </span>
        </span>
        <svg data-v-ui-c3f5ffc3 v-if="item.points?.length" class="ticker-chart w-full h-[34px] [overflow:visible]" viewBox="0 0 100 34" preserveAspectRatio="none" role="img" :aria-label="`Grafik penutupan ${item.symbol}`">
          <polyline data-v-ui-c3f5ffc3 :points="linePoints(item.points)" fill="none" :class="(item.changeValue ?? item.changePct) < 0 ? 'line-down' : (item.changeValue ?? item.changePct) > 0 ? 'line-up' : 'line-flat'" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" />
        </svg>
        <span data-v-ui-c3f5ffc3 v-else class="ticker-no-chart text-[.6rem] text-(--muted)">Data pembanding belum tersedia</span>
        <span data-v-ui-c3f5ffc3 class="ticker-caption text-[.59rem] text-(--muted)">{{ item.missing ? 'Data sumber belum tersedia' : item.caption || (item.marketDate ? 'Perubahan harian' : 'Histori penutupan') }}</span>
      </button>
      <button data-v-ui-c3f5ffc3 v-if="hasMore" type="button" class="ticker-more [flex:0_0_auto] [align-self:center] [border:1px_solid_var(--line)] rounded-[8px] p-[8px] text-(--blue) bg-(--surface)" :disabled="loadingMore" @click="emit('load-more')">{{ loadingMore ? 'Memuat...' : 'Muat berikutnya' }}</button>
      <p data-v-ui-c3f5ffc3 v-if="!items.length" class="ticker-empty text-[.78rem] text-(--muted) p-[8px]">Belum ada data historis untuk ditampilkan.</p>
    </div>
  </section>
</template>
