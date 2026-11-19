export function statusType(value) {
  const text = String(value || '')
  if (/不通过|缺失|已退回|待修改|即将超期|超时/.test(text)) return 'danger'
  if (/已通过|已上传|已归档|进行中|正常|已重新提交|已完成|启用/.test(text)) return 'success'
  if (/^(待认领|待领取|已认领|待处理)$/.test(text)) return 'primary'
  if (/审批中|待审批|待受理|待机构评估|关注|补充资料/.test(text)) return 'warning'
  return 'info'
}

export function filterRows(rows, keyword = '', status = '') {
  const term = keyword.trim().toLowerCase()
  return rows.filter(row => {
    const matchedTerm = !term || Object.values(row).some(v => String(v ?? '').toLowerCase().includes(term))
    const matchedStatus = !status || String(row.status ?? row.phase ?? '') === status
    return matchedTerm && matchedStatus
  })
}

export function downloadText(name, content, type) {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}
