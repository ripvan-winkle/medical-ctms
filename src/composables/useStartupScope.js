import { computed } from 'vue'
import { useWorkspaceProject } from './useWorkspaceProject.js'
import { projectRows } from '../data/projectManagement.js'
import { hasUniqueMeetingProject } from '../utils/meetingScope.js'
export function useStartupScope() {
  const workspace = useWorkspaceProject()
  const validScope = computed(() => hasUniqueMeetingProject(projectRows, workspace.projectId.value, workspace.projectNo.value))
  return { ...workspace, validScope }
}
