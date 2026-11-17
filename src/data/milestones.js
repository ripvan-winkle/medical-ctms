import { reactive } from 'vue'
import { enrollmentPlans } from './subjectManagement.js'


/**
 * 项目里程碑 —— 规则注册表与推导
 *
 * 原先里程碑是「一个名称数组 + 每个项目一组写死的 actual 日期 + 一个 done 计数」，
 * 状态纯按索引推导（i < done 已完成 / i === done 进行中），**与业务数据没有任何关联** ——
 * 入组数到了不会自动落定，质控也不知道该不该生成任务。
 *
 * 现在改为：**规则声明 + 数据驱动 + 人工确认**
 * - `rule.type === 'manual'`：由人工登记实际日期（如伦理批件、合同签署）
 * - `rule.type === 'count' | 'ratio'`：由入组数据自动判定是否达成
 * - `requireConfirm`：达成后不直接落定，先置「待确认」，由责任人确认并留痕
 *   （末例入组必须确认 —— 它决定数据库锁定与统计时点，不能靠一个计数自动生效）
 */

/** 里程碑规则注册表 —— **唯一来源**，质控的阶段选项也引用它 */
export const MILESTONE_DEFS = [
  { key: 'approval', name: '立项批准', rule: { type: 'manual' } },
  { key: 'ethics', name: '伦理批件', rule: { type: 'manual' } },
  { key: 'contract', name: '合同签署', rule: { type: 'manual' } },
  { key: 'siv', name: '启动会(SIV)', rule: { type: 'manual' } },
  {
    key: 'fpi', name: '首例入组',
    rule: { type: 'count', threshold: 1 },
    // 首例是关键节点：达成后需机构办确认再落定，落定后自动生成首例质控任务
    requireConfirm: true,
    downstream: ['quality']
  },
  { key: 'halfEnroll', name: '入组过半', rule: { type: 'ratio', ratio: 0.5 }, downstream: ['quality'] },
  {
    key: 'lpi', name: '末例入组',
    /**
     * 口径（`scope`）：
     *   · total      —— 项目**总数**达到计划入组数即判定达成（默认，最常用）
     *   · allCenters —— 要求**每个中心**都达到各自的计划数（多中心、进度差异大时用）
     * 两种口径都保留：切换 scope 即可，不用改判定代码。
     */
    rule: { type: 'ratio', ratio: 1, scope: 'total' },
    requireConfirm: true,
    /**
     * 提前终止入组（口径 B）
     *
     * 只靠「达到计划入组数」判定，一旦提前终止入组（计划数永远到不了）
     * 里程碑就会永远卡在「未开始」，下游的数据库锁定、总结报告全部无法推进。
     * 因此允许在未达阈值时由申办方/机构**宣告提前终止入组**并填写理由。
     */
    earlyDeclare: { label: '宣告提前终止入组', reasonRequired: true },
    downstream: ['quality']   // 落定后为匹配的质控计划生成任务
  },
  /**
   * 数据库锁定（门控型节点）
   *
   * 不是「某个数字到了就自动完成」，而是一组**前置条件齐备 + 责任人发起**。
   * gate 里列的条件会被逐项检查，未满足时卡片直接列出「还差什么」并禁止落定。
   * 锁库是不可逆操作，按结项管理已有的约定需**双签确认**，并同步写结项留痕。
   */
  {
    key: 'dbl', name: '数据库锁定', rule: { type: 'manual' },
    gate: [
      { type: 'milestone', key: 'lpi', label: '末例入组已完成' },
      { type: 'data', source: 'visit', label: '全部访视已完成' },
      { type: 'data', source: 'quality', label: '质控问题已全部关闭' },
      { type: 'data', source: 'safety', label: 'SAE / AE 均已随访结束' },
      { type: 'manual', label: '数据清理报告已出具' }
    ],
    requireDoubleSign: true,      // 不可逆操作：发起人 + 复核人
    closingAudit: '数据锁库'      // 落定时同步写结项留痕（与结项管理同源）
  },
  {
    key: 'csr', name: '总结报告', rule: { type: 'manual' },
    gate: [
      { type: 'milestone', key: 'dbl', label: '数据库已锁定' },
      { type: 'manual', label: '统计分析已完成并揭盲' },
      { type: 'manual', label: '数据与统计结果已核对' }
    ]
  },
  {
    key: 'closeout', name: '结题', rule: { type: 'manual' },
    gate: [
      { type: 'milestone', key: 'csr', label: '总结报告已定稿' }
    ]
  }
]

/** 关键节点（逾期须上报申办方） */
export const KEY_MILESTONE_KEYS = ['fpi', 'lpi', 'dbl']

/** 各项目的计划日期（方案里定的计划入组期等） */
export const MILESTONE_PLANS = {
  'CTMS-2026-001': ['2026-06-18', '2026-06-28', '2026-07-01', '2026-07-05', '2026-07-20', '2026-10-15', '2027-02-28', '2027-05-31', '2027-08-31', '2027-10-31'],
  'CTMS-2026-002': ['2026-08-27', '2026-09-20', '2026-10-10', '2026-10-25', '2026-11-20', '2027-03-31', '2027-08-31', '2027-11-30', '2028-02-28', '2028-04-30'],
  'CTMS-2026-003': ['2026-04-26', '2026-05-10', '2026-05-20', '2026-05-28', '2026-06-15', '2026-09-30', '2027-01-31', '2027-04-30', '2027-07-31', '2027-09-30'],
  'CTMS-2026-004': ['2025-11-12', '2025-11-28', '2025-12-10', '2025-12-18', '2026-01-08', '2026-03-31', '2026-06-30', '2026-08-31', '2026-11-30', '2026-12-31'],
  'CTMS-2026-005': ['2026-02-20', '2026-03-05', '2026-03-15', '2026-03-22', '2026-04-10', '2026-07-31', '2026-11-30', '2027-02-28', '2027-05-31', '2027-07-31']
}

/**
 * 人工登记的实际日期（按项目 → 节点 key）
 *
 * 只登记 `manual` 类节点，以及入组类节点中**已实际记录**的日期
 * （如首例入组的实际入组日）。入组类节点若没记录日期，达成后显示「自动达成」。
 */
export const MILESTONE_ACTUALS = {
  // 001 的首例入组**故意不登记实际日期**：入组已过阈值 ⇒ 处于「待确认」，
  // 用于演示「确认首例入组 → 自动生成质控任务」这条链路 ✓
  'CTMS-2026-001': { approval: '2026-06-18', ethics: '2026-06-30', contract: '2026-07-01', siv: '2026-07-05' },
  'CTMS-2026-002': {},
  'CTMS-2026-003': { approval: '2026-04-26', ethics: '2026-05-12', contract: '2026-05-20', siv: '2026-05-28', fpi: '2026-06-15', halfEnroll: '2026-10-08' },
  // 004 已到结题阶段：前置条件（访视 / 质控 / 安全事件）均已闭环，锁库待登记
  'CTMS-2026-004': { approval: '2025-11-12', ethics: '2025-11-28', contract: '2025-12-10', siv: '2025-12-18', fpi: '2026-01-08', halfEnroll: '2026-03-31', lpi: '2026-06-30' },
  'CTMS-2026-005': { approval: '2026-02-20', ethics: '2026-03-05', contract: '2026-03-15', siv: '2026-03-22', fpi: '2026-04-10', halfEnroll: '2026-08-12' }
}

/** 确认记录（reactive 单例）：projectNo → { [key]: { at, by } } */
export const milestoneConfirmations = reactive({})

function today() {
  return new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' }).replace(/\//g, '-')
}

/**
 * 项目的入组进度
 *
 * 取「入组计划」的本项目 planned / enrolled（多中心设计已移除 ✓）。
 * ⚠️ 真实系统里 enrolled 应由试验参与者档案推导；本原型中试验参与者档案只是抽样数据
 *    （CTMS-2026-001 台账 8 人 / 入组计划 13 人），故以入组计划为准。
 */
export function enrollmentStatsOf(projectNo) {
  /**
   * 🔴 多中心设计已移除（jack 2026-10-21）⇒ 计划就是本项目一个总量 ✓
   *    `centers` 字段**保留但恒为 []** —— milestones 的展示层还引用它 ✗
   *    （删了会让「中心差异」口径直接报错 ✓）
   */
  const plan = enrollmentPlans.find(p => p.projectNo === projectNo)
  if (!plan) return { planned: 0, enrolled: 0, ratio: 0, centers: [] }
  const planned = Number(plan.planned) || 0
  const enrolled = Number(plan.enrolled) || 0
  return { planned, enrolled, ratio: planned ? enrolled / planned : 0, centers: [] }
}

/** 规则是否已达成 */
function ruleReached(def, stat) {
  const r = def.rule
  if (r.type === 'manual') return false
  if (!stat.planned) return false
  if (r.type === 'count') return stat.enrolled >= r.threshold
  if (r.type === 'ratio') {
    // 🔴 单中心 ⇒ 只有一个口径：项目总量达标 ✓（原 allCenters 多中心口径已移除 ✗）
    return stat.enrolled >= stat.planned * r.ratio
  }
  return false
}

/**
 * 各中心达成情况 —— 🔴 多中心设计已移除 ⇒ 恒返回 [] ✓
 * 保留函数是为了让调用方（「中心差异」口径的展示）不用改 ✗
 */
export function centerBreakdownOf(projectNo) {
  return enrollmentStatsOf(projectNo).centers.map(c => ({
    ...c,
    reached: c.planned > 0 && c.enrolled >= c.planned,
    ratio: c.planned ? c.enrolled / c.planned : 0
  }))
}

/** 规则的可读描述（质控的触发规则由它派生，避免两处各写一句） */
export function milestoneTriggerText(def) {
  const r = def.rule
  if (r.type === 'count') return `项目第 ${r.threshold} 例试验参与者正式入组后触发`
  if (r.type === 'ratio') return `入组人数达到计划入组数 ${r.ratio * 100}% 时触发`
  return '人工登记实际日期'
}

/**
 * 推导某项目的里程碑列表
 *
 * 状态优先级：
 *   ① 已登记实际日期 / 已确认         → 已完成
 *   ② 规则已达成且需确认但尚未确认    → 待确认
 *   ③ 规则已达成且无需确认            → 已完成（无登记日期时标注「自动达成」）
 *   ④ 其余：顺序上第一个未完成的      → 进行中，其后 → 未开始
 */
export function milestonesOf(projectNo) {
  const plans = MILESTONE_PLANS[projectNo] || []
  const actuals = MILESTONE_ACTUALS[projectNo] || {}
  const confirmations = milestoneConfirmations[projectNo] || {}
  const stat = enrollmentStatsOf(projectNo)

  const list = MILESTONE_DEFS.map((def, i) => {
    const plan = plans[i] || ''
    const conf = confirmations[def.key]
    const recorded = actuals[def.key] || ''
    const reached = ruleReached(def, stat)
    const key = KEY_MILESTONE_KEYS.includes(def.key)

    let status = '未开始'
    let actual = recorded
    let auto = false

    if (recorded || conf) {
      status = '已完成'
      actual = conf ? conf.at : recorded
      if (conf) auto = true
    } else if (reached) {
      if (def.requireConfirm) {
        status = '待确认'
      } else {
        status = '已完成'
        auto = true
      }
    }

    return {
      key: def.key, name: def.name, index: i, plan, actual, status, auto, key_node: key,
      requireConfirm: !!def.requireConfirm,
      confirmable: status === '待确认',
      reached,
      /** 未达阈值但允许宣告提前终止（口径 B）—— 否则计划数永远到不了，里程碑会卡死 */
      declarable: !reached && !recorded && !conf && !!def.earlyDeclare,
      declareLabel: def.earlyDeclare ? def.earlyDeclare.label : '',
      /** manual 类节点：由人工登记实际日期（门控型节点也属此类） */
      manual: def.rule.type === 'manual',
      hasGate: !!def.gate,
      doubleSign: !!def.requireDoubleSign,
      ruleText: milestoneTriggerText(def),
      overdue: status !== '已完成' && !!plan && plan < today(),
      slipped: status === '已完成' && !!actual && !!plan && actual > plan
    }
  })

  // 顺序上第一个未完成的标为「进行中」
  //
  // ⚠️ 但若存在「待确认」节点，则**不标进行中** —— 项目正卡在该节点的确认上，
  //    下游节点（如数据库锁定）不可能已经开始。原先无条件标第一个未开始节点，
  //    会出现「末例入组待确认、数据库锁定却进行中」的矛盾。
  const hasPending = list.some(m => m.status === '待确认')
  if (!hasPending) {
    const firstOpen = list.findIndex(m => m.status === '未开始')
    if (firstOpen >= 0) list[firstOpen].status = '进行中'
  }
  return list
}

/** 该项目的入组进度说明（供「待确认」卡片展示判定依据） */
export function milestoneEvidence(projectNo, key) {
  const def = MILESTONE_DEFS.find(d => d.key === key)
  if (!def) return ''
  const s = enrollmentStatsOf(projectNo)
  if (def.rule.type === 'manual') return '需人工登记实际日期'
  const over = s.enrolled - s.planned
  const tail = over > 0 ? `（超入组 ${over} 例）` : ''
  return `已入组 ${s.enrolled} 例 / 计划 ${s.planned} 例${tail} · ${milestoneTriggerText(def)}`
}

/**
 * 确认落定：写入确认记录，返回被确认的节点定义（供调用方触发下游）
 * @param opts.reason 提前宣告时必填的理由
 * @param opts.early  是否为「提前终止入组」宣告（口径 B）
 */
export function confirmMilestone(projectNo, key, by = '当前用户', opts = {}) {
  const def = MILESTONE_DEFS.find(d => d.key === key)
  if (!def) return null
  if (!milestoneConfirmations[projectNo]) milestoneConfirmations[projectNo] = {}
  milestoneConfirmations[projectNo][key] = {
    at: opts.at || today(), by,
    early: !!opts.early,
    reason: opts.reason || '',
    reviewer: opts.reviewer || '',        // 双签的复核人
    manualGates: opts.manualGates || []   // 登记时人工确认过的门控条件
  }
  return def
}

/**
 * 人工登记里程碑实际日期（manual 类节点）
 * 门控型节点（如数据库锁定）需同时传 reviewer 完成双签。
 */
export function registerMilestone(projectNo, key, by, opts = {}) {
  const def = MILESTONE_DEFS.find(d => d.key === key)
  if (!def) return null
  if (!opts.at) return null
  if (def.requireDoubleSign && !String(opts.reviewer || '').trim()) return null
  return confirmMilestone(projectNo, key, by, opts)
}

/**
 * 提前宣告终止入组（口径 B）
 *
 * 计划入组数永远到不了时，仅靠阈值判定里程碑会永久卡死；
 * 由申办方/机构宣告并填理由后落定，同样触发下游（质控任务等）。
 */
export function earlyDeclareMilestone(projectNo, key, by, reason) {
  const def = MILESTONE_DEFS.find(d => d.key === key)
  if (!def || !def.earlyDeclare) return null
  if (def.earlyDeclare.reasonRequired && !String(reason || '').trim()) return null
  return confirmMilestone(projectNo, key, by, { early: true, reason: String(reason).trim() })
}

/** 撤销确认（演示用） */
export function revokeMilestone(projectNo, key) {
  const m = milestoneConfirmations[projectNo]
  if (m && m[key]) delete m[key]
}
