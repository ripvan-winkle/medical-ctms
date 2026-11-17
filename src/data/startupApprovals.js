/**
 * 启动前置审批台账（2026-10-27）
 *
 * ## 为什么抽成共享模块
 * 「机构审查 / 伦理审查 / 遗传办审批」三个页面的数据原来是各自组件内的 `ref`，
 * 「启动准备」页要判断「三个批件齐了没有」时**读不到**，只能在门槛项里写死 `done: true`。
 * 抽到这里后：三个审批页负责写入，启动准备页负责读取判定，口径唯一。
 *
 * ## 判定口径
 * 某类审批「已就绪」需同时满足：
 *  ① 存在已登记的批件号（批件是审批产出物，没批件号等于没批）
 *  ② 批件未过期（填了有效期时）
 * 遗传办「不适用 / 不涉及」视为就绪（部分项目确实不需要人遗审批）。
 */
import { ref, reactive } from 'vue'

/** 机构审查台账 */
export const institutionReviewRows = ref([
  { id: 1, no: 'INS-2026-001', docName: '机构立项批件.pdf', type: '机构立项', submitDate: '2026-07-15', reviewDate: '2026-07-20', status: '已通过', reviewer: '药物临床试验机构', remark: '机构立项批准，可进入后续伦理递交' },
  { id: 2, no: 'INS-2026-002', docName: '研究者资质与授权备案表.pdf', type: '研究者资质备案', submitDate: '2026-07-18', reviewDate: '2026-07-25', status: '已通过', reviewer: '药物临床试验机构', remark: 'PI 及 Sub-I 资质、GCP 证书已核验' },
  { id: 3, no: 'INS-2026-003', docName: 'GCP证书_研究团队.pdf', type: 'GCP证书', submitDate: '2026-09-01', reviewDate: '', status: '审查中', reviewer: '药物临床试验机构', remark: '新增研究协调员 GCP 证书待核验' },
  { id: 4, no: 'INS-2026-004', docName: '机构合同审查意见书.pdf', type: '机构合同审查', submitDate: '', reviewDate: '', status: '待提交', reviewer: '-', remark: '合同经费与保险条款待机构法务审查' }
])

/** 伦理审查台账 */
export const ethicsReviewRows = ref([
  { id: 1, docName: '伦理初始批件_20260818.pdf', no: 'ETH-2026-001', type: '初始审查', submitDate: '2026-08-10', reviewDate: '2026-08-18', status: '已批准', committee: '肿瘤专科伦理委员会', remark: '批准开展试验', meeting: '2026-08-15 第 8 次审查会议' },
  { id: 2, docName: '伦理年度审查_2026.pdf', no: 'ETH-2026-002', type: '年度审查', submitDate: '2026-08-01', reviewDate: '2026-08-15', status: '已批准', committee: '肿瘤专科伦理委员会', remark: '年度审查通过', meeting: '2026-08-12 快速审查' },
  { id: 3, docName: '伦理修正案申请.pdf', no: 'ETH-2026-003', type: '修正案审查', submitDate: '2026-09-01', reviewDate: '', status: '审查中', committee: '肿瘤专科伦理委员会', remark: '方案 V3.2 修订', meeting: '待排期' },
  { id: 4, docName: '研究者会议记录.pdf', no: 'ETH-2026-004', type: '研究者会议', submitDate: '', reviewDate: '', status: '待提交', committee: '-', remark: '启动会记录', meeting: '—' }
])

/** 遗传办申报台账 */
export const hgracRows = ref([
  {
    id: 'HGRA-2026-001', type: '国际合作临床试验备案', basis: '细则 第三十二条', subject: '×× 生物医药有限公司（中方）+ ×× Pharma Ltd.（外方）',
    samples: 486, submitDate: '2026-08-15', acceptDate: '2026-08-20', techReview: '已通过', decision: '已备案', validTo: '2029-08-19',
    status: '已备案', note: '不涉及材料出境，无需批准，开展前完成备案'
  },
  {
    id: 'HGRA-2026-002', type: '国际科学研究合作行政许可', basis: '细则 第三十二条第二款', subject: '×× 生物医药有限公司（中方）+ ×× Pharma Ltd.（外方）',
    samples: 120, submitDate: '2026-09-01', acceptDate: '2026-09-05', techReview: '评审中', decision: '—', validTo: '—',
    status: '技术评审中', note: '探索性研究部分（转录组 / 免疫功能分析）须申请许可'
  },
  {
    id: 'HGRA-2026-003', type: '人类遗传资源信息对外提供事先报告', basis: '细则 第三十六条', subject: '×× 生物医药有限公司',
    samples: 486, submitDate: '2026-09-10', acceptDate: '—', techReview: '—', decision: '—', validTo: '—',
    status: '待受理', note: '须同时提交信息备份；如触发第三十七条情形须通过安全审查'
  },
  {
    id: 'HGRA-2026-004', type: '人类遗传资源采集行政许可', basis: '细则 第二十七条', subject: '—',
    samples: 0, submitDate: '—', acceptDate: '—', techReview: '—', decision: '不适用', validTo: '—',
    status: '无需申请', note: '为取得药品上市许可的临床试验涉及的采集活动，不适用采集许可（第二十七条第三款）'
  },
  {
    id: 'HGRA-2026-005', type: '人类遗传资源保藏行政许可', basis: '细则 第二十八条', subject: '医药**附属医院样本库',
    samples: 12486, submitDate: '—', acceptDate: '—', techReview: '—', decision: '评估中', validTo: '—',
    status: '需评估', note: '实验室检测后按方案约定的临时存储不属于保藏活动；若长期保存或对外提供基础平台须申请'
  }
])

/** 今天（0 点），用于有效期比较 */
function today0() {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d
}

/** 批件是否过期；未填有效期返回 false（视为不限期，需人工确认） */
export function isApprovalExpired(row) {
  if (!row?.validTo || row.validTo === '—') return false
  const d = new Date(row.validTo + 'T00:00:00')
  if (Number.isNaN(d.getTime())) return false
  return d < today0()
}

/** 批件剩余天数；无有效期返回 null */
export function daysToExpire(row) {
  if (!row?.validTo || row.validTo === '—') return null
  const d = new Date(row.validTo + 'T00:00:00')
  if (Number.isNaN(d.getTime())) return null
  return Math.round((d - today0()) / 86400000)
}

/**
 * 启动前置门槛：机构 / 伦理 / 遗传办 三张批件
 * @returns {Array<{key,label,ok,reason,row}>}
 */
export function startupApprovalGateFor(projectNo) {
  const rowsOf = rows => projectNo ? rows.filter(row => row.projectNo === projectNo) : []
  const chooseApproval = rows => rows.find(row => row.approvalNo && !isApprovalExpired(row)) || rows.find(row => row.approvalNo)
  const instOk = chooseApproval(rowsOf(institutionReviewRows.value))
  const ethOk = chooseApproval(rowsOf(ethicsReviewRows.value))
  const hg = rowsOf(hgracRows.value)
  // 遗传办：有批件号就算过；全部「不适用/不涉及」也算过
  const hgOk = chooseApproval(hg)
  const hgNotApplicable = hg.length > 0 && hg.every(r => /不适用|不涉及|不纳入/.test(String(r.decision || '') + String(r.status || '')))

  const mk = (key, label, row, extraOk) => {
    if (extraOk) return { key, label, ok: true, reason: '本项目不涉及，无需批件', row: null }
    if (!row) return { key, label, ok: false, reason: '尚未登记批件', row: null }
    if (isApprovalExpired(row)) return { key, label, ok: false, reason: `批件 ${row.approvalNo} 已过期（${row.validTo}）`, row }
    return { key, label, ok: true, reason: `批件 ${row.approvalNo}${row.validTo ? ' · 有效期至 ' + row.validTo : ''}`, row }
  }

  return [
    mk('institution', '机构审查批件', instOk),
    mk('ethics', '伦理审查批件', ethOk),
    mk('hgrac', '遗传办批件 / 备案', hgOk, hgNotApplicable)
  ]
}

/** 三道批件是否全部就绪 */
export const startupApprovalsReadyFor = projectNo => startupApprovalGateFor(projectNo).every(g => g.ok)

/** Session-only simulated launch state, separated by project. */
export const startupLaunchState = reactive(new Map())

/** Session-only user confirmations; these are not evidence of external completion. */
export const startupChecklistState = reactive(new Map())
const checklistKeys = new Set(['contract', 'team', 'protocol', 'drug'])
export function markStartupChecklistItem(projectNo, key) {
  if (!projectNo || !checklistKeys.has(key)) return false
  const current = startupChecklistState.get(projectNo) || {}
  startupChecklistState.set(projectNo, { ...current, [key]: true })
  return true
}
