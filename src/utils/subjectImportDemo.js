/** Allocate two distinct identifiers for the explicit mock import. */
export function nextDemoSubjectIdentifiers(projectNo, rows, seed = Date.now()) {
  if (!projectNo) return []
  const prefix = projectNo.split('-').pop() || '001'
  const usedScreen = new Set(rows.map(row => String(row.screenNo)))
  const usedId = new Set(rows.map(row => row.id))
  let index = Math.max(31, ...rows.filter(row => row.projectNo === projectNo).map(row => Number(String(row.screenNo).split('-').pop())).filter(Number.isFinite))
  let id = seed
  return Array.from({ length: 2 }, () => {
    let screenNo
    do { screenNo = `S${prefix}-${String(++index).padStart(3, '0')}` } while (usedScreen.has(screenNo))
    usedScreen.add(screenNo)
    while (usedId.has(id)) id++
    usedId.add(id)
    return { id: id++, screenNo, index }
  })
}
