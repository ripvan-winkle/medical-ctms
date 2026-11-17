import { computed, nextTick, onActivated, onBeforeUnmount, onDeactivated, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useRoleManagement } from './useRoleManagement.js'
import { currentAccount } from '../data/platformManagement.js'

// Session only: participant and project context never goes into browser storage.
const positions = new Map()
const MAX_SAVED = 1000

export function useTableScrollState(root) {
  const route = useRoute()
  const { role } = useRoleManagement()
  const scope = computed(() => JSON.stringify([currentAccount, role.value, route?.path || '', route?.query?.view || '', route?.query?.detail || '', route?.query?.record || '', route?.query?.tab || '', route?.query?.mode || '', route?.query?.finding || '', route?.query?.fileTarget || '', route?.query?.scope || '', route?.query?.stageTab || '', route?.query?.protocol || '', route?.query?.batch || '', route?.query?.packDrug || '', route?.query?.applicationSource || '', route?.query?.financeContract || '']))
  let target = null, body = null, boundKey = '', boundScope = '', boundId = '', boundVariant = '', scheduled = false, observer = null, resizeObserver = null, pendingRestore = false, disposed = false

  function visible(element) { return !!element && element.isConnected && element.getClientRects().length > 0 && element.clientWidth > 0 && element.clientHeight > 0 }
  function save() {
    if (!boundKey || !visible(target) || pendingRestore) return
    positions.delete(boundKey)
    positions.set(boundKey, { left: target.scrollLeft, top: target.scrollTop })
    if (positions.size > MAX_SAVED) positions.delete(positions.keys().next().value)
  }
  function restore() {
    if (!pendingRestore || boundScope !== scope.value || !tableMatchesBinding() || !visible(target)) return
    const value = positions.get(boundKey) || { left: 0, top: 0 }
    target.scrollLeft = value.left
    target.scrollTop = value.top
    // Column layout can start without overflow and expand after the table mounts.
    pendingRestore = Math.abs(target.scrollLeft - value.left) > 1 || Math.abs(target.scrollTop - value.top) > 1
  }
  function tableMatchesBinding() {
    const table = root.value?.querySelector?.('.el-table[data-ctms-table-id]')
    return table?.getAttribute('data-ctms-table-id') === boundId &&
      (table?.getAttribute('data-ctms-table-variant') || '') === boundVariant &&
      table?.querySelector('.el-table__body-wrapper .el-scrollbar__wrap') === target
  }
  function saveIfCurrent() { if (boundScope === scope.value && tableMatchesBinding()) save() }
  function onScroll() { saveIfCurrent() }
  function bind() {
    scheduled = false
    if (disposed) return
    const table = root.value?.querySelector?.('.el-table[data-ctms-table-id]')
    const id = table?.getAttribute('data-ctms-table-id')
    const nextTarget = id ? table.querySelector('.el-table__body-wrapper .el-scrollbar__wrap') : null
    const variant = table?.getAttribute('data-ctms-table-variant') || ''
    const nextKey = nextTarget ? JSON.stringify([scope.value, id, variant]) : ''
    if (nextTarget === target && nextKey === boundKey) { restore(); return }
    saveIfCurrent()
    target?.removeEventListener('scroll', onScroll)
    if (body) resizeObserver?.unobserve(body)
    body = null
    target = nextTarget; boundKey = nextKey; boundScope = scope.value; boundId = id || ''; boundVariant = variant; pendingRestore = !!target
    target?.addEventListener('scroll', onScroll, { passive: true })
    body = table?.querySelector('.el-table__body') || null
    if (body) resizeObserver?.observe(body)
    restore()
  }
  function schedule() {
    if (disposed || scheduled) return
    scheduled = true
    queueMicrotask(bind)
  }
  watch(scope, (_, previous) => { if (!disposed) { if (boundScope === previous && tableMatchesBinding()) save(); nextTick(schedule) } }, { flush: 'sync' })
  onMounted(() => {
    if (typeof MutationObserver !== 'undefined') {
      observer = new MutationObserver(schedule)
      observer.observe(root.value, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-ctms-table-id', 'data-ctms-table-variant'] })
    }
    if (typeof ResizeObserver !== 'undefined') { resizeObserver = new ResizeObserver(restore); resizeObserver.observe(root.value) }
    nextTick(schedule)
  })
  onActivated(() => nextTick(schedule))
  onDeactivated(saveIfCurrent)
  onBeforeUnmount(() => {
    saveIfCurrent(); disposed = true; observer?.disconnect(); resizeObserver?.disconnect()
    target?.removeEventListener('scroll', onScroll)
    target = null; boundKey = ''; boundScope = ''; boundId = ''; boundVariant = ''
  })
  function beginUserScroll() { pendingRestore = false }
  function saveCurrent() { beginUserScroll(); saveIfCurrent() }
  return { beginUserScroll, saveCurrent }
}
