import { reactive } from 'vue'
import { complianceItems } from './sampleManagement.js'

// Session-only project state. Historic mock conclusions have no project provenance,
// so only checklist labels and references are reused as neutral starting points.
const projects = reactive(new Map())
export function sampleProjectData(projectNo) {
  if (!projectNo) return null
  if (!projects.has(projectNo)) projects.set(projectNo, {
    compliance: complianceItems.map(item => ({ id: item.id, title: item.title, basis: item.basis, status: '待核实', owner: '', due: '', detail: '' })),
    requests: [], backups: [], annualReports: []
  })
  return projects.get(projectNo)
}
