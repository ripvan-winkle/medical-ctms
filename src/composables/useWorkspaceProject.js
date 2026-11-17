import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { projectRows } from '../data/projectManagement.js'

/** The path identifies the project. Query labels never override that identity. */
export function useWorkspaceProject() {
  const route = useRoute()
  const projectId = computed(() => String(route.params.projectId || ''))
  const sourceProject = computed(() => projectId.value
    ? projectRows.find(project => String(project.id) === projectId.value) || null
    : null)
  const currentProject = computed(() => {
    const project = sourceProject.value
    if (!project) return null
    return {
      id: projectId.value,
      projectNo: project.projectNo,
      projectName: project.name,
      shortName: project.shortName || project.name,
      name: project.name
    }
  })
  const projectNo = computed(() => sourceProject.value?.projectNo || '')
  const projectName = computed(() => sourceProject.value?.name || '')
  return { projectId, currentProject, projectNo, projectName }
}
