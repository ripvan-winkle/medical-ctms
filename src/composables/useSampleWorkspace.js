import { computed, unref } from 'vue'
import { useWorkspaceProject } from './useWorkspaceProject.js'
import { useSubjectManagement } from './useSubjectManagement.js'
import { projectRows } from '../data/projectManagement.js'
import { hasUniqueMeetingProject } from '../utils/meetingScope.js'
import { sampleBelongsToProject } from '../utils/sampleScope.js'
import { sampleStore } from '../data/sampleStore.js'

export function useSampleWorkspace(allowed = true) {
  const { projectId, projectNo } = useWorkspaceProject()
  const { subjects } = useSubjectManagement()
  const validScope = computed(() => !!unref(allowed) && hasUniqueMeetingProject(projectRows, projectId.value, projectNo.value))
  const records = computed(() => validScope.value ? sampleStore.value.filter(row => sampleBelongsToProject(row, subjects.value, projectNo.value)) : [])
  return { projectId, projectNo, subjects, validScope, records }
}
