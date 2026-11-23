export function resolveLoginDestination(router, value) {
  if (typeof value !== 'string' || !/^\/(?![\/\\])/.test(value) || value.includes('\\')) return null
  const destination = router.resolve(value)
  if (!destination.matched.length || ['/login', '/activate', '/'].includes(destination.path.toLowerCase().replace(/\/+$/, '') || '/')) return null
  return destination.fullPath
}
