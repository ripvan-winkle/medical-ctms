import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

/**
 * 模块初始子视图
 *
 * 场景：从工作台/其他地方跳转过来时，希望直接落在**具体的子视图**上，
 * 而不是模块首页（如「待回复的质控问题」应落到「问题台账」）。
 *
 * 用法：模块用 `?view=xxx` 传目标子视图 key
 * ```js
 * const activeMenu = useInitialView('overview', ['overview', 'tasks', 'plans'])
 * // 只有合法 key 才采纳，避免 ?view=乱写 导致白屏
 * ```
 *
 * ⚠️ 这里用 query 而不是 path：各模块的子视图没有独立路由，
 *    用 query 无需为每个子视图建路由，改动最小。
 */
export function useInitialView(fallback, validKeys = [], { legacyQueryKey = '' } = {}) {
  const route = useRoute()
  const router = useRouter()
  const ownerPath = route.path
  const viewValue = () => Object.hasOwn(route.query, 'view') ? route.query.view : legacyQueryKey ? route.query[legacyQueryKey] : undefined

  const pick = () => {
    const v = String(viewValue() ?? '')
    if (!v) return fallback
    // 传了 validKeys 就做白名单校验；没传则原样采纳
    if (validKeys.length && !validKeys.includes(v)) return fallback
    return v
  }

  // The rendered view only changes after the router has accepted navigation. This
  // keeps the current editor mounted while an asynchronous leave guard is open.
  const committed = ref(pick())
  watch([() => route.path, () => route.query.view, () => legacyQueryKey ? route.query[legacyQueryKey] : undefined], () => {
    if (route.path !== ownerPath) return
    const raw = viewValue()
    const invalid = raw !== undefined && (typeof raw !== 'string' || !raw || (validKeys.length && !validKeys.includes(raw)))
    if (invalid) {
      const { detail, record, tab, mode, scope, finding, fileTarget, batch, packDrug, applicationSource, financeContract, ...query } = route.query
      if (legacyQueryKey) delete query[legacyQueryKey]
      router.replace({ path: ownerPath, query: { ...query, view: fallback } })
    }
    committed.value = invalid ? fallback : pick()
  }, { immediate: true })

  return computed({
    get: () => committed.value,
    set: value => {
      if (route.path !== ownerPath || value === committed.value) return
      const { detail, record, tab, mode, scope, finding, fileTarget, batch, packDrug, applicationSource, financeContract, ...query } = route.query
      router.push({ path: ownerPath, query: { ...query, view: value } })
    }
  })
}
