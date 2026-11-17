/** Mock drafts live in the current page session, including any selected File objects. */
export function findUniqueApplication(rows, id) {
  if (id == null || String(id) === '') return null
  const matches = rows.filter(item => item.id != null && String(item.id) === String(id))
  return matches.length === 1 ? matches[0] : null
}

/** Flow transitions only update the uniquely identified application in an expected state. */
export function updateApplicationFlowStatus(rows, id, outcome) {
  const row = findUniqueApplication(rows, id)
  if (!row) return false
  if (outcome === 'reject' && row.status === '审批中') row.status = '已退回'
  else if (outcome === 'resubmit' && ['已退回', '待受理'].includes(row.status)) row.status = '审批中'
  else return false
  return true
}

export function isApplicationSourceCurrent(rows, id, row, snapshot) {
  return !row || (findUniqueApplication(rows, id) === row && JSON.stringify(row) === snapshot)
}

/** Only a recorded project ID establishes a link; old rows may have no link. */
export function resolveApplicationProject(projects, application, applications = [application]) {
  const id = application?.projectId
  if (id == null || String(id) === '') return { status: 'unlinked', project: null }
  if (applications.filter(row => row?.projectId != null && String(row.projectId) === String(id)).length !== 1) return { status: 'invalid', project: null }
  const matches = projects.filter(project => project.id != null && String(project.id) === String(id))
  if (matches.length !== 1) return { status: 'invalid', project: null }
  if (matches[0].projectNo && matches[0].projectNo !== '待生成') return { status: 'invalid', project: null }
  return { status: 'linked', project: matches[0] }
}

export function uniqueSessionId(rows, base) {
  let id = base, suffix = 1
  while (rows.some(row => String(row.id) === id)) id = `${base}-${suffix++}`
  return id
}

export function copyApplicationForm(form) {
  const uploadedDocuments = Object.fromEntries(Object.entries(form.uploadedDocuments || {}).map(([key, file]) => [key, { ...file }]))
  return { ...form, uploadedDocuments }
}

export function saveApplicationDraft(rows, drafts, record, form, now) {
  let row = record ? findUniqueApplication(rows, record) : null
  if (record && (!row || !['草稿', '待受理', '已退回'].includes(row.status))) return null
  if (!row) {
    let id = `APP-DRAFT-${Date.now()}`
    let suffix = 1
    while (rows.some(item => item.id === id)) id = `APP-DRAFT-${Date.now()}-${suffix++}`
    row = { id, projectNo: '待生成', status: '草稿', source: '本次会话草稿', completeness: 0 }
    rows.unshift(row)
  }
  drafts.set(String(row.id), copyApplicationForm(form))
  // Existing submitted records are not changed by an unsent draft.
  if (row.status === '草稿') Object.assign(row, {
    projectName: form.projectName || '未命名草稿', sponsor: form.sponsor || '',
    projectType: form.projectType, projectSubType: form.projectSubType,
    phase: form.phase, pi: form.pi, department: form.department, submittedAt: now
  })
  return row
}

export function updateApplicationFromForm(row, form, documents, completeness, now) {
  Object.assign(row, {
    projectName: form.projectName || row.projectName,
    sponsor: form.sponsor || row.sponsor,
    projectType: form.projectType || row.projectType,
    projectSubType: form.projectSubType || row.projectSubType,
    phase: form.phase || row.phase,
    pi: form.pi || row.pi,
    department: form.department || row.department,
    status: row.status,
    submittedAt: now, completeness, applicationDocuments: documents
  })
}
