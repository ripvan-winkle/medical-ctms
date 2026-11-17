// Compare corresponding lines; this is deliberately not an insertion-aware LCS diff.
export function compareVersionLines(oldText, newText) {
  const oldLines = String(oldText ?? '').split('\n')
  const newLines = String(newText ?? '').split('\n')
  const left = [], right = []
  for (let i = 0; i < Math.max(oldLines.length, newLines.length); i++) {
    const oldLine = i < oldLines.length ? oldLines[i] : null
    const newLine = i < newLines.length ? newLines[i] : null
    const dirty = oldLine !== newLine
    left.push({ no: i + 1, text: oldLine, empty: oldLine === null, dirty })
    right.push({ no: i + 1, text: newLine, empty: newLine === null, dirty })
  }
  return { left, right }
}
