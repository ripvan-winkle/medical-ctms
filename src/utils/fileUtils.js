/**
 * 文件相关工具函数（全站共用）
 *
 * 抽取自归档相关视图中重复的目录树扁平化，
 * 以及 ApplicationDialog 中重复的附件大小格式化。
 */

/**
 * 把档案目录树（nodeType: 'folder' | 'file'）扁平化为文件数组
 * @param {Array} nodes 目录节点
 * @param {Array} result 累积结果（递归用）
 * @returns {Array} 文件节点数组
 */
export function flattenFileTree(nodes, result = []) {
  for (const node of nodes || []) {
    if (node.nodeType === 'file') result.push(node)
    if (node.children) flattenFileTree(node.children, result)
  }
  return result
}

/**
 * 按项目编号在档案目录树中定位「项目文件夹」节点
 *
 * ⚠️ 不要写成 `library.find(n => n.children?.some(c => c.projectNo === no))` ——
 * `documentLibrary` 是**单根树**（顶层只有一个「项目文件夹」根节点），
 * 上面那种写法无论传哪个项目号都会命中根节点，进而把**所有项目**的文件都列出来。
 *
 * @param {Array} nodes 目录节点（可传根数组或某个节点的 children）
 * @param {string} projectNo 项目编号
 * @returns {object|null} 项目文件夹节点
 */
export function findProjectFolderNode(nodes, projectNo) {
  if (!projectNo) return null
  for (const node of nodes || []) {
    if (node.nodeType === 'folder' && node.projectNo === projectNo) return node
    const hit = findProjectFolderNode(node.children, projectNo)
    if (hit) return hit
  }
  return null
}

/**
 * 取某个项目下**指定文件体系**的子树根节点
 *
 * 一个项目节点下可以挂多套文件体系（`scope` 区分）：
 *  - 缺省（无 `scope`）= **TMF 试验主文件**，即 01~08 项目目录（这些是并列的多个根，本函数返回 null）
 *  - `'isf'` = **研究者文件夹（ISF）**，一个独立子树
 * ⇒ 需要 ISF 子树时用本函数，需要 TMF 目录列表时直接读 `项目节点.children`。
 *
 * @param {Array} library 档案目录树（通常是 documentLibrary）
 * @param {string} projectNo 项目编号
 * @param {string} scope 文件体系标识
 * @returns {object|null} 子树根节点
 */
export function projectScopeRoot(library, projectNo, scope) {
  const folder = findProjectFolderNode(library, projectNo)
  if (!folder) return null
  return (folder.children || []).find(n => (n.scope || 'tmf') === scope) || null
}

/**
 * 取某个项目下**某个文件体系**的全部文件（扁平）
 *
 * ⚠️ 默认只统计 TMF：ISF（`scope:'isf'`）是另一套体系，
 *    混进来会让「TMF 完整率」「归档文件明细」把 ISF 文件也算上。
 *
 * @param {Array} library 档案目录树（通常是 documentLibrary）
 * @param {string} projectNo 项目编号
 * @param {object} [options]
 * @param {string} [options.scope='tmf'] 文件体系（'tmf' | 'isf'）
 * @returns {Array} 该体系下的文件节点数组
 */
export function projectFilesOf(library, projectNo, { scope = 'tmf' } = {}) {
  const folder = findProjectFolderNode(library, projectNo)
  if (!folder) return []
  const roots = (folder.children || []).filter(n => (n.scope || 'tmf') === scope)
  return roots.flatMap(node => flattenFileTree([node]))
}

/**
 * 附件大小格式化：字节 → KB / MB
 * @param {number} size 字节数
 * @returns {string} 如「128 KB」「4.8 MB」，无值返回「—」
 */
export function formatFileSize(size) {
  if (!size) return '—'
  if (size < 1024 * 1024) return `${Math.max(1, Math.round(size / 1024))} KB`
  return `${(size / 1024 / 1024).toFixed(1)} MB`
}

/** Locate all matching folders, so ambiguous ownership can be shown explicitly. */
export function projectFolderMatches(library, projectNo) {
  if (!projectNo) return []
  const matches = []
  const visit = nodes => {
    for (const node of nodes || []) {
      if (node.nodeType === 'folder' && node.projectNo === projectNo) matches.push(node)
      visit(node.children)
    }
  }
  visit(library)
  return matches
}

export function projectFilesForUniqueFolder(library, projectNo, { scope = 'tmf' } = {}) {
  const matches = projectFolderMatches(library, projectNo)
  if (matches.length !== 1) return []
  return (matches[0].children || []).filter(node => (node.scope || 'tmf') === scope).flatMap(node => flattenFileTree([node]))
}

/** Map the original file objects to their directory paths within a unique project scope. */
export function projectFileDirectoriesForUniqueFolder(library, projectNo, { scope = 'tmf' } = {}) {
  const matches = projectFolderMatches(library, projectNo)
  const directories = new Map()
  if (matches.length !== 1) return directories
  const visit = (nodes, path) => {
    for (const node of nodes || []) {
      if (node.nodeType === 'file') directories.set(node, path.join(' / '))
      else if (node.nodeType === 'folder') visit(node.children, [...path, node.name])
    }
  }
  visit((matches[0].children || []).filter(node => (node.scope || 'tmf') === scope), [])
  return directories
}
