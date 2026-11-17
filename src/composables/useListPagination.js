import { computed, ref, unref, watch } from 'vue'

export function useListPagination(source, initialPageSize = 20) {
  const currentPage = ref(1)
  const pageSize = ref(initialPageSize)
  const total = computed(() => unref(source)?.length || 0)

  const pagedRows = computed(() => {
    const rows = unref(source) || []
    const start = (currentPage.value - 1) * pageSize.value
    return rows.slice(start, start + pageSize.value)
  })

  watch(
    () => unref(source),
    () => {
      const maxPage = Math.max(1, Math.ceil(total.value / pageSize.value))
      if (currentPage.value > maxPage) currentPage.value = maxPage
    }
  )

  watch(pageSize, () => {
    currentPage.value = 1
  })

  return { currentPage, pageSize, total, pagedRows }
}
