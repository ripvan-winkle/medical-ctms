import { computed, ref, watch } from 'vue'
import { nowText } from '../utils/datetime.js'
import { ElMessage } from 'element-plus'
import { enrollmentPlans, subjectRows } from '../data/subjectManagement.js'
import { isBlindedProject, blindedTypeOf, projectRows } from '../data/projectManagement.js'
import { useWorkspaceProject } from './useWorkspaceProject.js'
import { logSubjectAudit } from '../data/subjectAudit.js'
// 新增试验参与者时预置标准一级文件目录（一级目录已改为系统预置、不可新建）
import { ensureSubjectFileBook } from '../data/subjectFiles.js'
import { nextDemoSubjectIdentifiers } from '../utils/subjectImportDemo.js'
// 计划例数的唯一来源是方案的分组设计（见 SubjectEnrollmentView 的说明）
import { groupDesignOf } from '../data/groupDesign.js'
import { enrollmentPlanSource, enrollmentPlanDraftError } from '../utils/enrollmentPlanDraft.js'
import { hasUniqueMeetingProject } from '../utils/meetingScope.js'
import { enrollmentProgress, subjectNeedsAttention, subjectCurrentStatusEvent, subjectStatusReason } from '../utils/subjectOverviewStats.js'

/**
 * 试验参与者管理共享状态
 * 数据 ref 放模块级做单例；依赖路由的 computed 放 useSubjectManagement() 内。
 * ⚠️ 不要把 useWorkspaceProject()（内部 useRoute()）放模块顶层。
 */
const subjects = ref(subjectRows.map(item => ({ ...item, history: (item.history || []).map(h => ({ ...h })) })))
const enrollmentPlansRef = ref(enrollmentPlans.map(p => ({ ...p, months: (p.months || []).map(m => ({ ...m })) })))

function statusType(value) {
  if (['入组', '给药中', '随访'].includes(value)) return 'success'
  if (value === '筛选中') return 'warning'
  if (value === '筛选失败' || value === '退出') return 'danger'
  return 'info'
}

/** 生命周期阶段：试验参与者当前处于哪一步 */
function stageOf(s) {
  if (!s.icfDate) return '签署知情同意'
  if (!s.randomNo) return s.status === '筛选失败' ? '筛选失败' : '筛选登记'
  if (['入组', '给药中'].includes(s.status)) return '随机入组'
  if (s.status === '随访') return '给药治疗'
  if (['结束', '退出'].includes(s.status)) return '研究结束'
  return '筛选登记'
}

/* ==========================================================================
 * 智能招募 → 试验参与者管理的转入接口
 *
 * ⚠️ 必须定义在**模块作用域**：招募模块没有试验参与者的 setup 上下文，
 *    调不到 useSubjectManagement() 工厂里的 saveSubject()（它用了工厂作用域的
 *    formVisible）。这与「模块作用域函数不能引用工厂内变量」是同一类边界，方向相反。
 * ========================================================================== */

/** 生成筛选号：S + 项目序号(3 位) + '-' + 序号(3 位)，如 S001-034 */
function nextScreenNo(projectNo) {
  const m = String(projectNo || '').match(/(\d{3})$/)
  const prefix = `S${m ? m[1] : '001'}-`
  const used = subjects.value
    .filter(s => s.projectNo === projectNo && String(s.screenNo || '').startsWith(prefix))
    .map(s => Number(String(s.screenNo).slice(prefix.length)))
    .filter(n => Number.isFinite(n))
  return prefix + String((used.length ? Math.max(...used) : 0) + 1).padStart(3, '0')
}

/**
 * 由智能招募候选转入试验参与者（PI 审核通过时调用）
 *
 * 保留 candidateNo / sourcePatientId，保证「招募 → 试验参与者」全程可追溯。
 * @returns 新建的试验参与者行（含 screenNo），供招募侧回写到候选记录上
 */
export function enrollFromRecruitment(payload) {
  const now = nowText()
  const row = {
    id: Date.now(),
    screenNo: nextScreenNo(payload.projectNo),
    name: payload.name || payload.maskedName || '',
    hospitalNo: payload.hospitalNo || '',
    idCard: payload.idCard || '',
    projectNo: payload.projectNo,
    projectName: payload.projectName || '',
    group: payload.group || '试验组',
    status: '筛选中',
    currentVisit: '待筛选登记',
    enrolledAt: '',
    updatedAt: now,
    // 来源可追溯
    source: '智能招募',
    candidateNo: payload.candidateNo || '',
    sourcePatientId: payload.patientId || '',
    history: [{
      status: '筛选中',
      time: now,
      reason: `由智能招募转入（候选 ${payload.candidateNo || '—'}，PI 审核通过）`
    }]
  }
  subjects.value.unshift(row)
  ensureSubjectFileBook(row.screenNo)
  logSubjectAudit({
    projectNo: row.projectNo,
    action: '试验参与者转入',
    target: `${row.screenNo} ${row.name}`,
    detail: `由智能招募候选 ${payload.candidateNo || '—'} 转入，PI 审核通过，初始状态「筛选中」`
  })
  return row
}

export function useSubjectManagement() {
  const { currentProject, projectId, projectNo: workspaceProjectNo } = useWorkspaceProject()

  const blinded = computed(() => isBlindedProject(workspaceProjectNo.value))
  const blindType = computed(() => blindedTypeOf(workspaceProjectNo.value))


  /** 本项目全部试验参与者 */
  const validScope = computed(() => hasUniqueMeetingProject(projectRows, projectId.value, workspaceProjectNo.value))
  const projectSubjects = computed(() => validScope.value ? subjects.value.filter(s => s.projectNo === workspaceProjectNo.value) : [])

  /** 本项目的入组计划（下面 centerStats 会用到，故先定义） */
  const currentPlan = computed(() => hasUniqueMeetingProject(projectRows, projectId.value, workspaceProjectNo.value) ? enrollmentPlanSource(enrollmentPlansRef.value, workspaceProjectNo.value) : null)

  /* ---------------- 指标 ---------------- */
  const kpis = computed(() => {
    const list = projectSubjects.value
    const screened = list.length
    const icf = list.filter(s => s.icfDate).length
    const randomized = list.filter(s => s.randomNo).length
    const active = list.filter(s => ['入组', '给药中', '随访'].includes(s.status)).length
    const screenFail = list.filter(s => s.status === '筛选失败').length
    const dropOut = list.filter(s => s.status === '退出').length
    const finished = list.filter(s => s.status === '结束').length
    const decided = screened - list.filter(s => s.status === '筛选中').length
    return {
      screened, icf, randomized, active, screenFail, dropOut, finished,
      enrollRate: decided ? Math.round(randomized / decided * 100) : 0,
      screenFailRate: decided ? Math.round(screenFail / decided * 100) : 0
    }
  })

  /** 入组漏斗 */
  const funnel = computed(() => {
    const list = projectSubjects.value
    const has = pred => list.filter(pred).length
    return [
      { name: '筛选登记', value: list.length, color: '#93b4f8' },
      { name: '签署知情同意', value: has(s => !!s.icfDate), color: '#6f9bf5' },
      { name: '随机入组', value: has(s => !!s.randomNo), color: '#2f6bed' },
      { name: '给药治疗', value: has(s => ['给药中', '随访', '结束', '退出'].includes(s.status)), color: '#0fb5a4' },
      { name: '研究结束', value: has(s => s.status === '结束'), color: '#7c5cf0' }
    ]
  })
  const funnelMax = computed(() => Math.max(1, ...funnel.value.map(f => f.value)))

  /** 状态分布 */
  const statusStats = computed(() => {
    const map = new Map()
    projectSubjects.value.forEach(s => map.set(s.status, (map.get(s.status) || 0) + 1))
    const total = projectSubjects.value.length || 1
    return [...map.entries()]
      .map(([status, count]) => ({ status, count, pct: Math.round(count / total * 100) }))
      .sort((a, b) => b.count - a.count)
  })

  /**
   * 入组进度（多中心设计已移除 · jack 2026-10-21）
   *
   * 🔴 从「各中心一行」改成「本项目一行」✓ —— 保留数组形状是为了让
   *    SubjectEnrollmentView / SubjectOverviewView 的进度表不用重写 ✗（长度恒为 1 ✓）
   */
  const centerStats = computed(() => {
    const plan = currentPlan.value
    if (!plan) return []
    const planned = Number(plan.planned) || 0
    const enrolled = Number(plan.enrolled) || 0
    const { rate, barRate } = enrollmentProgress(planned, enrolled)
    return [{
      centerName: '本院',
      planned,
      enrolled,
      gap: Math.max(0, planned - enrolled),
      over: Math.max(0, enrolled - planned),
      rate,
      barRate
    }]
  })

  /** 退出与脱落记录 */
  const exitRows = computed(() =>
    projectSubjects.value
      .filter(s => ['退出', '筛选失败', '结束'].includes(s.status))
      .map(s => ({
        ...s,
        lastReason: subjectStatusReason(s) || '—',
        exitAt: subjectCurrentStatusEvent(s)?.time || s.updatedAt || '—'
      }))
  )

  /**
   * 需关注：
   *  - 仍在筛选中（未决策，占用中心名额）
   *  - 已退出但未记录原因（监管要求必须留原因）
   *  - 筛选失败但未记录原因
   */
  const riskRows = computed(() => projectSubjects.value.filter(subjectNeedsAttention))

  /* ---------------- 动作 ---------------- */
  const formVisible = ref(false)
  const statusVisible = ref(false)
  const importVisible = ref(false)
  const detailVisible = ref(false)
  const enrollmentPlanVisible = ref(false)
  const editingPlanIndex = ref(-1)
  const selected = ref(null)
  const editing = ref(null)

  function openAdd() { editing.value = null; formVisible.value = true }
  function openEdit(row) { editing.value = row; formVisible.value = true }
  function openStatus(row) { selected.value = row; statusVisible.value = true }
  function openDetail(row) { selected.value = row; detailVisible.value = true }

  function saveSubject(payload) {
    if (editing.value) {
      const before = { status: editing.value.status, group: editing.value.group }
      Object.assign(editing.value, payload, { updatedAt: nowText() })
      logSubjectAudit({
        projectNo: editing.value.projectNo,
        action: '试验参与者信息修改',
        target: `${editing.value.screenNo} ${editing.value.name}`,
        detail: `修改试验参与者信息：${Object.keys(payload).join('、')}${before.status !== payload.status ? `；状态 ${before.status} → ${payload.status}` : ''}`
      })
      ElMessage.success('试验参与者信息已修改')
    } else {
      const now = nowText()
      const row = {
        id: Date.now(), ...payload,
        enrolledAt: payload.status === '筛选中' ? '' : '2026-09-03',
        updatedAt: now,
        history: [{ status: payload.status, time: now, reason: '新增试验参与者' }]
      }
      subjects.value.unshift(row)
      ensureSubjectFileBook(row.screenNo)
      logSubjectAudit({
        projectNo: row.projectNo,
        action: '试验参与者新增',
        target: `${row.screenNo} ${row.name}`,
        detail: `新增试验参与者，状态「${row.status}」${row.icfDate ? `；已签署知情同意（${row.icfDate}）` : ''}`
      })
      ElMessage.success('试验参与者已添加')
    }
    formVisible.value = false
  }

  function saveStatus(payload) {
    if (!selected.value) return
    const before = selected.value.status
    const now = nowText()
    selected.value.status = payload.status
    selected.value.updatedAt = now
    selected.value.history = selected.value.history || []
    selected.value.history.push({ status: payload.status, time: now, reason: payload.reason })
    logSubjectAudit({
      projectNo: selected.value.projectNo,
      action: '试验参与者状态变更',
      target: `${selected.value.screenNo} ${selected.value.name}`,
      detail: `状态由「${before}」变更为「${payload.status}」${payload.reason ? `；原因：${payload.reason}` : ''}`
    })
    statusVisible.value = false
    ElMessage.success(`状态已变更为“${payload.status}”`)
  }

  function importSubjects(expectedProjectNo) {
    if (!expectedProjectNo || expectedProjectNo !== workspaceProjectNo.value) return false
    const now = nowText()
    const ids = nextDemoSubjectIdentifiers(expectedProjectNo, subjects.value)
    const created = [
      { id: ids[0].id, screenNo: ids[0].screenNo, name: '方**', hospitalNo: `MZ2609${String(ids[0].index).padStart(4, '0')}`, idCard: '110116********2209', group: '', status: '筛选中', currentVisit: '筛选访视', enrolledAt: '' },
      { id: ids[1].id, screenNo: ids[1].screenNo, name: '何**', hospitalNo: `ZY2609${String(ids[1].index).padStart(4, '0')}`, idCard: '110117********3117', group: 'A组', status: '入组', currentVisit: '基线访视', enrolledAt: '2026-09-03' }
    ]
    created.forEach(r => {
      subjects.value.unshift({ ...r, projectNo: expectedProjectNo, projectName: currentProject.value?.shortName || currentProject.value?.name || '', updatedAt: now, history: [{ status: r.status, time: now, reason: '模拟批量导入' }] })
      ensureSubjectFileBook(r.screenNo)
    })
    logSubjectAudit({ projectNo: expectedProjectNo, action: '批量数据导入', target: '试验参与者模拟数据（2 条）', detail: `生成 ${created.map(r => `${r.screenNo} ${r.name}`).join('、')}；模拟操作未读取所选文件内容` })
    importVisible.value = false
    ElMessage.success('Mock 导入完成：新增 2 条当前项目试验参与者记录（未读取文件内容）')
    return true
  }

  /** 记录一次隐私访问（查看详情抽屉时调用） */
  function logPrivacyView(row) {
    logSubjectAudit({
      projectNo: row.projectNo,
      action: '查看试验参与者隐私信息',
      target: `${row.screenNo} ${row.name}`,
      detail: '查看试验参与者详情：含脱敏身份证号与住院号'
    })
  }

  /* ---------------- 入组计划 ---------------- */
  watch(enrollmentPlanVisible, val => { if (!val) editingPlanIndex.value = -1 })

  /**
   * 保存入组计划（多中心设计已移除 · jack 2026-10-21）
   * 🔴 只核对「计划总量 vs 方案分组例数总和」✗ 没有按中心分配这一步 ✓
   */
  function savePlan(draft, context) {
    const plan = currentPlan.value
    const error = enrollmentPlanDraftError({ source: plan, projectNo: workspaceProjectNo.value, openedProject: context?.projectNo, snapshot: context?.snapshot, draft, allowed: context?.allowed })
    if (error) { ElMessage.warning(error); return false }
    Object.assign(plan, { planned: Number(draft.planned), enrolled: Number(draft.enrolled), months: (draft.months || []).map(month => ({ ...month })) })
    const design = groupDesignOf(plan.projectNo)
    const protocolTotal = design ? (design.arms || []).reduce((s, a) => s + (Number(a.planned) || 0), 0) : 0
    const diff = protocolTotal ? (Number(plan.planned) || 0) - protocolTotal : 0

    logSubjectAudit({
      projectNo: plan.projectNo,
      action: '入组计划变更',
      target: `${plan.planNo || '入组计划'}`,
      detail: `保存入组计划：计划 ${plan.planned} 例 / 已入组 ${plan.enrolled} 例`
        + (diff ? `；⚠ 与方案计划总量 ${protocolTotal} 例不一致（差 ${Math.abs(diff)} 例）` : '')
    })
    enrollmentPlanVisible.value = false
    if (diff) {
      ElMessage.warning(`入组计划已保存，但计划总量 ${plan.planned} 例与方案计划总量 ${protocolTotal} 例不一致（差 ${Math.abs(diff)} 例）`)
    } else {
      ElMessage.success('入组计划已保存，与方案计划总量一致')
    }
    return true
  }

  return {
    subjects, projectSubjects, kpis, funnel, funnelMax, statusStats, centerStats,
    exitRows, riskRows, currentPlan,
    blinded, blindType, statusType, stageOf,
    formVisible, statusVisible, importVisible, detailVisible, enrollmentPlanVisible,
    editingPlanIndex, selected, editing,
    openAdd, openEdit, openStatus, openDetail,
    saveSubject, saveStatus, importSubjects, logPrivacyView,
    savePlan,
    workspaceProjectNo, currentProject
  }
}
