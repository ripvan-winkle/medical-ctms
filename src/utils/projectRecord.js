/** Resolve a detail link using the project ID, never its mutable or repeated project number. */
export function findProjectById(projects, record) {
  if (record === null || record === undefined || String(record) === '') return null
  return projects.find(project => project.id != null && String(project.id) === String(record)) || null
}
