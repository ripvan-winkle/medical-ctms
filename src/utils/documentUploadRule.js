import { documentLibrary } from '../data/documentManagement.js'
import { projectRows } from '../data/projectManagement.js'
import { hasUniqueMeetingProject } from './meetingScope.js'

/** Batch targets must resolve to exactly one project and one project ID. */
export function validUploadProject(projectNo, projects = projectRows) {
  const matches = projects.filter(p => p.projectNo === projectNo)
  return matches.length === 1 && hasUniqueMeetingProject(projects, matches[0].id, projectNo)
}

/** Document names must be unambiguous within their destination folder. */
export function documentNameConflict(folder, name) {
  const value = String(name || '').trim()
  return !value || (folder?.children || []).some(node => String(node.name || '').trim() === value)
}

/**
 * 文档批量上传 —— 命名规则解析
 *
 * 规则：`<项目名 或 项目编号>_<目录>[_<子目录>…]_<文件名>.<扩展名>`
 *
 * 例：`CT-101 晚期实体瘤 I 期_01 试验方案与研究资料_研究者手册.pdf`
 *   → 项目「CT-101 晚期实体瘤 I 期」/ 目录「01 试验方案与研究资料」/ 入库文件名「研究者手册.pdf」
 *
 * 解析策略是**最长前缀匹配**（文件名里本来也可能带下划线，不能用固定段数切）：
 *  1. 去掉扩展名后按 `_` 切段；
 *  2. 从左侧开始，用「前 k 段拼接」去匹配项目（项目名 / 编号 / 台账里的名称与简称），
 *     k 由大到小，命中即「吃掉」这些段；
 *  3. 再逐级匹配目录：同样用「前 k 段拼接」在**当前节点的子文件夹**里找同名目录，
 *     命中就下钻一层 —— 所以**支持任意层级**（含「研究者文件夹（ISF）」这类子树）；
 *  4. 剩下的段拼回文件名（**前缀会被去掉**，入库用的是剩余部分）；
 *  5. 至少匹配到「项目 + 1 级目录」且剩余文件名非空，才算命中；否则由人工指定目录。
 *
 * 归一化只做「去掉所有空白 + 转小写」——这样 `01试验方案与研究资料`
 * 能对上 `01 试验方案与研究资料`，`CT-101 晚期实体瘤 I 期` 也能对上库里的项目名。
 */

/** 归一化：去空白（含全角空格）+ 转小写 */
const norm = s => String(s || '').replace(/[\s\u3000]/g, '').toLowerCase()

/** 项目节点的可匹配别名（文档库项目名 / 项目编号 / 台账名称与简称） */
function aliasesOf(projectNode) {
  const list = [projectNode.name, projectNode.projectNo]
  const row = projectRows.find(p => p.projectNo === projectNode.projectNo)
  if (row) list.push(row.name, row.shortName)
  return list.filter(Boolean).map(norm)
}

/** 文档库里的项目节点（「项目文件夹」根的直接子节点） */
export function projectNodesOf(library = documentLibrary) {
  const root = library.find(n => n.id === 'project-root')
  return root ? (root.children || []) : []
}

/**
 * 用「前 k 段拼接」在候选里找匹配，k 由大到小（最长优先）
 * @param {string[]} segs 全部段
 * @param {number} from 起始下标
 * @param {number} maxLen 单次最多吃几段
 * @param {function(string): Array} resolve 归一化 key → 所有命中项
 */
function matchBySegments(segs, from, maxLen, resolve) {
  // 至少留 1 段给文件名
  const limit = Math.min(maxLen, segs.length - from - 1)
  for (let len = limit; len >= 1; len--) {
    const key = norm(segs.slice(from, from + len).join('_'))
    const hits = resolve(key)
    if (hits.length) return { hit: hits[0], ambiguous: hits.length > 1, len }
  }
  return null
}

/**
 * 解析一个上传文件名
 * @param {string} fileName 原始文件名（含扩展名）
 * @param {object} [options]
 * @param {Array} [options.library] 目录树（默认 documentLibrary）
 * @returns {{
 *   fileName: string, matched: boolean, reason: string,
 *   projectNode: object|null, folderNode: object|null, folderPath: string[],
 *   storedName: string, segments: string[]
 * }}
 */
export function parseUploadFileName(fileName, { library = documentLibrary } = {}) {
  const raw = String(fileName || '')
  const dot = raw.lastIndexOf('.')
  const base = dot > 0 ? raw.slice(0, dot) : raw
  const ext = dot > 0 ? raw.slice(dot + 1) : ''
  const segs = base.split('_').map(s => s.trim()).filter(Boolean)

  const result = {
    fileName: raw,
    matched: false,
    ambiguous: false,
    reason: '',
    projectNode: null,
    folderNode: null,
    folderPath: [],
    storedName: raw,
    segments: segs
  }
  if (segs.length < 3) {
    result.reason = '段数不足，至少需要「项目_目录_文件名」'
    return result
  }

  const projects = projectNodesOf(library)
  const projMatch = matchBySegments(segs, 0, 4, key => projects.filter(p => aliasesOf(p).includes(key)))
  if (!projMatch) {
    result.reason = '未识别出项目（用项目名或项目编号开头）'
    return result
  }
  if (projMatch.ambiguous) { result.ambiguous = true; result.reason = '项目名称或别名不唯一，请手动选择目标目录'; return result }
  result.projectNode = projMatch.hit

  let node = projMatch.hit
  let i = projMatch.len
  const path = []
  while (i < segs.length - 1) {
    // 只读引用区不参与匹配：否则会把目标预填成「试验参与者文件夹 / S001-018…」，
    // 用户填完一堆信息才在提交时被拒。
    const m = matchBySegments(segs, i, 3, key => (node.children || [])
      .filter(c => c.nodeType === 'folder' && !isReadOnlyRef(c) && norm(c.name) === key))
    if (!m) break
    if (m.ambiguous) { result.ambiguous = true; result.reason = `目录「${m.hit.name}」不唯一，请手动选择目标目录`; return result }
    node = m.hit
    path.push(node.name)
    i += m.len
  }
  if (!path.length) {
    result.reason = `已识别项目「${projMatch.hit.name}」，但未匹配到目录`
    return result
  }
  const rest = segs.slice(i).join('_').trim()
  if (!rest) {
    result.reason = '缺少文件名（前缀之后没有内容）'
    return result
  }

  result.folderNode = node
  result.folderPath = path
  result.storedName = ext ? `${rest}.${ext}` : rest
  result.matched = true
  return result
}

/* ---------- 给「手动指定目录」用的选项与查找 ---------- */

/** 在整棵文档库里按 id 找文件夹（跨项目） */
export function findLibraryFolder(id, library = documentLibrary) {
  let hit = null
  const walk = nodes => (nodes || []).forEach(node => {
    if (hit) return
    if (node.nodeType === 'folder' && node.id === id) hit = node
    else if (node.children) walk(node.children)
  })
  walk(library)
  return hit
}

/**
 * 某个目录所属的项目编号（沿树往上找带 projectNo 的节点）
 * 批量上传可能写进别的项目，留痕要记到**目标所在项目**上。
 */
export function projectNoOfFolder(id, library = documentLibrary) {
  let found = ''
  const walk = (nodes, current) => {
    for (const node of nodes || []) {
      if (node.nodeType !== 'folder') continue
      const no = node.projectNo || current
      if (node.id === id) { found = no; return }
      if (node.children) { walk(node.children, no); if (found) return }
    }
  }
  walk(library, '')
  return found
}

/** 文件夹的层级路径文本，如「CT-101 晚期实体瘤 I 期 / 01 试验方案与研究资料」 */
export function folderPathText(id, library = documentLibrary) {
  const trail = []
  let hit = null
  const walk = (nodes, parents) => {
    for (const node of nodes || []) {
      if (node.nodeType !== 'folder') continue
      if (node.id === id) {
        hit = node
        // 顶层「项目文件夹」只是容器，不写进路径
        trail.push(...parents.filter(p => p.id !== 'project-root').map(p => p.name), node.name)
        return
      }
      if (node.children) { walk(node.children, [...parents, node]); if (hit) return }
    }
  }
  walk(library, [])
  return trail.join(' / ')
}

/**
 * 手动指定目录用的级联选项（项目 → 目录 → 子目录…，任意层级）
 * ⚠️ 只列项目文件夹下的目录；机构公共资料是只读引用区，不作为上传目标。
 */
/**
 * 只读引用区节点：机构公共资料（平台维护）与试验参与者文件夹
 * （源文件唯一写入口在「试验参与者管理 → 试验参与者详情 → 试验参与者文件」）。
 *
 * 这类目录**不作为上传目标**：提交时 `isRowLocked` 会兜底拦下，
 * 但让用户先选中、再被拒是糟糕的交互，所以在「可选项」层面就摘掉。
 */
export function isReadOnlyRef(node) {
  return Boolean(node && (node.readOnly || node.scope === 'institution' || node.scope === 'subject'))
}

/** Resolve a unique document in the visible tree, including inherited read-only scope. */
export function inspectDocumentFile(id, library = documentLibrary) {
  if (!id || Array.isArray(id)) return null
  const matches = []
  const walk = (nodes, projectNo, locked, institution) => {
    for (const node of nodes || []) {
      const owner = node.projectNo || projectNo
      const readonly = locked || isReadOnlyRef(node)
      const publicRef = institution || node.scope === 'institution'
      if (node.nodeType === 'file' && node.id === id) matches.push({ node, projectNo: owner, locked: readonly, institution: publicRef })
      walk(node.children, owner, readonly, publicRef)
    }
  }
  walk(library, '', false, false)
  return matches.length === 1 ? matches[0] : null
}

/** Resolve the actual target and its ancestors in the full shared library. */
export function inspectUploadTarget(id, library = documentLibrary) {
  const matches = []
  const walk = (nodes, projectNo, locked) => {
    for (const node of nodes || []) {
      if (node.nodeType !== 'folder') continue
      const nextProject = node.projectNo || projectNo
      const nextLocked = locked || isReadOnlyRef(node)
      if (node.id === id) matches.push({ node, projectNo: nextProject, locked: nextLocked })
      walk(node.children, nextProject, nextLocked)
    }
  }
  walk(library, '', false)
  return matches.length === 1 ? matches[0] : null
}

/** Add one batch upload to the shared tree and mirror it into an open local project tree. */
export function appendBatchUpload({ sharedLibrary, localLibrary, targetId, currentProjectNo, file, updatedAt }) {
  const target = inspectUploadTarget(targetId, sharedLibrary)
  if (!target || !target.projectNo || target.locked || !file) return null
  target.node.children = target.node.children || []
  target.node.children.push(file)
  target.node.updatedAt = updatedAt
  if (target.projectNo === currentProjectNo) {
    const local = inspectUploadTarget(targetId, localLibrary)
    if (local && !local.locked && local.projectNo === currentProjectNo && local.node !== target.node) {
      local.node.children = local.node.children || []
      local.node.children.push(JSON.parse(JSON.stringify(file)))
      local.node.updatedAt = updatedAt
    }
  }
  return target
}

export function uploadTargetOptions(library = documentLibrary) {
  const toOptions = nodes => nodes.map(node => ({
    id: node.id,
    name: nodes.filter(sibling => norm(sibling.name) === norm(node.name)).length > 1 ? `${node.name}（标识：${node.id}）` : node.name,
    children: toOptions((node.children || []).filter(c => c.nodeType === 'folder' && !isReadOnlyRef(c)))
  }))
  return toOptions(projectNodesOf(library))
}

/**
 * 构造一个上传文件节点（单份上传与批量上传共用，避免两套字段口径）
 * @param {object} p
 * @param {string} p.name 入库文件名
 * @param {string} p.version 版本号
 * @param {string} p.versionDate 版本日期
 * @param {string} p.owner 维护人
 * @param {string} p.updatedAt 时间戳 YYYY-MM-DD HH:mm
 * @param {boolean} p.autoArchive 是否自动归档
 * @param {string} p.status 非自动归档时的状态
 * @param {string} p.remark 版本说明
 * @param {string} [p.source='手工上传']
 */
export function buildUploadFileNode({
  name, version = 'V1.0', versionDate, owner, updatedAt,
  autoArchive = false, status = '生效', remark = '', source = '手工上传'
}) {
  const part = String(name).split('.').pop()
  const ext = part && part !== name ? part.toLowerCase() : 'file'
  return {
    id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    nodeType: 'file',
    ext,
    size: '1.2 MB',
    version,
    versionDate,
    owner,
    updatedAt,
    status: autoArchive ? '已归档' : status,
    archived: Boolean(autoArchive),
    autoArchive: Boolean(autoArchive),
    source,
    versions: [{ version, date: versionDate, owner, remark: remark || '首次上传', current: true }],
    history: [{ time: updatedAt, user: owner, action: autoArchive ? '上传文档并自动归档' : '上传文档' }]
  }
}

/** 上传界面上展示的规则示例（改规则时同步改这里） */
export const UPLOAD_RULE_EXAMPLE = {
  sample: 'CT-101 晚期实体瘤 I 期_01 试验方案与研究资料_研究者手册.pdf',
  parts: [
    { text: 'CT-101 晚期实体瘤 I 期', label: '项目名（或项目编号 CTMS-2026-001）' },
    { text: '01 试验方案与研究资料', label: '目录（可多级，用 _ 继续往下写）' },
    { text: '研究者手册.pdf', label: '入库文件名（前缀会被去掉）' }
  ],
  note: '目录支持任意层级，例如「…_研究者文件夹（ISF）_01 研究者资质_PI 资质_简历.pdf」'
}
