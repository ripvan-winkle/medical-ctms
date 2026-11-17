export const subjectExitHeader = ['筛选号', '姓名', '研究中心', '状态', '退出/筛败原因', '时间', '当前访视']

export function subjectCenterName(row, centers) {
  return centers.find(center => center.id === row.centerId)?.centerName || '—'
}

export function subjectExitExportRow(row, centers) {
  return [row.screenNo, row.name, subjectCenterName(row, centers), row.status, row.lastReason, row.exitAt, row.currentVisit || '—']
}
