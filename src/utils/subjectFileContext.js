/** A file or folder ID must identify exactly one node in the whole file book. */
export function uniqueSubjectFileNode(roots, id) {
  if (!id) return null
  const matches = []
  const walk = (nodes, subject) => {
    for (const node of nodes || []) {
      const owner = node.subject || subject
      if (node.id === id) matches.push({ node, subject: owner })
      walk(node.children, owner)
    }
  }
  walk(roots, '')
  return matches.length === 1 ? matches[0] : null
}
export function subjectFileContextError({ allowed, projectNo, subject, openedSubject, subjectSnapshot, target, openedTarget, targetSnapshot, mode }) {
  if (!allowed || !subject || subject !== openedSubject || subject.projectNo !== projectNo) return '项目、权限或试验参与者已变化，请重新打开'
  if (JSON.stringify({ projectNo: subject.projectNo, screenNo: subject.screenNo, name: subject.name, icfDate: subject.icfDate }) !== subjectSnapshot) return '试验参与者信息已变化，请重新打开'
  if (!target || target.subject !== subject.screenNo || target.node !== openedTarget || JSON.stringify(target.node) !== targetSnapshot) return '目标文件或目录已变化，请重新打开'
  if (mode === 'version' && (target.node.nodeType !== 'file' || target.node.voided)) return '目标文件已作废或不可用'
  if (mode === 'new' && target.node.nodeType !== 'folder') return '目标目录不可用'
  return ''
}
