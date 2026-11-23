import { computed, shallowRef } from 'vue'
import { useWorkspaceProject } from './useWorkspaceProject.js'
import { useRoleManagement } from './useRoleManagement.js'
import { currentAccount } from '../data/platformManagement.js'
import { projectRows } from '../data/projectManagement.js'
import { hasUniqueMeetingProject } from '../utils/meetingScope.js'
import { changeExecution, createExecutionState } from '../utils/interviewExecution.js'

export const executionState = shallowRef(createExecutionState())
let proofDraft = null
export function stageExecutionProof(draft) { proofDraft = draft }
export function takeExecutionProof() {
  const draft = proofDraft
  proofDraft = null
  return draft
}
export function useExecutionContext(page) {
  const { projectId, projectNo } = useWorkspaceProject()
  const { role } = useRoleManagement()
  return computed(() => ({
    account: currentAccount, role: role.value, projectId: projectId.value, projectNo: projectNo.value,
    scopeValid: hasUniqueMeetingProject(projectRows, projectId.value, projectNo.value),
    page: typeof page === 'function' ? page() : page
  }))
}

export function applyExecution(expected, context, action, args) {
  if (executionState.value !== expected) return '记录已经变化，请重新核对。'
  const result = changeExecution(expected, context, action, args, new Date().toISOString())
  if (result.state) executionState.value = result.state
  return result.error || ''
}
