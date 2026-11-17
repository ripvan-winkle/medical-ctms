import { computed, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { scopedSafetyEvent } from '../utils/safetyEventScope.js'

export function useScopedSafetyReport({ records, projectNo, role, allowed, selected, visible, open, exportReport }) {
  let context = null
  const valid = computed(() => visible.value && !!context && allowed.value && context.projectNo === projectNo.value && context.role === role.value && selected.value && scopedSafetyEvent(records.value, projectNo.value, selected.value.eventNo) === selected.value)
  watch(valid, value => { if (visible.value && !value) visible.value = false }, { flush: 'sync' })
  function show(row) {
    if (!allowed.value || !row || scopedSafetyEvent(records.value, projectNo.value, row.eventNo) !== row) return ElMessage.warning('事件不存在、编号不唯一或无权查看')
    context = { projectNo: projectNo.value, role: role.value }
    open(row)
  }
  function exportCurrent() {
    if (!valid.value) return ElMessage.warning('项目、权限或事件已变化')
    exportReport(selected.value)
  }
  return { valid, show, exportCurrent }
}
