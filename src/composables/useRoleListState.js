import { nextTick, onBeforeUnmount, unref, watch } from 'vue'

// Session-only state: no participant filters are written to browser storage.
const saved = new Map()

export function useRoleListState(role, scope, bindings, total = null) {
  const snapshot = () => Object.fromEntries(Object.entries(bindings).map(([key, value]) => [key, value.value]))
  const defaults = snapshot()
  const keyFor = (roleValue, scopeValue) => JSON.stringify([scopeValue, roleValue || ''])
  let currentKey = keyFor(role.value, unref(scope))
  let generation = 0

  function restore(key) {
    const values = saved.get(key) || defaults
    for (const [name, value] of Object.entries(bindings)) value.value = values[name]
    const version = ++generation
    // Pagination resets to page 1 when page size changes; restore the saved page afterwards.
    if (bindings.currentPage) nextTick(() => {
      if (version !== generation) return
      const max = total && bindings.pageSize ? Math.max(1, Math.ceil(total.value / bindings.pageSize.value)) : Infinity
      bindings.currentPage.value = Math.min(values.currentPage, max)
    })
  }

  restore(currentKey)
  watch([role, () => unref(scope)], ([nextRole, nextScope]) => {
    const nextKey = keyFor(nextRole, nextScope)
    if (nextKey === currentKey) return
    saved.set(currentKey, snapshot())
    currentKey = nextKey
    restore(currentKey)
  }, { flush: 'sync' })
  onBeforeUnmount(() => { generation++; saved.set(currentKey, snapshot()) })
}
