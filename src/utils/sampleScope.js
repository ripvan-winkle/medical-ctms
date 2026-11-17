/** Infer ownership only when a participant number identifies exactly one project. */
export function sampleBelongsToProject(sample, subjects, projectNo) {
  if (!projectNo || !sample?.subjectNo) return false
  const matches = subjects.filter(subject => String(subject.screenNo || '') === String(sample.subjectNo))
  return matches.length === 1 && matches[0].projectNo === projectNo
}
export function uniqueSubjectsForProject(subjects, projectNo) {
  if (!projectNo) return []
  return subjects.filter(subject => subject.projectNo === projectNo && subject.screenNo && subjects.filter(candidate => candidate.screenNo === subject.screenNo).length === 1)
}

export function uniqueSampleById(samples, id) {
  if (!id) return null
  const matches = samples.filter(sample => String(sample.id) === String(id))
  return matches.length === 1 ? matches[0] : null
}

export function sampleOperationContextValid({ sample, samples, subjects, projectNo, openedProjectNo, role, openedRole, snapshot, allowed }) {
  return !!allowed && !!projectNo && projectNo === openedProjectNo && role === openedRole && !!sample && uniqueSampleById(samples, sample.id) === sample && sampleBelongsToProject(sample, subjects, projectNo) && JSON.stringify(sample) === snapshot
}

export function sampleEntryError(record, subjects, samples, projectNo, openedProjectNo, allowed) {
  if (!allowed || !projectNo || openedProjectNo !== projectNo || !sampleBelongsToProject(record, subjects, projectNo)) return '项目或参与者已变化，请重新选择'
  if (!record?.id || samples.some(sample => String(sample.id) === String(record.id))) return '样本编号已存在或为空'
  return ''
}

export function sampleBatchEntryError(records, subjects, samples, projectNo, openedProjectNo, allowed) {
  if (!Array.isArray(records) || !records.length) return '没有可导入的有效行'
  const ids = new Set()
  for (const record of records) {
    const error = sampleEntryError(record, subjects, samples, projectNo, openedProjectNo, allowed)
    if (error) return error
    const id = String(record.id)
    if (ids.has(id)) return '导入数据中存在重复样本编号，请重新解析'
    ids.add(id)
  }
  return ''
}

export function sampleDisposalWitnesses(way, first, second) {
  const one = String(first || '').trim()
  const two = String(second || '').trim()
  if (!['销毁', '返还'].includes(way) || !one) return null
  if (way === '销毁' && (!two || one === two)) return null
  return way === '销毁' ? [one, two] : [one]
}

export function sampleDisposalContextError({ row, pending, samples, subjects, projectNo, openedProjectNo, role, openedRole, snapshot, allowed }) {
  if (!allowed || !projectNo || projectNo !== openedProjectNo || role !== openedRole || !row || !sampleBelongsToProject(row, subjects, projectNo)) return '项目、权限或参与者已变化，请重新打开'
  if (!row.id || pending.filter(item => String(item.id) === String(row.id)).length !== 1 || !pending.includes(row) || JSON.stringify(row) !== snapshot) return '处置候选已变化或编号不唯一，请重新打开'
  if (samples.some(item => String(item.id) === String(row.id))) return '样本编号已存在，请先核对台账'
  return ''
}
