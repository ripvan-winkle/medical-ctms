/**
 * 项目 TMF 文件清单（带所属目录名）—— 2026-10-27
 *
 * `projectFilesOf` 返回的是叶子文件节点，**不带所属目录名**，直接拿来展示「分类」列会是空的。
 * 这里走一遍树，把父目录名带上；并且只取 TMF 子树（ISF 研究者文件夹单独归集，不重复算）。
 */
import { documentLibrary } from '../data/documentManagement.js'
import { findProjectFolderNode } from './fileUtils.js'

function collect(node, folder, out) {
  for (const n of node?.children || []) {
    if (n.nodeType === 'file') out.push({ ...n, category: folder || n.category || '' })
    else collect(n, n.name || folder, out)
  }
  return out
}

/** @returns {Array<{name, category, version, owner, status}>} */
export function tmfFilesOf(projectNo) {
  if (!projectNo) return []
  const root = findProjectFolderNode(documentLibrary, projectNo)
  if (!root) return []
  const roots = (root.children || []).filter(n => (n.scope || 'tmf') === 'tmf')
  return roots.flatMap(node => collect(node, node.name || '', []))
}

/** 与递交最相关的几类优先：方案 / 知情同意 / 资质 / 批件 */
const KEY_WORDS = ['方案', '知情同意', 'ICF', '资质', 'GCP', '授权', '保险', '批件']

export function sortByRelevance(files) {
  const weight = f => {
    const t = `${f.name || ''}${f.category || ''}`
    const i = KEY_WORDS.findIndex(k => t.includes(k))
    return i === -1 ? 99 : i
  }
  return [...files].sort((a, b) => weight(a) - weight(b))
}
