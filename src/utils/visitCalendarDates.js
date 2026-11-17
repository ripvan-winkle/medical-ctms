export const weekdayLabels = ['日', '一', '二', '三', '四', '五', '六']

export function calendarWeekdays(cells) {
  return cells.slice(0, 7).map(date => weekdayLabels[date.getDay()])
}

export function calendarPeriodVisits(visits, mode, anchor, cells) {
  if (mode === 'month') {
    const month = `${anchor.getFullYear()}-${String(anchor.getMonth() + 1).padStart(2, '0')}-`
    return visits.filter(visit => visit.plannedDate?.startsWith(month))
  }
  const dates = new Set(cells.map(date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`))
  return visits.filter(visit => dates.has(visit.plannedDate))
}

export function shiftCalendarAnchor(anchor, mode, step) {
  const date = new Date(anchor)
  if (mode !== 'month') {
    date.setDate(date.getDate() + step * 7)
    return date
  }
  const day = date.getDate()
  date.setDate(1)
  date.setMonth(date.getMonth() + step)
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
  date.setDate(Math.min(day, lastDay))
  return date
}
