/**
 * 试验参与者文件（Subject File / 源文件）—— **单一数据来源**
 *
 * 抽取自 `remoteMonitoring.js`：试验参与者文件原本只存在于远程监查模块内部，
 * 而它同时被两个地方需要：
 *   · 远程监查 → 试验参与者文件夹（按授权只读阅览 + 脱敏/水印/留痕）
 *   · 试验参与者管理 → 试验参与者详情「文件」页签（按试验参与者查看自己的文件册）
 * ⇒ 抽成独立模块，两边读同一份数据。
 *
 * 节点形状与 `documentManagement.js` 对齐（`nodeType` / `updatedAt` /
 * `versions[]` / `history[{time,user,action}]`），这样两个模块的表格与
 * 历史记录组件可以共用同一套字段口径。
 *
 * ⚠️ 试验参与者文件**不进 TMF 目录树**：它是逐试验参与者的源文件（001 有 14 册），
 *    粒度与 TMF（中心级）不同，塞进文档管理会把树撑爆。
 *    TMF 侧只保留**中心级**空表/模板（见文档管理 `04 试验参与者相关`）。
 *
 * ⚠️ `subject` 必须挂在**每个节点**上（不只根节点）：拖拽文件时要校验
 *    「只能在本试验参与者的目录内移动」，跨试验参与者移动是数据完整性问题。
 */

import { reactive } from 'vue'

/** 从文件名推断扩展名（与文档管理同口径） */
function extOf(name) {
  const part = String(name).split('.').pop()
  return part && part !== name ? part.toLowerCase() : 'file'
}

/**
 * 造一个试验参与者文件节点
 * @param {string} id
 * @param {string} name 文件名
 * @param {string} category 文件类别（知情同意书 / 检验报告 / 病程记录 …）
 * @param {string} owner 上传人
 * @param {string} updatedAt 最后更新（YYYY-MM-DD HH:mm）
 * @param {string} sensitivity 敏感级别
 */
function subjectFile(id, name, category, owner, updatedAt, sensitivity = '含身份信息') {
  const date = String(updatedAt).slice(0, 10)
  return {
    id,
    name,
    nodeType: 'file',
    ext: extOf(name),
    category,
    version: 'V1.0',
    versionDate: date,
    owner,
    updatedAt,
    status: '生效',
    archived: false,
    autoArchive: false,
    source: 'CRC 上传',
    sensitivity,
    versions: [{ version: 'V1.0', date, owner, remark: '首次上传', current: true }],
    history: [
      { time: updatedAt, user: owner, action: '上传 V1.0' },
      { time: `${date} 18:00`, user: '质控管理员', action: '复核归档完成' }
    ]
  }
}

/** 造一个试验参与者文件夹节点（根节点带 subject，子节点也带） */
const subjectFolderSeed = (subject, index, label, files, children = []) => ({
  id: `SF-${subject}-${index}`,
  subject,
  name: label,
  nodeType: 'folder',
  category: '试验参与者文件目录',
  children: [...children, ...files]
})

/** 子文件夹节点（保持与根节点同一套字段） */
const subjectSubFolder = (subject, id, label, files = []) => ({
  id,
  subject,
  name: label,
  nodeType: 'folder',
  category: '试验参与者文件目录',
  children: [...files]
})

/**
 * ⚠️ 必须是 `reactive`：远程监查的目录维护直接读写这棵树，
 *    普通数组上改字段**不会触发重渲染**（本仓库踩过）。
 */
export const subjectFolders = reactive([
  subjectFolderSeed('S001-018', 1, '01 知情同意', [subjectFile('SF-F-001', 'ICF_V3.0_签署页.pdf', '知情同意书', '赵某', '2026-08-18 09:41')]),
  subjectFolderSeed('S001-018', 2, '02 筛选与基线', [subjectFile('SF-F-002', '基线血常规.pdf', '检验报告', '赵某', '2026-08-18 11:23'), subjectFile('SF-F-003', '基线CT报告.pdf', '检查报告', '赵某', '2026-08-19 15:02')], [
    subjectSubFolder('S001-018', 'SF-S001-018-2-1', '02-1 实验室检查', [subjectFile('SF-F-002B', '筛选期尿常规.pdf', '检验报告', '赵某', '2026-08-18 11:40')]),
    subjectSubFolder('S001-018', 'SF-S001-018-2-2', '02-2 影像资料', [])
  ]),
  subjectFolderSeed('S001-018', 3, '03 访视与安全性', [
    subjectFile('SF-F-004', 'C1D1病程记录.pdf', '病程记录', '赵某', '2026-08-25 17:30'),
    // 给药记录 —— 「试验用药」监查范围的复核内容（S001-018 给药中，已完成 C1D1/C2D1）
    subjectFile('SF-F-004A', 'C1D1给药记录.pdf', '给药记录', '赵某', '2026-08-21 10:18'),
    subjectFile('SF-F-004B', 'C2D1给药记录.pdf', '给药记录', '赵某', '2026-09-01 10:42')
  ]),
  subjectFolderSeed('S001-019', 1, '01 知情同意', [subjectFile('SF-F-005', 'ICF_V3.0_签署页.pdf', '知情同意书', '赵某', '2026-08-21 10:15')]),
  subjectFolderSeed('S001-019', 2, '02 筛选与基线', [subjectFile('SF-F-006', '筛选期肝肾功能.pdf', '检验报告', '赵某', '2026-08-22 13:28')]),
  subjectFolderSeed('S001-020', 1, '01 知情同意', [subjectFile('SF-F-007', 'ICF_V3.0_签署页.pdf', '知情同意书', '赵某', '2026-08-26 09:12')]),
  subjectFolderSeed('S001-020', 2, '02 筛选与基线', [subjectFile('SF-F-008', '筛选期血常规.pdf', '检验报告', '赵某', '2026-08-27 10:44'), subjectFile('SF-F-009', '十二导联心电图.pdf', '检查报告', '赵某', '2026-08-28 14:18')]),
  subjectFolderSeed('S001-021', 1, '01 知情同意', [subjectFile('SF-F-010', 'ICF_V3.0_签署页.pdf', '知情同意书', '赵某', '2026-08-30 10:26')]),
  subjectFolderSeed('S001-021', 2, '02 筛选与基线', []),
  subjectFolderSeed('S001-022', 1, '01 知情同意', [subjectFile('SF-F-011', 'ICF_V3.0_签署页.pdf', '知情同意书', '赵某', '2026-08-19 09:18')]),
  subjectFolderSeed('S001-022', 2, '02 筛选与基线', [subjectFile('SF-F-012', '基线评估汇总.pdf', '源文件', '赵某', '2026-08-24 16:20')]),
  subjectFolderSeed('S001-023', 1, '01 知情同意', [subjectFile('SF-F-013', 'ICF_V3.0_签署页.pdf', '知情同意书', '杨某', '2026-07-18 13:05')]),
  subjectFolderSeed('S001-024', 1, '03 访视与安全性', [subjectFile('SF-F-014', '提前终止访视记录.pdf', '病程记录', '赵某', '2026-09-01 16:10')]),
  subjectFolderSeed('S001-025', 1, '03 访视与安全性', [subjectFile('SF-F-015', '研究结束访视记录.pdf', '病程记录', '杨某', '2026-08-30 16:10')]),
  subjectFolderSeed('S001-026', 1, '01 知情同意', []),
  subjectFolderSeed('S001-027', 1, '02 筛选与基线', [subjectFile('SF-F-016', '基线检查汇总.pdf', '源文件', '赵某', '2026-08-16 16:40')]),
  subjectFolderSeed('S001-028', 1, '03 访视与安全性', [subjectFile('SF-F-017', '安全随访联系记录.pdf', '随访记录', '杨某', '2026-09-02 10:30')]),
  subjectFolderSeed('S001-029', 1, '02 筛选与基线', [subjectFile('SF-F-018', '基线实验室检查.pdf', '检验报告', '陈某', '2026-09-03 11:20')]),
  subjectFolderSeed('S001-030', 1, '03 访视与安全性', [subjectFile('SF-F-019', 'C1D1给药记录.pdf', '给药记录', '赵某', '2026-08-21 17:20')]),
  subjectFolderSeed('S001-031', 1, '03 访视与安全性', [subjectFile('SF-F-020', '研究结束访视记录.pdf', '病程记录', '杨某', '2026-08-25 15:45')]),
  // S001-032 / S001-033 均为「筛选失败」，但都已签署知情同意
  //（见 subjectManagement 的 icfDate 与 history 里的「完成知情同意」时间）。
  // 种子此前漏了这两位 ⇒ 试验参与者文件夹下会出现两个空目录。
  // 文件时间均取自台账：ICF 不晚于 icfDate，检验报告早于筛选失败时间。
  subjectFolderSeed('S001-032', 1, '01 知情同意', [subjectFile('SF-F-021', 'ICF_V3.0_签署页.pdf', '知情同意书', '赵某', '2026-08-30 09:12')]),
  subjectFolderSeed('S001-032', 2, '02 筛选与基线', [subjectFile('SF-F-022', '筛选期肾功能报告.pdf', '检验报告', '赵某', '2026-09-01 16:20')]),
  subjectFolderSeed('S001-033', 1, '01 知情同意', [subjectFile('SF-F-023', 'ICF_V3.0_签署页.pdf', '知情同意书', '赵某', '2026-09-01 10:05')])
])

/* ---------- 读取辅助（两边共用，避免各写一份过滤逻辑） ---------- */

/** 某位试验参与者的文件目录（按试验参与者编号过滤） */
export function subjectFoldersOf(subjectNo) {
  return subjectFolders.filter(item => item.subject === subjectNo)
}

/** 递归统计一棵试验参与者文件夹树里的文件数 */
export function countSubjectFiles(nodes) {
  let total = 0
  for (const node of nodes || []) {
    if (node.nodeType === 'file') total += 1
    else total += countSubjectFiles(node.children)
  }
  return total
}

/** 某位试验参与者的文件总数 */
export function subjectFileCount(subjectNo) {
  return countSubjectFiles(subjectFoldersOf(subjectNo))
}

/**
 * 标准一级目录 —— 每位试验参与者文件册的固定结构。
 *
 * ⚠️ 2026-10-22 起「新建目录」入口已移除，一级目录由系统预置 ⇒
 *    新增参与者 / 首次打开文件页签时必须确保这套目录存在，
 *    否则文件页签既没有目录、又没有新建入口，会变成死路。
 */
export const STANDARD_SUBJECT_FOLDERS = ['01 知情同意', '02 筛选与基线', '03 访视与安全性']

/**
 * 确保某位试验参与者有标准一级目录（幂等）。
 * 已有任何目录时不做任何事 —— 不覆盖历史结构（有的参与者只归档了 1~2 个目录）。
 * @returns {boolean} 是否本次新建了目录
 */
export function ensureSubjectFileBook(subjectNo) {
  if (!subjectNo) return false
  if (subjectFoldersOf(subjectNo).length > 0) return false
  STANDARD_SUBJECT_FOLDERS.forEach((name, i) => {
    subjectFolders.push(subjectFolderSeed(subjectNo, i + 1, name, []))
  })
  return true
}

/* ---------- 写操作 ----------
 * ⚠️ **唯一写入口在「试验参与者管理 → 试验参与者详情 → 试验参与者文件」**；
 *    远程监查只读阅览（需求 2.1.8 的「增删改」对象是**目录**，文件本体不归它管）。
 *
 * 源文件是核查第一现场，所以这里的规则比 TMF 侧更严：
 *  · 上传即**受控**（`archived: true` + `status: '受控'`）
 *  · **不提供物理删除**，只能「作废」（记录与版本全部保留，`voided: true`）
 *  · 每次写操作都追加 `history`（谁、何时、做了什么）
 */

/** 试验参与者文件的类别（上传时选，用于与远程监查的脱敏策略对齐） */
export const SUBJECT_FILE_CATEGORIES = [
  '知情同意书',
  '检验报告',
  '检查报告',
  '病程记录',
  '源文件',
  '随访记录',
  '给药记录',
  '其他'
]

/** ICF 校验要认的类别 */
export const ICF_CATEGORY = '知情同意书'

let seq = 0
const nextId = prefix => `${prefix}-${Date.now()}-${(seq += 1)}`

const nowText = () => {
  const d = new Date()
  const p = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

/** 在整棵试验参与者文件树里按 id 找节点（文件夹或文件），返回 { node, parent, subject } */
export function findSubjectNode(id) {
  let hit = null
  const walk = (nodes, parent, subject) => {
    for (const node of nodes || []) {
      if (hit) return
      const own = node.subject || subject
      if (node.id === id) { hit = { node, parent, subject: own }; return }
      if (node.children) { walk(node.children, node, own); if (hit) return }
    }
  }
  walk(subjectFolders, null, '')
  return hit
}

/** 某目录（含子目录）里的文件数 —— 用于「含文件的目录不可删」 */
export function countFilesIn(nodes) {
  let total = 0
  for (const node of nodes || []) {
    if (node.nodeType === 'file') total += 1
    else total += countFilesIn(node.children)
  }
  return total
}

/** 新增目录（挂到 parentId 下；parentId 为空则新建一个顶层目录） */
export function addSubjectFolder(subjectNo, parentId, name) {
  const node = {
    id: nextId('SF'),
    subject: subjectNo,
    name,
    nodeType: 'folder',
    category: '试验参与者文件目录',
    updatedAt: nowText(),
    children: []
  }
  const found = parentId ? findSubjectNode(parentId) : null
  if (found && found.node.nodeType === 'folder') {
    found.node.children = found.node.children || []
    found.node.children.push(node)
    found.node.updatedAt = node.updatedAt
  } else {
    subjectFolders.push(node)
  }
  return node
}

/** 重命名目录 */
export function renameSubjectFolder(folderId, name) {
  const found = findSubjectNode(folderId)
  if (!found || found.node.nodeType !== 'folder') return null
  found.node.name = name
  found.node.updatedAt = nowText()
  return found.node
}

/**
 * 删除目录
 * ⚠️ 只在**目录为空**时允许 —— 里面还有文件（含子目录里的）就拦下，
 *    源文件不能因为删目录而被连带删掉。
 * @returns {{ ok: boolean, why?: string, inner?: number }}
 */
export function removeSubjectFolder(folderId) {
  const found = findSubjectNode(folderId)
  if (!found || found.node.nodeType !== 'folder') return { ok: false, why: '目录不存在' }
  const inner = countFilesIn(found.node.children)
  if (inner > 0) return { ok: false, why: `目录内还有 ${inner} 份文件，请先移出或作废后保留记录`, inner }
  if (found.parent) {
    const i = found.parent.children.findIndex(c => c.id === folderId)
    if (i >= 0) found.parent.children.splice(i, 1)
  } else {
    const i = subjectFolders.findIndex(c => c.id === folderId)
    if (i >= 0) subjectFolders.splice(i, 1)
  }
  return { ok: true }
}

/**
 * 上传试验参与者源文件（到指定目录）
 * @param {string} folderId 目标目录
 * @param {object} p { name, category, version, versionDate, owner, signedDate, remark }
 */
export function addSubjectFile(folderId, p) {
  const found = findSubjectNode(folderId)
  if (!found || found.node.nodeType !== 'folder') return null
  const time = nowText()
  const date = p.versionDate || time.slice(0, 10)
  const file = {
    id: nextId('SF-F'),
    subject: found.subject,
    name: p.name,
    nodeType: 'file',
    ext: extOf(p.name),
    category: p.category,
    version: p.version || 'V1.0',
    versionDate: date,
    owner: p.owner,
    updatedAt: time,
    // 源文件上传即受控：不可删除，只能作废
    status: '受控',
    archived: true,
    autoArchive: true,
    source: 'CRC 上传',
    sensitivity: p.category === ICF_CATEGORY ? '含身份信息' : '含身份信息',
    signedDate: p.signedDate || '',
    versions: [{ version: p.version || 'V1.0', date, owner: p.owner, remark: p.remark || '首次上传', current: true }],
    history: [
      { time, user: p.owner, action: '上传 V1.0（受控）' },
      ...(p.signedDate ? [{ time, user: p.owner, action: `登记签署日期 ${p.signedDate}` }] : [])
    ]
  }
  found.node.children = found.node.children || []
  found.node.children.push(file)
  found.node.updatedAt = time
  return file
}

/** 上传新版本（旧版本保留为历史版本，不删除） */
export function addSubjectFileVersion(fileId, p) {
  const found = findSubjectNode(fileId)
  if (!found || found.node.nodeType !== 'file') return null
  const file = found.node
  const time = nowText()
  const date = p.versionDate || time.slice(0, 10)
  file.versions.forEach(v => { v.current = false })
  file.versions.unshift({ version: p.version, date, owner: p.owner, remark: p.remark || '上传新版本', current: true })
  file.version = p.version
  file.versionDate = date
  file.owner = p.owner
  file.updatedAt = time
  if (p.signedDate) file.signedDate = p.signedDate
  file.history = file.history || []
  file.history.unshift({ time, user: p.owner, action: `上传新版本 ${p.version}${p.signedDate ? `（签署日期 ${p.signedDate}）` : ''}` })
  return file
}

/**
 * 作废文件（**不是删除**）
 * 记录、版本与历史全部保留，只是标记为作废并在阅览侧显式提示。
 */
export function voidSubjectFile(fileId, reason, operator) {
  const found = findSubjectNode(fileId)
  if (!found || found.node.nodeType !== 'file') return null
  const file = found.node
  if (file.voided) return file
  const time = nowText()
  file.voided = true
  file.status = '作废'
  file.voidReason = reason || ''
  file.voidedAt = time
  file.voidedBy = operator
  file.updatedAt = time
  file.history = file.history || []
  file.history.unshift({ time, user: operator, action: `作废：${reason || '未填写原因'}（记录保留，未删除）` })
  return file
}

/**
 * ICF 签署日期校验（GCP 2020 第二十三条）
 *
 * 知情同意书必须在**任何试验相关操作之前**签署 ⇒ 文件记录的签署日期
 * **不得晚于**试验参与者档案里登记的 `icfDate`。
 * @returns {{ ok: boolean, why?: string }}
 */
export function checkIcfSignedDate(category, signedDate, subjectIcfDate) {
  if (category !== ICF_CATEGORY) return { ok: true }
  if (!signedDate) return { ok: false, why: '知情同意书必须填写签署日期（GCP 2020 第二十三条）' }
  if (!subjectIcfDate) {
    return { ok: false, why: '试验参与者档案尚未登记「知情同意日期」，请先在试验参与者信息中补录后再上传' }
  }
  if (String(signedDate) > String(subjectIcfDate)) {
    return { ok: false, why: `签署日期 ${signedDate} 晚于台账登记的知情同意日期 ${subjectIcfDate}，属方案偏离，请核对` }
  }
  return { ok: true }
}
