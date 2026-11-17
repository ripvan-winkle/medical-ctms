import { documentLibrary } from './documentManagement.js'
import { findProjectFolderNode, formatFileSize } from '../utils/fileUtils.js'

/**
 * 立项资料 → TMF / ISF 归档链路
 *
 * 痛点：立项资料清单（项目管理 · 立项资料）与文档库里的 TMF 目录是**同一批文件**
 * （方案、IB、知情同意书、PI 简历、授权分工表、伦理批件…），改造前**没有任何关联** ——
 * 立项时上传一遍，项目跑起来又在文档管理里手工录一遍，两边版本迟早会飘。
 *
 * 现在把这条关系**变成数据**：
 *   立项批准 → 清单里已上传的文件按 `APPLICATION_TMF_MAP` 落到 TMF / ISF 对应目录，
 *   来源标记 `source: '立项资料同步'`，并在文件上写 `applicationKey` 作为**幂等标记**。
 *
 * ⚠️ 两条硬规则：
 *  1. **不复制已存在的文件**。同一个 `applicationKey` 在目标目录里已经有一份
 *     （种子数据里就是当年立项归档来的）就只做「已关联」，绝不新增副本 ——
 *     否则又变成两套数据，正是本次要消掉的问题。
 *  2. **不覆盖业务数据**。只新增、只打标记，不改动已有文件的版本与状态。
 */

/**
 * 立项资料清单 key → 文档库目录
 *  · `scope: 'tmf'` → 项目节点下的 01~08 目录
 *  · `scope: 'isf'` → 「研究者文件夹（ISF）」子树（研究者资质 / 授权与分工 / 实验室与检查）
 *  · 未列入的 key 表示 TMF 里没有对应目录，保持只存在于立项资料（会在结果里报「未映射」）
 */
export const APPLICATION_TMF_MAP = {
  // ---- 试验方案与研究资料 ----
  protocol: { scope: 'tmf', path: ['01 试验方案与研究资料'] },
  ib: { scope: 'tmf', path: ['01 试验方案与研究资料'] },
  drug_test: { scope: 'tmf', path: ['01 试验方案与研究资料'] },
  drug_label: { scope: 'tmf', path: ['01 试验方案与研究资料'] },
  device_test: { scope: 'tmf', path: ['01 试验方案与研究资料'] },
  device_ib: { scope: 'tmf', path: ['01 试验方案与研究资料'] },
  ivd_test: { scope: 'tmf', path: ['01 试验方案与研究资料'] },
  ivd_ib: { scope: 'tmf', path: ['01 试验方案与研究资料'] },
  iit_scientific: { scope: 'tmf', path: ['01 试验方案与研究资料'] },
  // ---- 伦理与监管 ----
  ethics: { scope: 'tmf', path: ['02 伦理与监管'] },
  nmpa_drug: { scope: 'tmf', path: ['02 伦理与监管'] },
  device_approval: { scope: 'tmf', path: ['02 伦理与监管'] },
  ivd_approval: { scope: 'tmf', path: ['02 伦理与监管'] },
  insurance: { scope: 'tmf', path: ['02 伦理与监管'] },
  iit_ethics_application: { scope: 'tmf', path: ['02 伦理与监管'] },
  iit_hgr: { scope: 'tmf', path: ['02 伦理与监管'] },
  // ---- 研究者与中心文件（中心级） ----
  sponsor_qualification: { scope: 'tmf', path: ['03 研究者与中心文件'] },
  iit_agreement: { scope: 'tmf', path: ['03 研究者与中心文件'] },
  iit_funding: { scope: 'tmf', path: ['03 研究者与中心文件'] },
  // ---- 试验参与者相关（中心级模板与登记表） ----
  icf: { scope: 'tmf', path: ['04 试验参与者相关'] },
  recruitment: { scope: 'tmf', path: ['04 试验参与者相关'] },
  crf: { scope: 'tmf', path: ['04 试验参与者相关'] },
  // ---- 研究者文件夹（ISF） ----
  pi_cv: { scope: 'isf', path: ['01 研究者资质', 'PI 资质'] },
  iit_pi_statement: { scope: 'isf', path: ['01 研究者资质', 'PI 资质'] },
  iit_coi: { scope: 'isf', path: ['01 研究者资质', 'PI 资质'] },
  team: { scope: 'isf', path: ['02 授权与分工'] },
  lab_qualification: { scope: 'isf', path: ['03 实验室与检查', '实验室资质'] },
  ivd_instrument: { scope: 'isf', path: ['03 实验室与检查', '仪器检定证书'] }
}

const pad = n => String(n).padStart(2, '0')
function nowText() {
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}
function extOf(name) {
  const part = String(name).split('.').pop()
  return part && part !== name ? part.toLowerCase() : 'file'
}

/** 在项目节点的 children 里按目录名逐层下钻 */
function folderByPath(children, path) {
  let list = children
  let node = null
  for (const name of path) {
    node = (list || []).find(n => n.nodeType === 'folder' && n.name === name)
    if (!node) return null
    list = node.children
  }
  return node
}

/** 定位某条立项资料在文档库里的目标目录 */
function targetFolderOf(projectFolder, map) {
  if (!projectFolder) return null
  if (map.scope === 'isf') {
    const isf = (projectFolder.children || []).find(n => n.scope === 'isf')
    return isf ? folderByPath(isf.children, map.path) : null
  }
  return folderByPath(projectFolder.children, map.path)
}

/** 在项目节点下（含 ISF 子树）按 applicationKey 找已归档的同一份文件 */
function findLinkedFile(projectFolder, applicationKey) {
  let hit = null
  const walk = nodes => (nodes || []).forEach(node => {
    if (hit) return
    if (node.nodeType === 'file' && node.applicationKey === applicationKey) hit = node
    else if (node.children) walk(node.children)
  })
  walk(projectFolder.children)
  return hit
}

/**
 * 把一条立项资料转成文档库的文件节点
 * @param {object} doc 立项资料清单条目（applicationDocuments 的元素）
 * @param {object} map APPLICATION_TMF_MAP 里的映射
 * @param {string} operator 操作人
 */
function buildFileNode(doc, map, operator) {
  const date = String(doc.updatedAt || '').slice(0, 10) || nowText().slice(0, 10)
  const time = doc.updatedAt || nowText()
  return {
    id: `app-tmf-${doc.key}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: doc.fileName,
    nodeType: 'file',
    ext: extOf(doc.fileName),
    size: formatFileSize(doc.size),
    version: 'V1.0',
    versionDate: date,
    owner: doc.uploader || operator,
    updatedAt: time,
    status: '生效',
    archived: false,
    autoArchive: false,
    source: '立项资料同步',
    applicationKey: doc.key,
    versions: [{ version: 'V1.0', date, owner: doc.uploader || operator, remark: `立项资料「${doc.name}」初始版本`, current: true }],
    history: [{ time, user: operator, action: `立项批准后由立项资料自动归档（${map.scope === 'isf' ? '研究者文件夹' : 'TMF'}）` }]
  }
}

/**
 * 立项资料 → TMF / ISF 归档（**幂等**，可重复调用）
 *
 * ⚠️ 入参是 `projectNo` + `documents`，**不是项目行**：
 *    立项资料页维护的是它自己那份清单（`documents`），
 *    而 `projectRows[].applicationDocuments` 是立项申请时提交的那份，两者不是同一对象。
 *    传清单进来，谁调用都能用。
 *
 * @param {string} projectNo 项目编号
 * @param {Array} documents 立项资料清单条目（`{ key, name, fileName, size, uploader, updatedAt, status }`）
 * @param {object} [options]
 * @param {string} [options.operator='系统']
 * @param {string} [options.role='系统自动']
 * @param {boolean} [options.dryRun=false] 只统计不落库（页面上的「已归档 N/M 项」用）
 * @returns {{ projectFolder: object|null, synced: Array, linked: Array, unmapped: Array, skipped: Array }}
 */
export function syncApplicationToTmf(projectNo, documents, { operator = '系统', role = '系统自动', dryRun = false } = {}) {
  const result = { projectFolder: null, synced: [], linked: [], unmapped: [], skipped: [] }
  if (!projectNo) return result
  const projectFolder = findProjectFolderNode(documentLibrary, projectNo)
  result.projectFolder = projectFolder
  if (!projectFolder) return result

  for (const doc of documents || []) {
    const map = APPLICATION_TMF_MAP[doc.key]
    if (!map) { result.unmapped.push(doc); continue }
    // 已经关联过（种子数据里当年归档的那份，或上一次同步新增的）
    const linked = findLinkedFile(projectFolder, doc.key)
    if (linked) { result.linked.push({ doc, file: linked }); continue }
    if (!doc.fileName) { result.skipped.push({ doc, why: '立项资料尚未上传文件' }); continue }
    const target = targetFolderOf(projectFolder, map)
    if (!target) { result.skipped.push({ doc, why: `目标目录不存在：${map.path.join(' / ')}` }); continue }
    if (dryRun) { result.synced.push(doc); continue }
    target.children = target.children || []
    target.children.push(buildFileNode(doc, map, operator))
    target.updatedAt = nowText()
    result.synced.push(doc)
  }
  return result
}

/** 汇总文案（toast / 说明行共用） */
export function summarizeSync(result) {
  if (!result.projectFolder) return '该项目在文档库中还没有项目文件夹，无法归档'
  const parts = [`新归档 ${result.synced.length} 份`, `已关联 ${result.linked.length} 份`]
  if (result.skipped.length) parts.push(`跳过 ${result.skipped.length} 份`)
  if (result.unmapped.length) parts.push(`未映射 ${result.unmapped.length} 项`)
  return parts.join(' · ')
}

/**
 * 项目是否已立项批准（用于判断「是否该归档」）
 * 立项阶段的项目（待审批 / 已退回）不归档。
 */
export function isProjectApproved(project) {
  if (!project) return false
  const status = String(project.status || '')
  return !['待审批', '已退回', '已终止'].includes(status)
}
