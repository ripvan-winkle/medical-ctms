import { computed, ref } from 'vue'
import { downloadCsv as exportCsv } from '../utils/csvExport.js'
import { nowText } from '../utils/datetime.js'
import { matchingVisitWindowRules } from '../utils/visitBatchPreview.js'
import {
  visitActivities as initialActivities,
  visitGroups as initialGroups,
  visitRows,
  visitSchedules as initialSchedules,
  visitVersions as initialVersions,
  phase1VisitSchedules as initialPhase1Schedules,
  phase1VisitGroups as initialPhase1Groups,
  phase1VisitActivities as initialPhase1Activities
} from '../data/visitManagement.js'
import { useWorkspaceProject } from './useWorkspaceProject.js'
import { logVisitAudit } from '../data/visitAudit.js'
import { useSubjectManagement } from './useSubjectManagement.js'
import { projectRows } from '../data/projectManagement.js'
import { hasUniqueMeetingProject } from '../utils/meetingScope.js'
import { findScopedVisit, subjectBelongsToVisitProject, validVisitDate } from '../utils/visitScope.js'

/**
 * 访视管理共享状态
 *
 * 访视管理拆成 8 个子视图后，各视图需要读写同一份数据
 * （如「访视计划」登记完成要立刻反映到「访视总览」的完成率），
 * 因此把数据 ref 放在模块级作为单例，各视图 import 同一实例。
 *
 * ⚠️ 依赖路由（workspaceProjectNo）的计算属性**必须放在 useVisitManagement() 内**：
 * useWorkspaceProject() 内部用 useRoute()，只有在组件 setup 上下文里调用才有效，
 * 放在模块顶层会拿到 undefined，触发
 * `TypeError: Cannot read properties of undefined (reading 'query')`。
 */
/**
 * 跨视图跳转请求
 * 视图之间（如「试验参与者访视日历」→「试验参与者轨迹」）需要联动时，
 * 由发起方调用 navigateTo()，VisitManagementView 监听后切换 activeMenu。
 * 用模块级 ref 是为了避免为了一个跳转引入 router 参数与整页刷新。
 */
const navRequest = ref(null)

function navigateTo(view, params = {}) {
  navRequest.value = { view, params, at: Date.now() }
}

const visits = ref(visitRows.map(item => ({ ...item })))
const activities = ref(initialActivities.map(item => ({ ...item })))
// schedules / versions 对外导出：受试者新增弹窗的「当前访视」要读**同一份**访视计划，
// 否则在「方案版本与访视组」里新加的节点不会出现在下拉里（静默不一致）。
export const versions = ref(initialVersions.map(item => ({ ...item })))
const groups = ref(initialGroups.map(item => ({ ...item })))
export const schedules = ref(initialSchedules.map(item => ({ ...item })))
/** 临床一期访视（小时制）—— 与按天的 schedules 并存，单独维护 */
export const phase1Schedules = ref(initialPhase1Schedules.map(item => ({ ...item })))
export const phase1Groups = ref(initialPhase1Groups.map(item => ({ ...item })))
export const phase1Activities = ref(initialPhase1Activities.map(item => ({ ...item })))

/** 参考「今天」——原型用固定日期，保证截图与演示结果稳定 */
export const REFERENCE_DATE = '2026-09-03'

function daysToWindowEnd(row, refDate) {
  if (!row.windowEnd) return null
  return Math.round((new Date(row.windowEnd) - new Date(refDate)) / 86400000)
}

function deriveWindowStatus(row, refDate) {
  if (row.status === '已完成') return '正常'
  const d = daysToWindowEnd(row, refDate)
  if (d === null) return '正常'
  if (d < 0) return '已超窗'
  if (d <= 1) return '即将超窗'
  return '正常'
}

/* ---------------- 展示辅助（与路由无关，模块级即可） ---------------- */

function alertType(value) {
  return value === '已超窗' ? 'danger' : value === '即将超窗' ? 'warning' : 'success'
}
function statusType(value) {
  return value === '已完成' ? 'success'
    : value === '未完成' ? 'danger'
    : ['待完成', '待访视'].includes(value) ? 'warning' : 'info'
}
function rateColor(rate) {
  return rate < 80 ? '#f56c6c' : (rate < 95 ? '#e6a23c' : '#67c23a')
}
function daysText(row) {
  if (row.status === '已完成') return '已完成'
  const d = row.daysLeft
  if (d === null || d === undefined) return '—'
  if (d < 0) return `超窗 ${Math.abs(d)} 天`
  if (d === 0) return '今日截止'
  if (d === 1) return '明日截止'
  return `剩 ${d} 天`
}

export function useVisitManagement() {
  // 必须在组件 setup 内调用，才能拿到 route
  const { currentProject, projectId, projectNo: workspaceProjectNo } = useWorkspaceProject()
  const { subjects } = useSubjectManagement()
  const validScope = computed(() => hasUniqueMeetingProject(projectRows, projectId.value, workspaceProjectNo.value))
  const storedVisit = row => findScopedVisit(visits.value, row, workspaceProjectNo.value, validScope.value)

  /** 当前项目的访视，并补齐派生字段 */
  const projectVisits = computed(() =>
    visits.value
      .filter(item => validScope.value && item.projectNo === workspaceProjectNo.value)
      .map(v => ({
        ...v,
        daysLeft: daysToWindowEnd(v, REFERENCE_DATE),
        windowStatus: deriveWindowStatus(v, REFERENCE_DATE)
      }))
  )

  const currentVersion = computed(() =>
    versions.value.find(x => validScope.value && x.projectNo === workspaceProjectNo.value && x.status === '当前版本')?.version || ''
  )

  const kpis = computed(() => {
    const list = projectVisits.value
    const done = list.filter(v => v.status === '已完成').length
    const due = list.filter(v => v.status !== '待访视').length
    return {
      total: list.length,
      done,
      doing: list.filter(v => v.status === '进行中').length,
      pending: list.filter(v => v.status === '待访视').length,
      overdue: list.filter(v => v.windowStatus === '已超窗').length,
      soon: list.filter(v => v.windowStatus === '即将超窗').length,
      missed: list.filter(v => v.status === '未完成').length,
      unplanned: list.filter(v => v.unplanned).length,
      rate: due ? Math.round(done / due * 100) : 0
    }
  })

  /** 需关注（超窗 / 临期 / 未完成）的访视，按紧迫度排序 */
  const riskVisits = computed(() =>
    projectVisits.value
      .filter(v => v.status !== '已完成' && (v.windowStatus !== '正常' || v.status === '未完成'))
      .slice()
      .sort((a, b) => (a.daysLeft ?? 999) - (b.daysLeft ?? 999))
  )

  const complianceRows = computed(() => {
    const map = new Map()
    projectVisits.value.forEach(v => {
      if (!map.has(v.screenNo)) {
        map.set(v.screenNo, { screenNo: v.screenNo, subjectName: v.subjectName, total: 0, done: 0, overdue: 0, missed: 0, unplanned: 0 })
      }
      const r = map.get(v.screenNo)
      r.total += 1
      if (v.status === '已完成') r.done += 1
      if (v.windowStatus === '已超窗') r.overdue += 1
      if (v.status === '未完成') r.missed += 1
      if (v.unplanned) r.unplanned += 1
    })
    return [...map.values()]
      .map(r => ({ ...r, rate: r.total ? Math.round(r.done / r.total * 100) : 0 }))
      .sort((a, b) => a.rate - b.rate)
  })

  const groupStats = computed(() => {
    const map = new Map()
    projectVisits.value.forEach(v => {
      const g = v.visitGroup || '未分组'
      if (!map.has(g)) map.set(g, { group: g, total: 0, done: 0, overdue: 0, unplanned: 0 })
      const r = map.get(g)
      r.total += 1
      if (v.status === '已完成') r.done += 1
      if (v.windowStatus === '已超窗') r.overdue += 1
      if (v.unplanned) r.unplanned += 1
    })
    return [...map.values()].map(r => ({ ...r, rate: r.total ? Math.round(r.done / r.total * 100) : 0 }))
  })

  /** 访视窗口规则（当前版本）；数据里访视名称字段为 `visit` */
  const windowRules = computed(() =>
    schedules.value
      .filter(s => validScope.value && s.projectNo === workspaceProjectNo.value && s.version === currentVersion.value)
      .map(s => ({
        ...s,
        windowText: (s.windowBefore || s.windowAfter) ? `-${s.windowBefore || 0} / +${s.windowAfter || 0} 天` : '无窗口'
      }))
  )

  const projectActivities = computed(() => activities.value.filter(a => validScope.value && a.projectNo === workspaceProjectNo.value))
  const projectVersions = computed(() => versions.value.filter(v => validScope.value && v.projectNo === workspaceProjectNo.value))
  const projectGroups = computed(() => groups.value.filter(g => validScope.value && g.projectNo === workspaceProjectNo.value))

  /* ---------------- 动作 ---------------- */

  function complete(row) {
    const target = storedVisit(row)
    if (!target || target.status === '已完成') return false
    target.status = '已完成'
    target.actualDate = target.actualDate || REFERENCE_DATE
    target.completedAt = nowText()
    logVisitAudit({ projectNo: target.projectNo, action: '访视登记完成', target: `${target.screenNo} / ${target.visitName}`, detail: `实际访视日期 ${target.actualDate}，允许时间窗 ${target.windowStart} ~ ${target.windowEnd}` })
    return true
  }

  function completeBatch(rows) {
    let done = 0, skipped = 0
    const names = []
    rows.forEach(row => {
      if (!complete(row)) { skipped++; return }
      names.push(`${row.screenNo} ${row.visitName}`)
      done++
    })
    if (done) logVisitAudit({ projectNo: workspaceProjectNo.value, action: '批量登记完成', target: `${done} 条访视`, detail: `批量登记完成：${names.join('、')}${skipped ? `；跳过 ${skipped} 条` : ''}` })
    return { done, skipped }
  }

  function rescheduleBatch(rows, newDate, reason = '') {
    if (!validVisitDate(newDate)) return 0
    const date = new Date(`${newDate}T00:00:00Z`)
    const changed = []
    rows.forEach(row => {
      const target = storedVisit(row)
      if (!target || target.status === '已完成') return
      const matchingRules = matchingVisitWindowRules(target, windowRules.value)
      if (matchingRules.length > 1) return
      const rule = matchingRules[0]
      const before = Number(rule?.windowBefore || 0), after = Number(rule?.windowAfter || 0)
      const start = new Date(date); start.setUTCDate(start.getUTCDate() - before)
      const end = new Date(date); end.setUTCDate(end.getUTCDate() + after)
      target.plannedDate = newDate
      target.windowStart = start.toISOString().slice(0, 10)
      target.windowEnd = end.toISOString().slice(0, 10)
      target.rescheduleReason = reason
      target.rescheduledAt = nowText()
      changed.push(target)
    })
    if (changed.length) logVisitAudit({ projectNo: workspaceProjectNo.value, action: changed.length > 1 ? '批量改期' : '访视改期', target: changed.length > 1 ? `${changed.length} 条访视` : `${changed[0].screenNo} / ${changed[0].visitName}`, detail: `改期至 ${newDate}${reason ? `，原因：${reason}` : ''}，已按当前版本时间窗规则重算允许时间窗` })
    return changed.length
  }

  function addUnplanned(payload) {
    if (!validScope.value || payload.projectNo !== workspaceProjectNo.value || !subjectBelongsToVisitProject(subjects.value, payload.screenNo, workspaceProjectNo.value) || !validVisitDate(payload.date) || ![payload.task, payload.owner, payload.reason].every(value => String(value || '').trim())) return false
    const subject = subjects.value.find(item => item.screenNo === payload.screenNo && item.projectNo === workspaceProjectNo.value)
    let id = Date.now()
    while (visits.value.some(visit => visit.id === id)) id++
    visits.value.unshift({ id, projectNo: workspaceProjectNo.value, projectName: currentProject.value?.shortName || currentProject.value?.name || '', screenNo: payload.screenNo, subjectName: subject?.name || '**', visitGroup: '计划外', visitName: `计划外访视-${payload.task}`, plannedDate: payload.date, windowStart: payload.date, windowEnd: payload.date, owner: payload.owner, status: '待完成', windowStatus: '正常', version: currentVersion.value || '当前', unplanned: true, actualDate: '', remark: payload.reason, reason: payload.reason })
    logVisitAudit({ projectNo: workspaceProjectNo.value, action: '新增计划外访视', target: `${payload.screenNo} / 计划外访视-${payload.task}`, detail: `计划外访视 ${payload.date}，责任 CRC ${payload.owner}；原因：${payload.reason}` })
    return true
  }

  function saveRecord(row, payload) {
    const target = storedVisit(row)
    if (!target) return false
    const fields = ['visitGroup', 'visitName', 'plannedDate', 'windowStart', 'windowEnd', 'owner', 'version', 'status', 'windowStatus', 'actualDate', 'remark', 'unplanned']
    for (const key of fields) if (Object.hasOwn(payload, key)) target[key] = payload[key]
    logVisitAudit({ projectNo: target.projectNo, action: '访视信息修改', target: `${target.screenNo} / ${target.visitName}`, detail: `修改访视信息：${fields.filter(key => Object.hasOwn(payload, key)).join('、')}` })
    return true
  }

  return {
    visits, activities, versions, groups, schedules, phase1Schedules, phase1Groups, phase1Activities,
    navRequest, navigateTo,
    projectVisits,
    currentVersion,
    projectActivities, projectVersions, projectGroups,
    kpis, riskVisits, complianceRows, groupStats, windowRules,
    complete, completeBatch, rescheduleBatch, addUnplanned, saveRecord, exportCsv,
    alertType, statusType, rateColor, daysText,
    currentProject, workspaceProjectNo, validScope
  }
}
