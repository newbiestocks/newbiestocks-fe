<script setup>
import { computed, nextTick, onBeforeUnmount, onDeactivated, onMounted, ref, useId, watch } from 'vue'

const props = defineProps({
  modelValue: { type: [String, Number], default: '' },
  options: { type: Array, default: () => [] },
  placeholder: { type: String, default: 'Pilih opsi' },
  searchable: { type: Boolean, default: true },
  showCheck: { type: Boolean, default: true },
  disabled: { type: Boolean, default: false },
  required: { type: Boolean, default: false },
  ariaLabel: { type: String, default: '' },
  emptyLabel: { type: String, default: 'Tidak ada pilihan' },
})
const emit = defineEmits(['update:modelValue', 'change'])
const uid = useId()
const root = ref(null)
const trigger = ref(null)
const menuElement = ref(null)
const menuPosition = ref({})
const formElement = ref(null)
const invalid = ref(false)
const open = ref(false)
const search = ref('')
const searchInput = ref(null)
const activeIndex = ref(-1)
const listboxId = `base-select-listbox-${uid}`

const selectedOption = computed(() => props.options.find(option => String(option.value) === String(props.modelValue)))
const filteredOptions = computed(() => {
  const query = props.searchable ? search.value.trim().toLocaleLowerCase('id-ID') : ''
  return props.options.filter(option => !query || `${option.label} ${option.value}`.toLocaleLowerCase('id-ID').includes(query))
})
const enabledOptions = computed(() => filteredOptions.value.filter(option => !option.disabled))
const activeOption = computed(() => filteredOptions.value[activeIndex.value])
const activeOptionId = computed(() => open.value && activeOption.value ? `${listboxId}-option-${activeIndex.value}` : undefined)

function firstEnabledIndex(fromEnd = false) {
  if (fromEnd) {
    for (let index = filteredOptions.value.length - 1; index >= 0; index--) if (!filteredOptions.value[index].disabled) return index
  } else {
    for (let index = 0; index < filteredOptions.value.length; index++) if (!filteredOptions.value[index].disabled) return index
  }
  return -1
}
function positionMenu() {
  const field = trigger.value?.getBoundingClientRect()
  if (!field) return
  const gap = 6
  const viewport = window.visualViewport
  const viewportTop = viewport?.offsetTop || 0
  const viewportLeft = viewport?.offsetLeft || 0
  const viewportBottom = viewportTop + (viewport?.height || window.innerHeight)
  const viewportRight = viewportLeft + (viewport?.width || window.innerWidth)
  const below = Math.max(0, viewportBottom - field.bottom - gap - 8)
  const above = Math.max(0, field.top - viewportTop - gap - 8)
  const maxWidth = Math.max(0, viewportRight - viewportLeft - 16)
  const menu = menuElement.value
  let contentWidth = 0
  if (menu) {
    // Measure actual option text, padding and check mark using the rendered font.
    menu.style.width = 'max-content'
    menu.style.maxWidth = `${maxWidth}px`
    contentWidth = menu.getBoundingClientRect().width
  }
  const width = Math.min(Math.max(field.width, contentWidth), maxWidth)
  if (menu) menu.style.width = `${width}px`
  // Recompute height after sizing: long labels wrap only at the viewport limit.
  const desired = Math.min(280, menu?.scrollHeight || 280)
  const upward = below < desired && above > below
  const available = upward ? above : below
  menuPosition.value = {
    left: `${Math.max(viewportLeft + 8, Math.min(field.left, viewportRight - width - 8))}px`,
    top: `${upward ? field.top - gap - Math.min(desired, available) : field.bottom + gap}px`,
    width: `${width}px`,
    maxWidth: `${maxWidth}px`,
    maxHeight: `${Math.min(280, available)}px`,
  }
}
function onViewportChange(event) {
  const insideMenu = event?.target instanceof Node && menuElement.value?.contains(event.target)
  if (open.value && !insideMenu) positionMenu()
}
function openList() {
  if (props.disabled) return
  search.value = ''
  const selectedIndex = filteredOptions.value.findIndex(option => String(option.value) === String(props.modelValue) && !option.disabled)
  activeIndex.value = selectedIndex >= 0 ? selectedIndex : firstEnabledIndex()
  positionMenu()
  open.value = true
  nextTick(() => {
    if (!open.value) return
    positionMenu()
    if (props.searchable) searchInput.value?.focus({ preventScroll: true })
  })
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
  trigger.value?.focus({ preventScroll: true })
}
function moveActive(direction) {
  if (!open.value) {
    openList()
    return
  }
  if (!enabledOptions.value.length) return
  let index = activeIndex.value
  for (let count = 0; count < filteredOptions.value.length; count++) {
    index = (index + direction + filteredOptions.value.length) % filteredOptions.value.length
    if (!filteredOptions.value[index].disabled) {
      activeIndex.value = index
      return
    }
  }
}
function handleKeydown(event) {
  if (event.isComposing) return
  const editing = event.target === searchInput.value?.element
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    moveActive(1)
  } else if (event.key === 'ArrowUp') {
    event.preventDefault()
    moveActive(-1)
  } else if (event.key === 'Home' && open.value && !editing) {
    event.preventDefault()
    activeIndex.value = firstEnabledIndex()
  } else if (event.key === 'End' && open.value && !editing) {
    event.preventDefault()
    activeIndex.value = firstEnabledIndex(true)
  } else if ((event.key === 'Enter' || (event.key === ' ' && !editing)) && open.value) {
    event.preventDefault()
    choose(activeOption.value)
  } else if (event.key === 'Escape' && open.value) {
    event.preventDefault()
    closeList()
    trigger.value?.focus({ preventScroll: true })
  } else if (event.key === 'Tab' && open.value) {
    closeList()
  }
}
function onDocumentPointer(event) {
  if (root.value && !root.value.contains(event.target) && !menuElement.value?.contains(event.target)) closeList()
}
function onFormSubmit(event) {
  if (props.required && (props.modelValue === '' || props.modelValue === null || props.modelValue === undefined)) {
    event.preventDefault()
    event.stopImmediatePropagation()
    invalid.value = true
    openList()
  }
}
onDeactivated(closeList)
onMounted(() => {
  document.addEventListener('pointerdown', onDocumentPointer)
  document.addEventListener('scroll', onViewportChange, true)
  window.addEventListener('resize', onViewportChange)
  window.visualViewport?.addEventListener('resize', onViewportChange)
  window.visualViewport?.addEventListener('scroll', onViewportChange)
  formElement.value = root.value?.closest('form') || null
  formElement.value?.addEventListener('submit', onFormSubmit, true)
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onDocumentPointer)
  document.removeEventListener('scroll', onViewportChange, true)
  window.removeEventListener('resize', onViewportChange)
  window.visualViewport?.removeEventListener('resize', onViewportChange)
  window.visualViewport?.removeEventListener('scroll', onViewportChange)
  formElement.value?.removeEventListener('submit', onFormSubmit, true)
})
watch(() => props.modelValue, () => {
  if (open.value) {
    const index = filteredOptions.value.findIndex(option => String(option.value) === String(props.modelValue) && !option.disabled)
    if (index >= 0) activeIndex.value = index
  }
  if (props.modelValue !== '' && props.modelValue !== null && props.modelValue !== undefined) invalid.value = false
})
watch(filteredOptions, () => {
  if (!open.value) return
  activeIndex.value = firstEnabledIndex()
  nextTick(positionMenu)
})
watch(() => props.disabled, value => { if (value) closeList() })
watch(activeIndex, () => {
  nextTick(() => {
    if (!open.value || !activeOptionId.value) return
    const menu = menuElement.value
    const option = document.getElementById(activeOptionId.value)
    if (!menu || !option) return
    const bounds = menu.getBoundingClientRect()
    const item = option.getBoundingClientRect()
    const searchHeight = menu.querySelector('.base-select__search-wrap')?.getBoundingClientRect().height || 0
    const top = bounds.top + menu.clientTop + searchHeight
    const bottom = bounds.top + menu.clientTop + menu.clientHeight
    if (item.top < top) menu.scrollTop -= top - item.top
    else if (item.bottom > bottom) menu.scrollTop += item.bottom - bottom
  })
})
</script>

<template>
  <div data-v-ui-719f4a07 ref="root" class="base-select" :class="{ 'is-open': open, 'is-disabled': disabled }" @keydown="handleKeydown">
    <button data-v-ui-719f4a07
      ref="trigger"
      class="ui-control ui-control--select base-select__trigger grid grid-cols-[minmax(0,1fr)_6px] items-center gap-2 w-full text-left cursor-pointer"
      type="button"
      role="combobox"
      :aria-label="ariaLabel || undefined"
      :aria-expanded="open"
      :aria-controls="listboxId"
      :aria-activedescendant="activeOptionId"
      :aria-disabled="disabled"
      :aria-required="required"
      :aria-invalid="invalid"
      :aria-describedby="invalid ? `${listboxId}-error` : undefined"
      :disabled="disabled"
      @click="toggleList"
    >
      <span data-v-ui-719f4a07 class="base-select__value min-w-[0] overflow-hidden text-ellipsis whitespace-nowrap" :class="{ 'is-placeholder': !selectedOption || selectedOption.disabled }">{{ selectedOption?.label ?? placeholder }}</span>
      <span data-v-ui-719f4a07 class="base-select__chevron w-[6px] h-[6px] [flex:none] [border-right:1.5px_solid_currentColor] [border-bottom:1.5px_solid_currentColor] [transform:rotate(45deg)_translateY(-2px)] [transition:transform_.16s_ease]" aria-hidden="true"></span>
    </button>
    <span data-v-ui-719f4a07 v-if="invalid" :id="`${listboxId}-error`" class="base-select__error block mt-[4px] text-(--error) text-[.75rem]" role="alert">Pilihan ini wajib diisi.</span>
    <Teleport to="body">
    <Transition data-v-ui-719f4a07 name="base-select-pop">
      <div data-v-ui-719f4a07 v-if="open" ref="menuElement" :style="menuPosition" @keydown="handleKeydown" class="base-select__menu fixed z-[100] max-h-[min(280px,45vh)] overflow-auto p-[5px] [border:1px_solid_var(--line)] rounded-[10px] bg-(--surface) shadow-[0_14px_34px_rgba(15,23,42,.18)] [overscroll-behavior:contain]">
        <div data-v-ui-719f4a07 v-if="searchable" class="base-select__search-wrap sticky top-0 z-10 bg-(--surface) pb-1.5">
          <BaseInput data-v-ui-719f4a07 ref="searchInput" v-model="search" type="search" class="base-select__search box-border w-full min-w-0 [border:1px_solid_var(--line)] bg-(--surface) text-(--ink)" placeholder="Cari pilihan..." :aria-label="ariaLabel ? `Cari ${ariaLabel}` : 'Cari pilihan'" role="combobox" aria-autocomplete="list" :aria-expanded="open" :aria-controls="listboxId" :aria-activedescendant="activeOptionId" autocomplete="off" @click.stop />
        </div>
        <div data-v-ui-719f4a07 :id="listboxId" role="listbox">
        <div data-v-ui-719f4a07 v-if="!filteredOptions.length" class="base-select__empty p-[12px] text-(--muted) text-[.78rem] text-center" role="status">{{ options.length ? 'Tidak ada pilihan yang cocok.' : emptyLabel }}</div>
        <div data-v-ui-719f4a07
          v-for="(option, index) in filteredOptions"
          :id="`${listboxId}-option-${index}`"
          :key="`${String(option.value)}-${index}`"
          class="base-select__option flex items-center justify-between gap-[10px] min-h-[35px] p-[8px_10px] rounded-[7px] text-(--ink) text-[.8rem] leading-[1.35] [overflow-wrap:anywhere] cursor-pointer"
          :class="{ 'is-selected': String(option.value) === String(modelValue), 'is-active': index === activeIndex, 'is-disabled': option.disabled }"
          role="option"
          :aria-selected="String(option.value) === String(modelValue)"
          :aria-disabled="Boolean(option.disabled)"
          @mouseenter="!option.disabled && (activeIndex = index)"
          @click.stop.prevent="choose(option)"
        >
          <span data-v-ui-719f4a07>{{ option.label }}</span>
          <span data-v-ui-719f4a07 v-if="showCheck && String(option.value) === String(modelValue)" class="base-select__check [flex:none] text-[.78rem]" aria-hidden="true">✓</span>
        </div>
        </div>
      </div>
    </Transition>
    </Teleport>
  </div>
</template>
