import { useRoute } from 'vue-router'
import { useWorkspaceProject } from './useWorkspaceProject.js'
import { logAudit, RECRUITMENT_HOSPITAL_SCOPE } from '../data/recruitmentAudit.js'

/** Capture the origin at component creation, including asynchronous mock actions. */
export function useRecruitmentAudit() {
  const route = useRoute()
  const { projectNo } = useWorkspaceProject()
  const scope = route.path.startsWith('/workspace/') ? (projectNo.value || null) : RECRUITMENT_HOSPITAL_SCOPE
  return entry => logAudit(entry, scope)
}
