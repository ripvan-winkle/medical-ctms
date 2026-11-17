// Fixed synthetic evidence; unrelated to the editable application and approval stores.
export const interviewEvidence = {
  applications: [{ id: 'DEMO-APP-001', projectNo: 'CTMS-2026-001', institutionId: 'DEMO-INST-001', ethicsId: 'DEMO-ETH-001', contractNo: 'HT-KX301-2026-01', protocolVersion: 'V2.0', status: '已批准' }],
  institutions: [{ id: 'DEMO-INST-001', projectNo: 'CTMS-2026-001', status: '已批准', date: '2026-05-25' }],
  ethics: [{ id: 'DEMO-ETH-001', projectNo: 'CTMS-2026-001', approvalNo: 'DEMO-EC-001', status: '已批准', protocolVersion: 'V2.0', approvedAt: '2026-06-12', validTo: '2027-06-12' }],
  startup: { projectNo: 'CTMS-2026-001', status: '已启动（合成快照）', date: '2026-06-18' }
}
const unique = (rows, test) => { const found = (Array.isArray(rows) ? rows : []).filter(row => row && test(row)); return found.length === 1 ? found[0] : null }
const dateValid = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0,10) === value
export function resolveInterviewEvidence(projectNo, projects, contracts, source = interviewEvidence, asOf = '') {
  source = source || {}
  const problems = []
  const project = unique(projects, p => p.projectNo === projectNo)
  if (projectNo !== 'CTMS-2026-001' || !project || project.id == null || (Array.isArray(projects) ? projects : []).filter(p => p && String(p.id) === String(project.id)).length !== 1) return { ready: false, problems: ['项目不存在、归属不符或编号不唯一'], project: null, snapshot: null }
  const app = unique(source.applications, x => x.id === 'DEMO-APP-001')
  if (!app || app.projectNo !== projectNo || app.status !== '已批准' || !app.protocolVersion) return { ready: false, problems: ['合成立项申请缺失、重复、状态或项目不符'], project, snapshot: null }
  const institution = unique(source.institutions, x => x.id === app.institutionId)
  const validInstitution = !!institution && institution.projectNo === projectNo && institution.status === '已批准' && dateValid(institution.date) && (!asOf || (dateValid(asOf) && institution.date <= asOf))
  if (!validInstitution) problems.push('院内立项结果缺失、重复或无效')
  const ethics = unique(source.ethics, x => x.id === app.ethicsId)
  const validEthics = !!ethics && ethics.projectNo === projectNo && ethics.status === '已批准' && !!ethics.approvalNo && source.ethics.filter(x => x && x.approvalNo === ethics.approvalNo).length === 1 && ethics.protocolVersion === app.protocolVersion && dateValid(ethics.approvedAt) && dateValid(ethics.validTo) && ethics.approvedAt <= ethics.validTo && (!asOf || (dateValid(asOf) && ethics.approvedAt <= asOf && ethics.validTo >= asOf))
  if (!validEthics) problems.push('伦理批件缺失、重复、失效或方案版本不符')
  const contract = unique(contracts, x => x.contractNo === app.contractNo)
  const validContract = !!contract && contract.id != null && String(contract.id).trim() !== '' && (Array.isArray(contracts) ? contracts : []).filter(x => x && x.id != null && String(x.id) === String(contract.id)).length === 1 && contract.projectNo === projectNo && contract.status === '已生效' && contract.contractType === '主合同' && dateValid(contract.approvedAt) && (!contract.endDate || (dateValid(contract.endDate) && (!asOf || contract.endDate >= asOf))) && (!asOf || (dateValid(asOf) && contract.approvedAt <= asOf))
  if (!validContract) problems.push('主合同缺失、重复、跨项目或未生效')
  const start = source.startup
  const snapshotValid = !!start && start.projectNo === projectNo && start.status === '已启动（合成快照）' && dateValid(start.date) && (!asOf || (dateValid(asOf) && start.date <= asOf)) && institution && ethics && contract && institution.date <= start.date && ethics.approvedAt <= start.date && start.date <= ethics.validTo && contract.approvedAt <= start.date
  return { ready: problems.length === 0, problems, project, application: app, institution: validInstitution ? institution : null, ethics: validEthics ? ethics : null, contract: validContract ? contract : null, snapshot: snapshotValid && !problems.length ? start : null }
}
