import { reactive } from 'vue'
import { nowText } from '../utils/datetime.js'
import {
  reportFieldDict,
  REPORT_FIELD_GROUPS,
  REPORT_REQUIRED_FIELDS
} from './safetyManagement.js'

/**
 * 个例安全性报告模板（SAE / SUSAR）
 *
 * 设计原则：**数据只有一份**（安全事件属性 + 试验参与者主数据），模板只能
 * 「选字段 + 排序 + 分组 + 写文案」，**不能自己造字段**。
 * 可引用的字段全部来自 `data/safetyManagement.js` 的 `reportFieldDict`（字段字典）。
 *
 * 状态机：草稿 → 已发布 → 已停用
 *   · 发布前校验**法规必填字段**是否齐全（缺则不允许发布，见 `missingRequiredFields`）
 *   · 内容改动**自动递增版本**（V2.1 → V2.2），版本变更写入 `history`
 *   · 已生成过报告的模板**不可删除**，只能停用（报告需可追溯到当时的模板版本）
 *   · 同一事件类型同一时刻只允许一个「已发布」模板（发布新版会自动停用旧版）
 *
 * 渲染侧只认「已发布」模板：见 `utils/susarReport.js` 的 `reportSections(record, fields)`。
 */

/** 按分组生成 sections（exclude 用于裁掉非必填字段） */
const sectionsOf = (exclude = []) =>
  REPORT_FIELD_GROUPS
    .map(g => ({
      key: g.key,
      title: g.label,
      fields: reportFieldDict
        .filter(f => f.group === g.key && !exclude.includes(f.key))
        .map(f => f.key)
    }))
    .filter(s => s.fields.length)

/**
 * 模板内容快照（版本留痕用）
 * 只含"内容"（选哪些字段/分组、页眉页脚），不含 id/状态/版本号等运行时字段。
 * 🔴 有了它，历史版本才能「逐字段对比」和「回滚恢复内容」—— 审计时间线只有 remark 是不够的 ✗
 */
export function templateSnapshotOf(row) {
  if (!row) return null
  return {
    sections: JSON.parse(JSON.stringify(row.sections || [])),
    header: { ...(row.header || {}) },
    footer: { ...(row.footer || {}) }
  }
}

const tpl = (id, name, eventType, scope, version, status, extra = {}) => ({
  id, name, eventType, scope, version, status,
  updatedAt: '2026-08-20 10:12', updatedBy: '机构办-孙老师',
  publishedAt: status === '已发布' ? '2026-08-20 10:20' : '',
  publishedBy: status === '已发布' ? '机构办-孙老师' : '',
  generatedCount: 0,
  header: {
    org: '医药**附属医院',
    title: 'SAE / SUSAR 个例安全性报告',
    subtitle: '依据 CIOMS-I 格式与 NMPA 个例安全性报告要求编制'
  },
  footer: {
    statement: '本报告由 CTMS 依据报告模板自动生成，数据来源为安全事件记录与试验参与者主数据，未经授权不得修改。',
    signOff: '研究者签名 / 日期',
    showPageNo: true
  },
  history: [{ version, at: '2026-08-20 10:20', by: '机构办-孙老师', action: '发布', remark: '初始版本' }],
  ...extra
})

export const reportTemplates = reactive([
  tpl('RPT-SUSAR-CIOMS', 'CIOMS-I 格式 SUSAR 报告', 'SUSAR', '机构标准', 'V2.1', '已发布', {
    generatedCount: 3,
    sections: sectionsOf(),
    history: [
      { version: 'V2.1', at: '2026-08-20 10:20', by: '机构办-孙老师', action: '发布', remark: '补充「严重性标准」多选与「盲态情况」' },
      { version: 'V2.0', at: '2026-07-02 09:05', by: '机构办-孙老师', action: '发布', remark: '按 CIOMS-I 重排分组' },
      { version: 'V1.0', at: '2026-06-18 15:40', by: '机构办-褚主任', action: '创建', remark: '初版' }
    ]
  }),
  tpl('RPT-SAE-STD', 'SAE 首次报告（机构标准）', 'SAE', '机构标准', 'V1.3', '已发布', {
    generatedCount: 8,
    // 非必填字段可裁剪：身高、批号、用药起止、报告科室与电话
    sections: sectionsOf(['height', 'drugBatchNo', 'drugStartDate', 'drugEndDate', 'reporterDept', 'reporterPhone']),
    header: {
      org: '医药**附属医院',
      title: '严重不良事件（SAE）首次报告',
      subtitle: '依据《药物临床试验质量管理规范》第二十六条'
    }
  }),
  tpl('RPT-SUSAR-SPONSOR', '申办方 PV 报告（附加版）', 'SUSAR', '申办方定制', 'V0.1', '草稿', {
    // 故意缺 2 个法规必填字段（严重性标准 / 关联性评价方法）—— 演示发布校验会拦下
    sections: sectionsOf(['seriousnessCriteria', 'causalityMethod']),
    header: {
      org: '华**医药有限公司 · 药物警戒部',
      title: 'SUSAR 个例安全性报告（申办方版）',
      subtitle: '依据 ICH E2B(R3) 递交要求'
    }
  })
])

/**
 * 历史版本补内容快照
 * 🔴 老种子只有审计事件（version/at/by/action/remark），没有内容 ✗
 *   ⇒ 按 remark 反推可信差异，让「对比/回滚」有内容可比、可恢复 ✓
 *   其余单版本模板：唯一历史条目即当前内容 ✓
 */
;(() => {
  const cur = reportTemplates.find(t => t.id === 'RPT-SUSAR-CIOMS')
  if (cur) {
    const byVersion = {
      // V2.1 备注「补充严重性标准与盲态情况」⇒ V2.0 缺这两项
      'V2.1': templateSnapshotOf(cur),
      'V2.0': { sections: sectionsOf(['seriousnessCriteria', 'blinded']), header: { ...cur.header }, footer: { ...cur.footer } },
      // V1.0 初版：再少「关联性评价方法 / 采取的措施」
      'V1.0': { sections: sectionsOf(['seriousnessCriteria', 'blinded', 'causalityMethod', 'actionTaken']), header: { ...cur.header }, footer: { ...cur.footer } }
    }
    cur.history.forEach(h => { if (!h.snapshot && byVersion[h.version]) h.snapshot = byVersion[h.version] })
  }
  reportTemplates.forEach(t => {
    t.history.forEach(h => { if (!h.snapshot) h.snapshot = templateSnapshotOf(t) })
  })
})()

/* ---------------- 查询 ---------------- */

export const reportTemplateById = id => reportTemplates.find(t => t.id === id) || null

/** 该事件类型当前生效（已发布）的模板 —— 报告渲染只认它 */
export const publishedTemplateOf = eventType =>
  reportTemplates
    .filter(t => t.eventType === eventType && t.status === '已发布')
    .sort((a, b) => compareVersion(b.version, a.version))[0] || null

/** 模板勾选的字段（按字典原顺序，保证同一模板渲染顺序稳定） */
export function templateFieldsOf(template) {
  if (!template) return reportFieldDict
  const picked = new Set(template.sections.flatMap(s => s.fields))
  return reportFieldDict.filter(f => picked.has(f.key))
}

/** 模板字段数 */
export const templateFieldCount = template =>
  (template?.sections || []).reduce((n, s) => n + s.fields.length, 0)

/** 法规必填字段里，模板**漏掉**的（发布校验用） */
export function missingRequiredFields(template) {
  if (!template) return [...REPORT_REQUIRED_FIELDS]
  const picked = new Set(template.sections.flatMap(s => s.fields))
  return REPORT_REQUIRED_FIELDS.filter(k => !picked.has(k))
}

/** 版本号比较（'V2.10' > 'V2.9'） */
export function compareVersion(a, b) {
  const nums = v => String(v).replace(/^V/i, '').split('.').map(n => Number(n) || 0)
  const [a1, a2] = nums(a), [b1, b2] = nums(b)
  return a1 === b1 ? a2 - b2 : a1 - b1
}

/** 版本递增：V2.1 → V2.2（只动小版本） */
export function bumpTemplateVersion(v) {
  const m = /^V(\d+)\.(\d+)$/.exec(String(v || 'V1.0'))
  if (!m) return 'V1.1'
  return `V${m[1]}.${Number(m[2]) + 1}`
}

const nextId = () => `RPT-${Date.now()}`

/* ---------------- 增删改 ---------------- */

export function addReportTemplate(payload = {}) {
  const row = {
    id: nextId(),
    name: payload.name || '未命名报告模板',
    eventType: payload.eventType || 'SUSAR',
    scope: payload.scope || '机构标准',
    version: 'V0.1',
    status: '草稿',
    updatedAt: nowText(), updatedBy: payload.updatedBy || '当前用户',
    publishedAt: '', publishedBy: '', generatedCount: 0,
    header: {
      org: payload.header?.org ?? payload.org ?? '医药**附属医院',
      title: payload.header?.title ?? payload.title ?? 'SAE / SUSAR 个例安全性报告',
      subtitle: payload.header?.subtitle ?? payload.subtitle ?? ''
    },
    footer: {
      statement: payload.footer?.statement ?? '本报告由 CTMS 依据报告模板自动生成，数据来源为安全事件记录与试验参与者主数据，未经授权不得修改。',
      signOff: payload.footer?.signOff ?? '研究者签名 / 日期',
      showPageNo: payload.footer?.showPageNo ?? true
    },
    sections: payload.sections || sectionsOf(),
    history: [{ version: 'V0.1', at: nowText(), by: payload.updatedBy || '当前用户', action: '创建', remark: '新建模板' }]
  }
  reportTemplates.unshift(row)
  return row
}

/** 保存模板内容；内容有变则自动递增版本并写版本历史 */
export function saveReportTemplate(id, patch = {}) {
  const row = reportTemplateById(id)
  if (!row) return null
  const changed = ['sections', 'header', 'footer'].some(k => k in patch && JSON.stringify(patch[k]) !== JSON.stringify(row[k]))
  // 改动前先留旧内容快照：历史条目要能逐字段对比 / 回滚恢复
  const oldSnapshot = changed ? templateSnapshotOf(row) : null
  Object.assign(row, patch)
  row.updatedAt = nowText()
  if (changed) {
    if (row.history[0] && !row.history[0].snapshot) row.history[0].snapshot = oldSnapshot
    // 🔴 内容再变会取代回滚状态 ⇒ 清旧「已回滚至此」标记（否则残留 ✗）
    row.history.forEach(h => { h.rolledBack = false })
    row.version = bumpTemplateVersion(row.version)
    row.history.unshift({
      version: row.version, at: row.updatedAt, by: row.updatedBy || '当前用户',
      action: '修改', remark: patch.remark || '调整字段或版式',
      snapshot: templateSnapshotOf(row)
    })
    // 已发布的模板内容一变就回到草稿，需重新发布 —— 否则线上报告口径会被悄悄改掉
    if (row.status === '已发布') {
      row.status = '草稿'
      row.publishedAt = ''
      row.publishedBy = ''
    }
  }
  return row
}

/**
 * 版本回滚：把模板内容恢复为所选历史版本的快照
 * 🔴 与其它模块同口径：恢复内容 + 当前版本号回到该版本 + 标 rolledBack，回滚前版本仍留痕 ✓
 * ⚠️ 已发布模板回滚内容 ⇒ 回到草稿（线上报告口径不能被悄悄改掉）
 */
export function rollbackReportTemplate(id, entry) {
  const row = reportTemplateById(id)
  if (!row) return { ok: false, reason: 'NOT_FOUND' }
  if (!entry || !entry.snapshot) return { ok: false, reason: 'NO_SNAPSHOT' }
  const snap = entry.snapshot
  row.sections = JSON.parse(JSON.stringify(snap.sections || []))
  row.header = { ...(snap.header || {}) }
  row.footer = { ...(snap.footer || {}) }
  row.updatedAt = nowText()
  row.version = entry.version
  if (row.status === '已发布') {
    row.status = '草稿'
    row.publishedAt = ''
    row.publishedBy = ''
  }
  row.history.forEach(h => { h.rolledBack = false })
  entry.rolledBack = true
  row.history.unshift({
    version: entry.version, at: row.updatedAt, by: row.updatedBy || '当前用户',
    action: '回滚', remark: `回滚到 ${entry.version}`,
    snapshot: templateSnapshotOf(row)
  })
  return { ok: true, version: entry.version }
}

export function copyReportTemplate(id) {
  const src = reportTemplateById(id)
  if (!src) return null
  return addReportTemplate({
    name: `${src.name}（副本）`,
    eventType: src.eventType,
    scope: src.scope,
    org: src.header.org,
    title: src.header.title,
    subtitle: src.header.subtitle,
    sections: JSON.parse(JSON.stringify(src.sections))
  })
}

/**
 * 发布：校验法规必填字段
 * @returns {{ok:boolean, missing?:string[]}}
 */
export function publishReportTemplate(id) {
  const row = reportTemplateById(id)
  if (!row) return { ok: false, missing: [] }
  const missing = missingRequiredFields(row)
  if (missing.length) return { ok: false, missing }
  // 同一事件类型只能有一个生效模板：发布新版则自动停用旧版
  reportTemplates
    .filter(t => t.id !== id && t.eventType === row.eventType && t.status === '已发布')
    .forEach(t => { t.status = '已停用'; t.updatedAt = nowText() })
  row.status = '已发布'
  row.publishedAt = nowText()
  row.publishedBy = row.updatedBy || '当前用户'
  row.updatedAt = row.publishedAt
  row.history.unshift({ version: row.version, at: row.publishedAt, by: row.publishedBy, action: '发布', remark: '法规必填字段校验通过', snapshot: templateSnapshotOf(row) })
  return { ok: true }
}

export function disableReportTemplate(id) {
  const row = reportTemplateById(id)
  if (!row) return null
  row.status = '已停用'
  row.updatedAt = nowText()
  row.history.unshift({ version: row.version, at: row.updatedAt, by: row.updatedBy || '当前用户', action: '停用', remark: '手动停用', snapshot: templateSnapshotOf(row) })
  return row
}

/** 删除：已生成过报告 / 已发布的不允许删 */
export function removeReportTemplate(id) {
  const row = reportTemplateById(id)
  if (!row) return { ok: false, reason: 'NOT_FOUND' }
  if (row.status === '已发布') return { ok: false, reason: 'PUBLISHED' }
  if (row.generatedCount > 0) return { ok: false, reason: 'USED', count: row.generatedCount }
  reportTemplates.splice(reportTemplates.indexOf(row), 1)
  return { ok: true }
}

/** 报告生成后累加引用次数（用于「被引用不可删」） */
export function markTemplateUsed(id) {
  const row = reportTemplateById(id)
  if (row) row.generatedCount += 1
  return row
}
