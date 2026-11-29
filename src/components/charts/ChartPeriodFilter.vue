<script setup>
defineProps({ modelValue: { type: String, default: '30' }, label: { type: String, required: true }, todayLabel: { type: String, default: 'Hari ini' } })
defineEmits(['update:modelValue'])
const periods = [
  { value: 'today', label: 'Hari ini' },
  { value: '3', label: '3 hari' }, { value: '7', label: '7 hari' },
  { value: '14', label: '14 hari' }, { value: '30', label: '30 hari' },
]
</script>
<template>
  <div data-v-ui-c93c6b1b class="chart-period flex items-center flex-wrap gap-[6px] m-[0_0_12px] text-(--muted) text-[.75rem]" role="group" :aria-label="label">
    <button data-v-ui-c93c6b1b v-for="period in periods" :key="period.value" type="button" :aria-pressed="modelValue === period.value" @click="$emit('update:modelValue', period.value)">{{ period.value === 'today' ? todayLabel : period.label }}</button>
  </div>
</template>
