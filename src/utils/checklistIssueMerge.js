/** Preserve existing issue histories and add only previously unrecorded failures. */
export function mergeChecklistIssues(existing, generated, previousTemplate, nextTemplate) {
  const rows = (existing || []).map(row => row.source === 'checklist' && !row.templateId ? { ...row, templateId: previousTemplate } : row)
  for (const candidate of generated) {
    const hasMatch = rows.some(row => row.source === 'checklist' && String(row.id ?? row.label) === String(candidate.id ?? candidate.label) && row.templateId === nextTemplate)
    if (!hasMatch) rows.push({ ...candidate, templateId: nextTemplate })
  }
  return rows
}
