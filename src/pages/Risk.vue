<script setup>
import GlobalNotification from '../components/GlobalNotification.vue'
import { ref } from 'vue'
const advancedOpen = ref(false)
import { useRiskCalculator } from '../composables/useRiskCalculator.js'
import { moneyLabel, moneyUnits } from '../shared/tradeAmounts.js'
const { input, result, error, errors, busy, state, calculate, reset } = useRiskCalculator()
const limits = { risk: 'Risiko', cash: 'Kas', allocation: 'Alokasi', liquidity: 'Likuiditas' }
const groups = [
  { title: 'Modal dan harga', note: 'Nominal dalam rupiah. Gunakan titik atau koma untuk desimal, tanpa pemisah ribuan.', fields: [
    { key: 'equity', label: 'Total nilai portofolio (Rp)', placeholder: 'Contoh: 10000000', hint: 'Total saldo tunai dan nilai saham yang kamu miliki.' },
    { key: 'cash', label: 'Saldo yang bisa dipakai (Rp)', placeholder: 'Contoh: 5000000', hint: 'Dana tunai yang tersedia untuk posisi ini; boleh nol.' },
    { key: 'entry', label: 'Rencana harga beli (Rp/saham)', placeholder: 'Contoh: 1000' },
    { key: 'stop', label: 'Harga batas rugi (Rp/saham)', placeholder: 'Contoh: 950', hint: 'Harga rencana keluar saat rugi; harus di bawah harga beli dan tidak menjamin harga eksekusi.' },
  ] },
  { title: 'Batas posisi', note: 'Isi batas rugi dan modal per saham dalam persen. Contoh: 1 berarti 1%.', fields: [
    { key: 'risk_percent', label: 'Batas rugi dari total portofolio (%)', percent: true, hint: 'Persentase total nilai portofolio sebagai perkiraan batas rugi transaksi ini.' },
    { key: 'allocation_percent', label: 'Maksimal modal untuk saham ini (%)', percent: true, hint: 'Persentase total nilai portofolio yang boleh dipakai untuk membeli saham ini.' },
    { key: 'max_liquid_shares', label: 'Batas jumlah saham yang bisa dibeli', integer: true, placeholder: 'Contoh: 10000', hint: 'Batas saham yang Anda masukkan manual, bukan volume pasar otomatis.' },
  ] },
  { title: 'Pengaturan lanjutan', advanced: true, note: 'Nilai awal hanya contoh yang dapat diubah sesuai asumsi simulasi.', fields: [
    { key: 'lot_size', label: 'Saham per lot', integer: true, hint: 'Nilai awal 100 saham per lot; dapat disesuaikan untuk simulasi.' },
    { key: 'buy_fee_percent', label: 'Biaya beli (%)', percent: true },
    { key: 'sell_fee_percent', label: 'Biaya jual (%)', percent: true },
    { key: 'slippage_percent', label: 'Perkiraan selisih harga (%)', percent: true, hint: 'Asumsi selisih harga pada pembelian dan penjualan.' },
  ] },
]
const currency = value => moneyLabel(moneyUnits(value))
const number = value => new Intl.NumberFormat('id-ID').format(value)
</script>
<template>
  <section class="market-data-page min-w-0">
    <header class="page-heading"><div><p class="eyebrow">SIMULASI</p><h1>Kalkulator Risiko</h1><p class="intro">Perkirakan jumlah lot sesuai modal dan batas kerugian yang kamu tentukan.</p></div></header>
    <GlobalNotification />
    <section class="panel min-w-0 rounded-[14px] border border-(--line) bg-(--surface) p-[22px] my-5 max-w-[960px]" aria-labelledby="risk-parameters">
      <h2 id="risk-parameters">Rencana pembelian</h2>
      <form @submit.prevent="calculate" @invalid.capture="advancedOpen = true">
        <component :is="group.advanced ? 'details' : 'div'" v-for="group in groups" :key="group.title" :open="group.advanced && (advancedOpen || group.fields.some(field => errors[field.key]))">
          <summary v-if="group.advanced" class="mb-3 cursor-pointer text-sm font-semibold">{{ group.title }}</summary>
        <fieldset :disabled="busy" class="m-0 mb-5 min-w-0 w-full border-0 border-b border-solid border-(--line) p-0 pb-5">
          <legend v-if="!group.advanced" class="m-0 mb-2 w-full p-0 text-left text-sm font-semibold text-(--ink)">{{ group.title }}</legend>
          <p class="mt-0 mb-3 text-xs! text-(--muted)">{{ group.note }}</p>
          <div class="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <label v-for="field in group.fields" :key="field.key" :for="`risk-${field.key}`" class="flex min-w-0 flex-col gap-1.5 text-xs font-semibold">
              {{ field.label }}
              <BaseInput :id="`risk-${field.key}`" v-model="input[field.key]" type="text" :inputmode="field.integer ? 'numeric' : 'decimal'" :pattern="field.integer ? '[0-9]+' : field.percent ? '[0-9]+([.,][0-9]{1,4})?' : '[0-9]+([.,][0-9]{1,2})?'" :placeholder="field.placeholder" required :aria-invalid="errors[field.key] ? 'true' : undefined" :aria-describedby="[field.hint ? `risk-${field.key}-hint` : '', errors[field.key] ? `risk-${field.key}-error` : ''].filter(Boolean).join(' ') || undefined" class="w-full" />
              <span v-if="field.hint" :id="`risk-${field.key}-hint`" class="font-normal leading-relaxed text-(--muted)">{{ field.hint }}</span>
              <span v-if="errors[field.key]" :id="`risk-${field.key}-error`" role="alert" class="font-normal text-(--error)">{{ errors[field.key] }}</span>
            </label>
          </div>
        </fieldset>
        </component>
        <div class="flex flex-wrap items-center gap-3">
          <BaseButton variant="primary" type="submit" :disabled="busy">{{ busy ? 'Menghitung...' : 'Hitung jumlah lot' }}</BaseButton>
          <BaseButton type="button" :disabled="busy" @click="reset">Reset</BaseButton>
          <span v-if="busy" role="status" class="text-xs text-(--muted)">Menghitung ukuran posisi...</span>
        </div>
        <p v-if="state === 'denied'" role="alert" class="text-sm text-(--error)">Anda tidak memiliki izin kalkulator risiko.</p>
        <p v-else-if="error" role="alert" class="text-sm text-(--error)">{{ error }}</p>
      </form>
    </section>
    <section v-if="result" class="panel min-w-0 rounded-[14px] border border-(--line) bg-(--surface) p-[22px] my-5 max-w-[960px]" aria-live="polite" aria-labelledby="risk-result">
      <h2 id="risk-result">Hasil estimasi</h2>
      <p class="text-lg font-semibold">{{ number(result.lots) }} lot / {{ number(result.shares) }} saham</p>
      <p v-if="result.lots === 0" role="status" class="text-sm text-(--muted)">Parameter saat ini belum mencukupi untuk satu lot. Tinjau batas yang menentukan di bawah.</p>
      <dl class="m-0 grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
        <div v-for="[label, value] in [['Perkiraan biaya masuk', result.estimated_entry_cost], ['Perkiraan kerugian pada stop', result.estimated_loss_at_stop], ['Anggaran risiko', result.risk_budget], ['Anggaran alokasi', result.allocation_budget]]" :key="label" class="min-w-0 rounded-lg border border-(--line) bg-(--app-bg) p-3">
          <dt class="text-xs text-(--muted)">{{ label }}</dt><dd class="m-0 mt-1 font-semibold tabular-nums [overflow-wrap:anywhere]">{{ currency(value) }}</dd>
        </div>
      </dl>
      <p class="text-sm">Batas yang menentukan: {{ result.limiting_factors.map(item => limits[item] || item).join(', ') }}.</p>
      <p class="text-xs! text-(--muted)">Estimasi memakai biaya dan selisih harga tetap, belum memperhitungkan portofolio serta kondisi pasar. Kerugian aktual bisa lebih besar.</p>
    </section>
    <p v-else-if="state === 'idle'" class="text-sm text-(--muted)">Lengkapi parameter lalu hitung untuk melihat estimasi.</p>
  </section>
</template>
