import { onBeforeUnmount } from 'vue'
import { useRoute } from 'vue-router'
import { useRoleManagement } from './useRoleManagement.js'

export function closingContextMatches(opened, current) {
  return !!opened && !!current && opened.editable && current.mounted && current.active && current.editable &&
    !!current.projectNo && opened.project === current.project && opened.projectNo === current.projectNo &&
    opened.role === current.role && opened.route === current.route
}

export function useClosingActionContext(props) {
  const route = useRoute()
  const { role } = useRoleManagement()
  let mounted = true
  onBeforeUnmount(() => { mounted = false })
  const current = () => ({ project: props.project, projectNo: props.project?.projectNo || '', role: role.value, route: route.fullPath, active: props.active, editable: props.editable, mounted })
  return { capture: current, matches: opened => closingContextMatches(opened, current()) }
}
