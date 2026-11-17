import { computed, nextTick, ref, watch } from 'vue'
import { useFormLeaveGuard } from './useFormLeaveGuard.js'
import { useRoleManagement } from './useRoleManagement.js'

export function useDrugOperationDraft(props, emit, form, pickedKey, codeMode, selectedCodes) {
  const { role } = useRoleManagement()
  const opened = ref(null)
  const { markBaseline } = useFormLeaveGuard(
    () => ({ form, pickedKey: pickedKey.value, codeMode: codeMode.value, selectedCodes: selectedCodes.value }),
    () => props.modelValue,
    () => {}
  )
  watch(() => props.modelValue, open => {
    if (!open) return
    opened.value = { projectNo: props.projectNo, role: role.value }
    nextTick(() => { if (props.modelValue) markBaseline() })
  }, { immediate: true })
  const allowed = computed(() => props.available !== false && !!opened.value && opened.value.projectNo === props.projectNo && opened.value.role === role.value)
  function submit(payload) { emit('save', payload, saved => { if (saved) markBaseline() }) }
  function close() { emit('update:modelValue', false) }
  return { close, allowed, submit }
}
