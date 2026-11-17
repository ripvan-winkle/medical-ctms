import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'

export function useRoutedApprovalDetail(detailKey, rows, allowed, extraDirty = () => false) {
  const route = useRoute(), router = useRouter()
  const panel = ref(null)
  const open = computed(() => route.query.detail === detailKey)
  function resolveRecord(id) {
    if (id == null || Array.isArray(id) || String(id) === '') return null
    const matches = rows.value.filter(row => row.id != null && String(row.id) === String(id))
    return matches.length === 1 ? matches[0] : null
  }
  const active = computed(() => open.value && allowed.value ? resolveRecord(route.query.record) : null)
  function show(row) { if (allowed.value && resolveRecord(row.id) === row) router.push({ query: { ...route.query, detail: detailKey, record: String(row.id) } }) }
  function close() { const { detail, record, tab, mode, ...query } = route.query; router.replace({ query }) }
  const removeGuard = router.beforeEach(async (to, from) => {
    if (from.query.detail !== detailKey || to.fullPath === from.fullPath) return true
    if (panel.value?.submitting) { ElMessage.warning('审批正在处理，请稍候'); return false }
    if (!panel.value?.isDirty && !extraDirty()) return true
    try { await ElMessageBox.confirm('审批内容尚未保存，离开后将丢失。', '确认离开', { closeOnHashChange: false, type: 'warning', confirmButtonText: '离开', cancelButtonText: '继续编辑' }); return true } catch { return false }
  })
  function beforeUnload(event) { if (panel.value?.isDirty || panel.value?.submitting || extraDirty()) { event.preventDefault(); event.returnValue = '' } }
  onMounted(() => window.addEventListener('beforeunload', beforeUnload))
  onBeforeUnmount(() => { removeGuard(); window.removeEventListener('beforeunload', beforeUnload) })
  return { open, active, show, close, panel }
}
