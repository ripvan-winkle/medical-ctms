<script setup>
import PageFrame from '../components/common/PageFrame.vue'
import PageHeader from '../components/common/PageHeader.vue'
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowRight, Warning, Clock, Bell } from '@element-plus/icons-vue'
import { useRoleManagement } from '../composables/useRoleManagement.js'
import { useWorkspaceProject } from '../composables/useWorkspaceProject.js'
import { useSubjectManagement } from '../composables/useSubjectManagement.js'
import { useQualityManagement } from '../composables/useQualityManagement.js'
import { useSafetyManagement } from '../composables/useSafetyManagement.js'
import { useVisitManagement, REFERENCE_DATE } from '../composables/useVisitManagement.js'
import { METRIC_LIB, SHORTCUTS, TODO_TARGET, workbenchFor, resolveTodoCount, parseTodoTarget, countVisitsDueOn } from '../data/workbench.js'
import { projectRows } from '../data/projectManagement.js'
import { projectWorkspaceModules } from '../data/modules.js'
import { qualityAuditStore } from '../data/qualityAudit.js'
import { subjectAuditStore } from '../data/subjectAudit.js'
import { safetyAuditStore } from '../data/safetyAudit.js'
import { hasUniqueMeetingProject } from '../utils/meetingScope.js'
import { canNavigateWorkbenchTarget } from '../utils/workbenchAccess.js'

const router = useRouter()
const route = useRoute()
const { role } = useRoleManagement()
const { currentProject, projectNo } = useWorkspaceProject()

/**
 * 路由参数是项目 id（如 1），不是项目编号（如 CTMS-2026-001）。
 * ⚠️ 跳转必须用 projectId，用 projectNo 会跳到不存在的路由。
 */
const projectId = computed(() => (route.params.projectId ? String(route.params.projectId) : ''))
const validProject = computed(() => hasUniqueMeetingProject(projectRows, projectId.value, projectNo.value))

const { kpis: subjKpis, riskRows: subjRisk } = useSubjectManagement()
const { kpis: qcKpis, riskRecords: qcRisk } = useQualityManagement()
const { kpis: safKpis, riskRecords: safRisk } = useSafetyManagement()
const { kpis: visitKpis, projectVisits } = useVisitManagement()

const cfg = computed(() => workbenchFor(role.value))

/* ---------------- 指标取值：全部来自各模块实时数据 ---------------- */
/** 三个模块的审计留痕汇总（系统管理员 / 安全审计员视角用） */
const auditSummary = computed(() => {
  const pno = projectNo.value
  const scope = rows => rows.filter(r => !r.projectNo || r.projectNo === pno)
  const all = [
    ...scope(qualityAuditStore.rows),
    ...scope(subjectAuditStore.rows),
    ...scope(safetyAuditStore.rows)
  ]
  return {
    total: all.length,
    privacy: all.filter(r => /隐私|盲底|导出/.test(r.action)).length
  }
})

const METRIC_VALUE = computed(() => {
  const v = projectVisits?.value || []
  const visitTotal = v.length
  const visitDone = v.filter(x => x.status === '已完成').length
  return {
    subjectTotal: subjKpis.value.screened,
    subjectActive: subjKpis.value.active,
    subjectScreening: subjKpis.value.screened - subjKpis.value.randomized - subjKpis.value.screenFail,
    enrollRate: subjKpis.value.enrollRate,
    screenFail: subjKpis.value.screenFail + subjKpis.value.dropOut,
    visitToday: countVisitsDueOn(v, REFERENCE_DATE),
    visitOverdue: v.filter(x => x.windowStatus === '已超窗').length,
    visitDone: visitTotal ? Math.round(visitDone / visitTotal * 100) : 0,
    qualityTask: qcKpis.value.total,
    qualityIssue: qcKpis.value.issues,
    qualityOverdue: qcKpis.value.overdue,
    qualityRate: qcKpis.value.closeRate,
    safetyTotal: safKpis.value.total,
    safetyOverdue: safKpis.value.overdue,
    safetyFollowup: safKpis.value.followup,
    safetyTimely: safKpis.value.timelyRate,
    auditTotal: auditSummary.value.total,
    privacyAccess: auditSummary.value.privacy
  }
})

const metrics = computed(() =>
  cfg.value.metricKeys
    .map(k => ({ key: k, ...METRIC_LIB[k], value: METRIC_VALUE.value[k] ?? 0 }))
    .filter(m => m.label)
)

/* ---------------- 跨模块风险预警 ---------------- */
const risks = computed(() => {
  const out = []
  if (safKpis.value.overdue) out.push({ level: 'danger', text: `${safKpis.value.overdue} 例安全事件已超出法规上报时限（SAE 24 小时 / SUSAR 7·15 日）`, to: 'safety' })
  if (qcKpis.value.overdue) out.push({ level: 'danger', text: `${qcKpis.value.overdue} 项质控任务已逾期，需立即处理`, to: 'quality' })
  const overdueVisit = METRIC_VALUE.value.visitOverdue
  if (overdueVisit) out.push({ level: 'danger', text: `${overdueVisit} 项访视已超时间窗，可能构成方案偏离`, to: 'visit' })
  if (qcKpis.value.rectifying) out.push({ level: 'warning', text: `${qcKpis.value.rectifying} 项质控问题处于整改中，待复核闭环`, to: 'quality' })
  if (subjRisk.value.length) out.push({ level: 'warning', text: `${subjRisk.value.length} 例试验参与者需关注（筛选中未决策 / 退出未记录原因）`, to: 'subject' })
  if (safKpis.value.pending) out.push({ level: 'warning', text: `${safKpis.value.pending} 例安全事件待审批，影响上报时效`, to: 'safety' })
  return out
})

/* ---------------- 项目概况 ---------------- */
/**
 * 项目概况
 * ⚠️ useWorkspaceProject().currentProject 是**精简对象**（只有 id/projectNo/name），
 * 不含 phase/sponsor/pi/progress —— 必须从项目主数据 projectRows 按 projectNo 补全。
 */
const fullProject = computed(() => {
  const pno = projectNo.value
  if (!pno) return null
  return projectRows.find(p => p.projectNo === pno) || null
})

const projectInfo = computed(() => ({
  name: currentProject.value?.shortName || currentProject.value?.name || fullProject.value?.shortName || '—',
  no: projectNo.value || '—',
  phase: fullProject.value?.phase || '—',
  sponsor: fullProject.value?.sponsor || '—',
  pi: fullProject.value?.pi || '—',
  progress: fullProject.value?.progress ?? null,
}))

const todoTotal = computed(() => todos.value.reduce((s, t) => s + (Number(t.count) || 0), 0))

/**
 * 越权访问提示
 * 路由守卫（router/permissionGuard.js）拦截后会重定向到工作台并带 ?denied=<segment>。
 */
const deniedName = computed(() => {
  const seg = String(route.query.denied || '')
  if (!seg) return ''
  const m = projectWorkspaceModules.find(x => x.segment === seg)
  return m ? m.label : seg
})
function clearDenied() {
  const q = { ...route.query }
  delete q.denied
  router.replace({ path: route.path, query: q })
}

/** 供待办数量解析的真实数据 */
const todoData = computed(() => {
  const v = projectVisits?.value || []
  const pno = projectNo.value
  const scope = rows => rows.filter(r => !r.projectNo || r.projectNo === pno)
  const auditAll = [
    ...scope(qualityAuditStore.rows),
    ...scope(subjectAuditStore.rows),
    ...scope(safetyAuditStore.rows)
  ]
  return {
    visitToday: countVisitsDueOn(v, REFERENCE_DATE),
    qualityRectifying: qcKpis.value.rectifying,
    qualityPending: qcKpis.value.pending,
    qualityClosedWithoutReport: 0,
    safetyPending: safKpis.value.pending,
    safetySae: safKpis.value.sae,
    safetyJudged: auditAll.filter(r => /判定变更/.test(r.action)).length,
    subjectScreening: subjKpis.value.screened - subjKpis.value.randomized - subjKpis.value.screenFail,
    privacyAccess: auditAll.filter(r => /隐私|盲底|导出/.test(r.action)).length
  }
})

/** 待办：数量尽量用真实数据；补上跳转目标，保证每一条都点得动 */
const todos = computed(() =>
  cfg.value.todos
    .map(t => ({ ...t, count: resolveTodoCount(t.label, t.count, todoData.value), to: t.to || TODO_TARGET[t.label] }))
    .filter(t => t.count > 0)
)
const shortcuts = computed(() => cfg.value.shortcuts.map(k => SHORTCUTS[k]).filter(Boolean))

/**
 * 跳转：目标支持 'segment' 或 'segment#view'
 * 带 view 时通过 ?view= 传给目标模块（由各模块的 useInitialView 白名单校验），
 * 这样「待回复的质控问题」能直接落到「问题台账」而非质控首页。
 */
function go(target) {
  if (!validProject.value || !canNavigateWorkbenchTarget(role.value, target)) return
  const { segment, view } = parseTodoTarget(target)
  if (!segment) return
  // 支持绝对路径（如 '/platform' —— 系统平台是顶级路由，不在 /workspace 下）
  if (segment.startsWith('/')) {
    router.push({ path: segment, query: view ? { view } : {} })
    return
  }
  if (!projectId.value) return
  router.push({
    path: `/workspace/${projectId.value}/${segment}`,
    query: view ? { view } : {}
  })
}
</script>

<template>
  <PageFrame kind="overview" class="workbench-page wb-wrap">
      <!-- 越权访问提示：由路由守卫重定向过来时展示 -->
      <div v-if="deniedName" class="wb-denied">
        <el-icon><Warning /></el-icon>
        <span>当前角色「{{ role || '未选择' }}」无权访问 <b>{{ deniedName }}</b>，已返回工作台。</span>
        <el-button link type="primary" size="small" @click="clearDenied">知道了</el-button>
      </div>

      <section v-if="!validProject" class="wb-unavailable">
        <el-empty description="项目不存在或项目编号不唯一，无法打开项目工作台。">
          <el-button type="primary" @click="router.push('/project?view=project')">返回项目列表</el-button>
        </el-empty>
      </section>
      <template v-else>
      <!-- 欢迎 + 角色视角 -->
      <PageHeader :title="projectInfo.name">
        <template #description>
          <div class="wb-hero-meta">
            <span>项目编号 {{ projectInfo.no }}</span>
            <span class="sep">·</span>
            <span>{{ projectInfo.phase }}</span>
            <span class="sep">·</span>
            <span>PI {{ projectInfo.pi }}</span>
            <span class="sep">·</span>
            <span>申办方 {{ projectInfo.sponsor }}</span>
            <template v-if="projectInfo.progress !== null">
              <span class="sep">·</span>
              <span>进度 {{ projectInfo.progress }}%</span>
            </template>
          </div>
        </template>
        <template #actions>
          <div class="wb-hero-role">
            <el-tag type="info" class="wb-role-tag">{{ role || '未选择角色' }}</el-tag>
            <p>{{ cfg.focus }}</p>
          </div>
        </template>
      </PageHeader>

      <!-- 关键指标（按角色） -->
      <div class="ctms-surface wb-section">
        <div class="ctms-surface-heading wb-section-head">
          <strong>关键指标</strong>
          <span>{{ role }} 视角 · 共 {{ metrics.length }} 项<span v-if="cfg.metricKeys.includes('visitToday')"> · 访视演示参考日 {{ REFERENCE_DATE }}</span></span>
        </div>
        <div class="wb-metrics" :style="{ '--wb-metric-columns': Math.min(metrics.length, 4) || 1 }">
          <div v-for="m in metrics" :key="m.key" class="wb-metric" :class="m.tone">
            <span>{{ m.label }}</span>
            <b>{{ m.value }}<em>{{ m.unit }}</em></b>
          </div>
        </div>
      </div>

      <div class="wb-cols">
        <!-- 我的待办 -->
        <div class="ctms-surface wb-section">
          <div class="ctms-surface-heading wb-section-head">
            <strong>我的待办</strong>
            <span>共 {{ todoTotal }} 项 · {{ todos.length }} 类 · 部分数量为演示值<span v-if="cfg.todos.some(t => ['今日待访视', '今日待执行的访视'].includes(t.label))"> · 访视演示参考日 {{ REFERENCE_DATE }}</span> · 可访问项可进入对应模块</span>
          </div>
          <div v-if="todos.length" class="wb-todos">
            <button v-for="t in todos" :key="t.label" class="wb-todo" :class="t.tone" :disabled="!canNavigateWorkbenchTarget(role, t.to)" :title="canNavigateWorkbenchTarget(role, t.to) ? '' : '当前角色无权访问目标页面'" @click="go(t.to)">
              <span class="wb-todo-dot"></span>
              <div class="wb-todo-body">
                <b>{{ t.label }}</b>
                <em v-if="t.hint">{{ t.hint }}</em>
              </div>
              <span class="wb-todo-count">{{ t.count }}</span>
              <span v-if="!canNavigateWorkbenchTarget(role, t.to)" class="wb-no-access">无访问权限</span><el-icon v-else class="wb-todo-arrow"><ArrowRight /></el-icon>
            </button>
          </div>
          <el-empty v-else description="当前角色暂无待办" :image-size="60" />
        </div>

        <!-- 风险预警 -->
        <div class="ctms-surface wb-section">
          <div class="ctms-surface-heading wb-section-head">
            <strong>风险预警</strong>
            <span>跨模块 · 共 {{ risks.length }} 项</span>
          </div>
          <div v-if="risks.length" class="wb-risks">
            <button v-for="(r, i) in risks" :key="i" class="wb-risk" :class="r.level" :disabled="!canNavigateWorkbenchTarget(role, r.to)" :title="canNavigateWorkbenchTarget(role, r.to) ? '' : '当前角色无权访问目标模块'" @click="go(r.to)">
              <el-icon><Warning /></el-icon>
              <span>{{ r.text }}</span>
              <span v-if="!canNavigateWorkbenchTarget(role, r.to)" class="wb-no-access">无访问权限</span><el-icon v-else class="wb-risk-arrow"><ArrowRight /></el-icon>
            </button>
          </div>
          <div v-else class="wb-clear">
            <el-icon><Clock /></el-icon>
            <span>当前没有需要处理的风险项</span>
          </div>
        </div>
      </div>

      <!-- 快捷入口 -->
      <div class="ctms-surface wb-section">
        <div class="ctms-surface-heading wb-section-head">
          <strong>快捷入口</strong>
          <span>{{ role }} 常用模块</span>
        </div>
        <div class="wb-shortcuts">
          <button v-for="s in shortcuts" :key="s.segment" class="wb-shortcut" :disabled="!canNavigateWorkbenchTarget(role, s.segment)" :title="canNavigateWorkbenchTarget(role, s.segment) ? '' : '当前角色无权访问目标模块'" @click="go(s.segment)">
            <el-icon><Bell /></el-icon>
            <span>{{ s.label }}</span><span v-if="!canNavigateWorkbenchTarget(role, s.segment)" class="wb-no-access">无访问权限</span>
          </button>
        </div>
      </div>

      <div class="wb-foot">
        工作台内容按当前登录角色（<b>{{ role }}</b>）聚合；切换角色后本页展示的指标、待办与快捷入口会随之变化。
      </div>
      </template>
  </PageFrame>
</template>

<style scoped>
.wb-wrap > * { flex-shrink: 0; }

/* 越权访问提示条 */
.wb-denied {
  display: flex; align-items: center; gap: 8px;
  margin: 0 0 14px; padding: 10px 14px;
  border: 1px solid #f0c36d; border-radius: 6px;
  background: #fdf6e3; color: #8a6d1f; font-size: 13px;
}
.wb-denied b { color: #8a5b00; }
.wb-denied .el-button { margin-left: auto; }

.wb-hero-meta { display: flex; flex-wrap: wrap; column-gap: var(--space-2); }
.wb-hero-meta .sep { color: var(--color-text-subtle); }
.wb-hero-role { max-width: 300px; }
.wb-role-tag { color: var(--ctms-info); background: var(--ctms-info-light); border-color: #87e8de; }
.wb-hero-role p { margin: var(--space-2) 0 0; font-size: 13px; color: var(--color-text-muted); line-height: 1.5; }

.wb-section { overflow: hidden; }
.wb-section-head { display: flex; align-items: baseline; gap: var(--space-2); }
.wb-section-head span { font-size: 13px; color: var(--color-text-muted); }

.wb-metrics { display: grid; grid-template-columns: repeat(var(--wb-metric-columns), minmax(0, 1fr)); gap: 12px; padding: 14px; }
.wb-metric { background: var(--color-bg-subtle); border: 1px solid var(--border-default); border-radius: 6px; padding: 12px 14px; }
.wb-metric span { font-size: 11.5px; color: var(--color-text-muted); }
.wb-metric b { display: block; margin-top: 6px; font-size: 24px; color: var(--color-slate-900); }
.wb-metric b em { font-style: normal; font-size: 11.5px; color: var(--color-text-muted); margin-left: 3px; font-weight: 400; }
.wb-metric.ok { border-color: #cfe4ca; background: var(--color-success-soft); }
.wb-metric.warn { border-color: #f0e3bd; background: var(--color-warning-soft); }
.wb-metric.danger { border-color: #e8ccd4; background: var(--color-danger-soft); }
.wb-metric.ok b { color: var(--color-success); }
.wb-metric.warn b { color: var(--color-warning); }
.wb-metric.danger b { color: var(--color-danger); }

.wb-cols { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }

.wb-todos, .wb-risks { padding: 10px 12px; display: flex; flex-direction: column; gap: 8px; }
.wb-todo {
  display: flex; align-items: center; gap: 10px; width: 100%; text-align: left;
  padding: 10px 12px; border: 1px solid var(--border-default); border-radius: 6px;
  background: var(--color-bg-subtle); cursor: pointer; transition: all .15s;
}
.wb-todo:hover { background: var(--color-sky-50); border-color: var(--color-primary-border); }
.wb-todo-dot { width: 7px; height: 7px; border-radius: 50%; background: #b9c2cc; flex: none; }
.wb-todo.warn .wb-todo-dot { background: #d69e00; }
.wb-todo.danger .wb-todo-dot { background: var(--color-danger); }
.wb-todo.info .wb-todo-dot { background: #0066f2; }
.wb-todo-body { flex: 1; min-width: 0; }
.wb-todo-body b { display: block; font-size: 13px; color: #24242d; }
.wb-todo-body em { display: block; margin-top: 2px; font-style: normal; font-size: 11.5px; color: var(--color-text-muted); line-height: 1.5; }
.wb-todo-count {
  flex: none; min-width: 26px; height: 22px; padding: 0 7px;
  border-radius: 11px; background: #eef1f5; color: #50505b;
  font-size: 12px; font-weight: 600;
  display: inline-flex; align-items: center; justify-content: center;
}
.wb-todo.warn .wb-todo-count { background: var(--color-warning-soft); color: var(--color-warning); }
.wb-todo.danger .wb-todo-count { background: var(--color-danger-soft); color: var(--color-danger); }
.wb-todo.info .wb-todo-count { background: #e2edfe; color: #2f7ed8; }
.wb-todo-arrow { color: #c4ccd6; flex: none; }
.wb-no-access { flex: none !important; color: var(--ctms-text-2); font-size: 11px; }
.wb-todo:disabled, .wb-risk:disabled, .wb-shortcut:disabled { cursor: not-allowed; opacity: .65; }

.wb-risk {
  display: flex; align-items: center; gap: 9px; width: 100%; text-align: left;
  padding: 10px 12px; border-radius: 6px; border: 1px solid transparent;
  font-size: 12.5px; line-height: 1.6; cursor: pointer;
}
.wb-risk.danger { background: var(--color-danger-soft); border-color: #e8ccd4; color: var(--color-danger); }
.wb-risk.warning { background: var(--color-warning-soft); border-color: #f0e3bd; color: var(--color-warning); }
.wb-risk span { flex: 1; }
.wb-risk-arrow { opacity: .5; }
.wb-clear {
  display: flex; align-items: center; gap: 8px; justify-content: center;
  padding: 34px; color: #8fa3b8; font-size: 13px;
}

.wb-shortcuts { display: flex; flex-wrap: wrap; gap: 10px; padding: 14px; }
.wb-shortcut {
  display: inline-flex; align-items: center; gap: 7px;
  padding: 9px 15px; border-radius: 6px; cursor: pointer;
  border: 1px solid var(--border-default); background: var(--color-bg); color: var(--color-slate-700);
  font-size: 13px; transition: all .15s;
}
.wb-shortcut:hover { background: var(--color-primary-soft); border-color: var(--color-primary-border); }

.wb-foot { font-size: 12px; color: var(--color-text-muted); padding: 0 4px; }
@media (max-width: 900px) {
  .wb-hero-role { width: auto; max-width: 100%; }
  .wb-metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 767px) {
  .wb-cols { grid-template-columns: minmax(0, 1fr); }
  .wb-section-head { flex-wrap: wrap; }
  .wb-denied { flex-wrap: wrap; }
}
</style>
