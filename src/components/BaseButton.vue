<script setup>
defineProps({ variant: { type: String, default: 'default', validator: value => ['default', 'primary', 'danger', 'buy', 'sell', 'edit'].includes(value) }, size: { type: String, default: 'standard', validator: value => ['standard', 'compact'].includes(value) } })
const variantClasses = {
  default: '',
  primary: 'border-(--blue)! bg-(--blue)! text-(--button-text)!',
  danger: 'border-(--error)! bg-[color-mix(in_srgb,var(--error)_10%,var(--surface))]! text-(--error)!',
  buy: 'border-(--teal)! bg-[color-mix(in_srgb,var(--teal)_10%,var(--surface))]! text-(--teal)!',
  sell: 'border-(--blue)! bg-[color-mix(in_srgb,var(--blue)_10%,var(--surface))]! text-(--blue)!',
  edit: 'border-(--action-edit)! bg-[color-mix(in_srgb,var(--action-edit)_10%,var(--surface))]! text-(--action-edit)!',
}
</script>

<template>
  <button
    class="ui-control ui-control--button inline-flex items-center justify-center gap-2 font-semibold no-underline"
    :class="[variantClasses[variant], { 'ui-control--compact': size === 'compact' }]"
  ><slot /></button>
</template>
