/** Templates are shared, so usage must be counted across every project. */
export function sopTemplateUsage(id, records, plans) {
  return { tasks: records.filter(row => row.sopTemplateId === id).length, plans: plans.filter(row => row.sopTemplateId === id).length }
}
