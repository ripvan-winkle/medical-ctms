import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessageBox } from 'element-plus'

/** Protect a dialog draft until it is saved or explicitly discarded. */
export function useFormLeaveGuard(form, isOpen, closeDialog, ask = () => ElMessageBox.confirm('填写的内容尚未保存，离开后将丢失。', '确认离开', { closeOnHashChange: false, confirmButtonText: '离开', cancelButtonText: '继续填写', type: 'warning' }), options = {}) {
  const route = useRoute()
  const router = useRouter()
  const baseline = ref('')
  const snapshot = () => typeof form === 'function' ? form() : form
  const dirty = computed(() => isOpen() && !!baseline.value && JSON.stringify(snapshot()) !== baseline.value)
  function markBaseline(value = snapshot()) { baseline.value = JSON.stringify(value) }
  async function confirmDiscard() {
    if (!dirty.value) return true
    try {
      await ask()
      return true
    } catch { return false }
  }
  async function close(done) {
    if (!await confirmDiscard()) return
    if (typeof done === 'function') return done()
    return closeDialog()
  }
  const removeGuard = router.beforeEach((to, from) => to.fullPath === from.fullPath || (options.shouldConfirm && !options.shouldConfirm(to, from)) ? true : confirmDiscard())
  function beforeUnload(event) { if (dirty.value) { event.preventDefault(); event.returnValue = '' } }
  watch(() => route.fullPath, () => { if (options.closeOnRoute !== false && isOpen()) closeDialog() })
  onMounted(() => window.addEventListener('beforeunload', beforeUnload))
  onBeforeUnmount(() => { removeGuard(); window.removeEventListener('beforeunload', beforeUnload) })
  return { markBaseline, close, dirty }
}
