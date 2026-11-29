<script setup>
defineProps({ message: { type: String, default: 'Data tidak tersedia pada rentang yang dipilih.' } })
</script>
<template>
  <div data-v-ui-c3653f17 class="chart-empty-frame relative w-full [aspect-ratio:600/240] text-(--muted)" role="status">
    <span data-v-ui-c3653f17>{{ message }}</span>
  </div>
</template>
