import { useRoute, useRouter } from 'vue-router'

export function useVisitRecordNavigation() {
  const route = useRoute()
  const router = useRouter()
  return (row, mode = 'view') => {
    if (row?.id == null || !['view', 'edit'].includes(mode)) return
    router.push({ query: { ...route.query, detail: 'visit-record', record: String(row.id), mode } })
  }
}
