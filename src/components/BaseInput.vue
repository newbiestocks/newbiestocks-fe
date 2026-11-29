<script>
import { defineComponent, getCurrentInstance, h, ref, vModelDynamic, withDirectives } from 'vue'

// Keep native input events, validity, form submission and v-model modifiers.
export default defineComponent({
  inheritAttrs: false,
  props: { multiline: Boolean, modelValue: { default: undefined }, modelModifiers: { default: () => ({}) } },
  emits: ['update:modelValue'],
  setup(props, { attrs, emit, expose }) {
    const element = ref(null)
    const instance = getCurrentInstance()
    expose({
      element,
      focus: (...args) => element.value?.focus(...args),
      blur: () => element.value?.blur(),
      select: () => element.value?.select(),
      checkValidity: () => element.value?.checkValidity(),
      reportValidity: () => element.value?.reportValidity(),
      setCustomValidity: message => element.value?.setCustomValidity(message),
    })
    return () => {
      const node = h(props.multiline ? 'textarea' : 'input', {
        ...attrs,
        ref: element,
        class: ['ui-control ui-control--input', { 'ui-control--multiline': props.multiline }, attrs.class],
        'onUpdate:modelValue': value => emit('update:modelValue', value),
      })
      return instance.vnode.props?.['onUpdate:modelValue']
        ? withDirectives(node, [[vModelDynamic, props.modelValue, undefined, props.modelModifiers]])
        : node
    }
  },
})
</script>
