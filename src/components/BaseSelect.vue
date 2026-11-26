<script setup>
import { computed, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'

const props = defineProps({
  modelValue: { type: [String, Number], default: '' },
  options: { type: Array, default: () => [] },
  placeholder: { type: String, default: 'Pilih opsi' },
  disabled: { type: Boolean, default: false },
  required: { type: Boolean, default: false },
  ariaLabel: { type: String, default: '' },
  emptyLabel: { type: String, default: 'Tidak ada pilihan' },
})
const emit = defineEmits(['update:modelValue', 'change'])
const uid = useId()
const root = ref(null)
const trigger = ref(null)
const formElement = ref(null)
const invalid = ref(false)
const open = ref(false)
const activeIndex = ref(-1)
const listboxId = `base-select-listbox-${uid}`

const selectedOption = computed(() => props.options.find(option => String(option.value) === String(props.modelValue)))
const enabledOptions = computed(() => props.options.filter(option => !option.disabled))
const activeOption = computed(() => props.options[activeIndex.value])
const activeOptionId = computed(() => open.value && activeOption.value ? `${listboxId}-option-${activeIndex.value}` : undefined)

function firstEnabledIndex(fromEnd = false) {
  if (fromEnd) {
    for (let index = props.options.length - 1; index >= 0; index--) if (!props.options[index].disabled) return index
  } else {
    for (let index = 0; index < props.options.length; index++) if (!props.options[index].disabled) return index
  }
  return -1
}
function openList() {
  if (props.disabled) return
  const selectedIndex = props.options.findIndex(option => String(option.value) === String(props.modelValue) && !option.disabled)
  activeIndex.value = selectedIndex >= 0 ? selectedIndex : firstEnabledIndex()
  open.value = true
}
function closeList() {
  open.value = false
  activeIndex.value = -1
}
function toggleList() {
  if (open.value) closeList()
  else openList()
}
function choose(option) {
  if (!option || option.disabled || props.disabled) return
  invalid.value = false
  emit('update:modelValue', option.value)
  emit('change', option.value)
  closeList()
  trigger.value?.focus()
}
function moveActive(direction) {
  if (!open.value) {
    openList()
    return
  }
  if (!enabledOptions.value.length) return
  let index = activeIndex.value
  for (let count = 0; count < props.options.length; count++) {
    index = (index + direction + props.options.length) % props.options.length
    if (!props.options[index].disabled) {
      activeIndex.value = index
      return
    }
  }
}
function handleKeydown(event) {
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    moveActive(1)
  } else if (event.key === 'ArrowUp') {
    event.preventDefault()
    moveActive(-1)
  } else if (event.key === 'Home' && open.value) {
    event.preventDefault()
    activeIndex.value = firstEnabledIndex()
  } else if (event.key === 'End' && open.value) {
    event.preventDefault()
    activeIndex.value = firstEnabledIndex(true)
  } else if ((event.key === 'Enter' || event.key === ' ') && open.value) {
    event.preventDefault()
    choose(activeOption.value)
  } else if (event.key === 'Escape' && open.value) {
    event.preventDefault()
    closeList()
  } else if (event.key === 'Tab' && open.value) {
    closeList()
  }
}
function onDocumentPointer(event) {
  if (root.value && !root.value.contains(event.target)) closeList()
}
function onFormSubmit(event) {
  if (props.required && (props.modelValue === '' || props.modelValue === null || props.modelValue === undefined)) {
    event.preventDefault()
    event.stopImmediatePropagation()
    invalid.value = true
    openList()
    trigger.value?.focus()
  }
}
onMounted(() => {
  document.addEventListener('pointerdown', onDocumentPointer)
  formElement.value = root.value?.closest('form') || null
  formElement.value?.addEventListener('submit', onFormSubmit, true)
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onDocumentPointer)
  formElement.value?.removeEventListener('submit', onFormSubmit, true)
})
watch(() => props.modelValue, () => {
  if (open.value) {
    const index = props.options.findIndex(option => String(option.value) === String(props.modelValue) && !option.disabled)
    if (index >= 0) activeIndex.value = index
  }
  if (props.modelValue !== '' && props.modelValue !== null && props.modelValue !== undefined) invalid.value = false
  }
})
</script>

<template>
  <div ref="root" class="base-select" :class="{ 'is-open': open, 'is-disabled': disabled }" @keydown="handleKeydown">
    <button
      ref="trigger"
      class="base-select__trigger"
      type="button"
      role="combobox"
      :aria-label="ariaLabel || undefined"
      :aria-expanded="open"
      :aria-controls="listboxId"
      :aria-activedescendant="activeOptionId"
      :aria-disabled="disabled"
      :aria-required="required"
      :aria-invalid="invalid"
      :disabled="disabled"
      @click="toggleList"
    >
      <span class="base-select__value" :class="{ 'is-placeholder': !selectedOption || selectedOption.disabled }">{{ selectedOption?.label ?? placeholder }}</span>
      <span class="base-select__chevron" aria-hidden="true"></span>
    </button>
    <Transition name="base-select-pop">
      <div v-if="open" :id="listboxId" class="base-select__menu" role="listbox">
        <div v-if="!options.length" class="base-select__empty">{{ emptyLabel }}</div>
        <div
          v-for="(option, index) in options"
          :id="`${listboxId}-option-${index}`"
          :key="`${String(option.value)}-${index}`"
          class="base-select__option"
          :class="{ 'is-selected': String(option.value) === String(modelValue), 'is-active': index === activeIndex, 'is-disabled': option.disabled }"
          role="option"
          :aria-selected="String(option.value) === String(modelValue)"
          :aria-disabled="Boolean(option.disabled)"
          @mouseenter="!option.disabled && (activeIndex = index)"
          @click="choose(option)"
        >
          <span>{{ option.label }}</span>
          <span v-if="String(option.value) === String(modelValue)" class="base-select__check" aria-hidden="true">✓</span>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.base-select{position:relative;display:block;width:100%;min-width:0;color:var(--ink);font:inherit}
.base-select__trigger{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;min-width:0;min-height:38px;padding:8px 11px;border:1px solid var(--line);border-radius:9px;background:var(--surface);color:var(--ink);font:inherit;font-size:.82rem;line-height:1.35;text-align:left;text-decoration:none;cursor:pointer;transition:border-color .16s ease,box-shadow .16s ease,background-color .16s ease}
.base-select__trigger:hover{border-color:var(--blue)}
.base-select__trigger:focus-visible{outline:none;border-color:var(--blue);box-shadow:0 0 0 3px color-mix(in srgb,var(--blue) 18%,transparent)}
.base-select__trigger[aria-invalid="true"]{border-color:var(--error);box-shadow:0 0 0 2px color-mix(in srgb,var(--error) 14%,transparent)}
.base-select__value{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.base-select__value.is-placeholder{color:var(--muted)}
.base-select__chevron{width:8px;height:8px;flex:none;border-right:1.7px solid currentColor;border-bottom:1.7px solid currentColor;transform:rotate(45deg) translateY(-2px);transition:transform .16s ease}
.base-select.is-open .base-select__chevron{transform:rotate(225deg) translate(-1px,-1px)}
.base-select__trigger:disabled{opacity:.55;cursor:not-allowed}
.base-select__menu{position:absolute;z-index:60;top:calc(100% + 6px);left:0;right:0;max-height:min(280px,45vh);overflow:auto;padding:5px;border:1px solid var(--line);border-radius:10px;background:var(--surface);box-shadow:0 14px 34px rgba(15,23,42,.18);overscroll-behavior:contain}
.base-select__option{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:35px;padding:8px 10px;border-radius:7px;color:var(--ink);font-size:.8rem;line-height:1.35;overflow-wrap:anywhere;cursor:pointer}
.base-select__option:hover,.base-select__option.is-active{background:var(--accent-soft)}
.base-select__option.is-selected{color:var(--blue);font-weight:700}
.base-select__option.is-disabled{opacity:.42;cursor:not-allowed}
.base-select__check{flex:none;font-size:.78rem}
.base-select__empty{padding:12px;color:var(--muted);font-size:.78rem;text-align:center}
.base-select-pop-enter-active,.base-select-pop-leave-active{transition:opacity .12s ease,transform .12s ease}
.base-select-pop-enter-from,.base-select-pop-leave-to{opacity:0;transform:translateY(-4px)}
@media(prefers-reduced-motion:reduce){.base-select__trigger,.base-select__chevron,.base-select-pop-enter-active,.base-select-pop-leave-active{transition:none}}
</style>
