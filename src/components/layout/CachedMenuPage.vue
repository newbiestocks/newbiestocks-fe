<script setup>
import { onActivated, onBeforeUnmount, onDeactivated, ref, watch } from 'vue'
import { forgetPage, pageRefresh, pageSignature } from '../../shared/pageCache'

const props = defineProps({ component: { required: true }, path: { type: String, required: true } })
const version = ref(0)
let signature = pageSignature(props.path)
let active = false
let activatedOnce = false
onActivated(() => {
  const current = pageSignature(props.path)
  if (activatedOnce && signature !== current) { version.value++; forgetPage(props.path) }
  signature = current
  active = true
  activatedOnce = true
})
// Deactivation preserves local fields, open sections and the loaded data.
onDeactivated(() => { active = false })
watch(pageRefresh, change => {
  if (active && change.path === props.path) {
    signature = pageSignature(props.path)
    version.value++
  }
})
onBeforeUnmount(() => forgetPage(props.path))
</script>
<template><component :is="component" :key="version" /></template>
