<script setup>
import TableScrollRegion from '../common/TableScrollRegion.vue'
import { computed } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Flag, UserFilled, TrendCharts } from '@element-plus/icons-vue'
import { PROJECT_TEAMS, PROJECT_LIFECYCLE } from '../../data/projectManagement.js'
import {
  milestonesOf as computeMilestones,
  milestoneEvidence,
  confirmMilestone,
  earlyDeclareMilestone,
  registerMilestone
} from '../../data/milestones.js'
import { gateChecksOf } from '../../data/milestoneGates.js'
import { logClosingAudit } from '../../data/closingAudit.js'
import { generateTasksFromMilestone } from '../../composables/useQualityManagement.js'
import InterviewSessionPanel from './common/InterviewSessionPanel.vue'
import { interviewScenario } from '../../composables/useInterviewExecution.js'
import { currentInterviewProject, INTERVIEW_HISTORICAL_START } from '../../data/interviewStartupSession.js'
import ApprovalFlowDiagram from './dialogs/ApprovalFlowDiagram.vue'
import { useClosingActionContext } from '../../composables/useClosingActionContext.js'

/**
 * 项目详情面板 —— 阶段流转 + 里程碑 + 团队分工
 *
 * 从「项目列表」的详情抽屉里抽出来，让两处共用同一份实现：
 *   ① 项目管理 · 项目列表 → 详情抽屉
 *   ② 阶段管理 · 项目阶段管理 → 独立页面
 * 抽出来的原因很直接：里程碑的判定、门控、登记、双签、下游联动逻辑都在这块，
 * 复制一份必然两边行为不一致。
 */
const props = defineProps({
  project: { type: Object, required: true },
  active: { type: Boolean, default: true },
  editable: { type: Boolean, default: false }
})

/* ---------- 里程碑 ---------- */
/** 基准日（Mock 固定，避免每次渲染结果漂移） */
const actionContext = useClosingActionContext(props)
const TODAY = '2026-09-18'
/** 里程碑确认人（原型固定为机构办当前用户） */
const CURRENT_OPERATOR = '钱某（机构办）'

const interviewCase = computed(() => {
  const project = currentInterviewProject()
  return !!project && props.project?.projectNo === project.projectNo && String(props.project.id) === String(project.id)
})
const milestones = computed(() => {
  const items = props.project ? computeMilestones(props.project.projectNo) : []
  return interviewCase.value ? items.filter(item => !['approval', 'ethics', 'contract', 'siv'].includes(item.key)) : items
})
const team = computed(() => (props.project ? (PROJECT_TEAMS[props.project.projectNo] || []) : []))

/** 阶段流转：立项批准 → 伦理与合同 → 启动准备 → 中心启动 → 入组与在研 → 结题关中心 → 归档 */
const lifecycleSteps = computed(() => {
  const p = props.project
  if (!p) return []
  const phase = p.phase
  let currentIdx = 2
  if (phase === '立项阶段') currentIdx = 2
  else if (phase === '实施阶段') currentIdx = 4
  else if (phase === '关中心阶段') currentIdx = 5
  return PROJECT_LIFECYCLE.map((name, i) => ({
    id: 'L' + i,
    name,
    status: i < currentIdx ? 'passed' : (i === currentIdx ? 'current' : 'pending'),
    role: i === 0 ? '机构办' : i <= 2 ? '机构办 / 申办方' : '项目组',
    mode: i === 6 ? '系统' : '串行'
  }))
})

function milestoneTagType(s) {
  if (s === '已完成') return 'success'
  if (s === '待确认') return 'danger'
  if (s === '进行中') return 'warning'
  return 'info'
}

function statusType(value) {
  if (value === '进行中' || value === '审批通过') return 'success'
  if (value === '待审批') return 'warning'
  if (value === '已驳回') return 'danger'
  if (value === '关中心') return 'info'
  return ''
}

/* ---------- 落定与联动 ---------- */
/** 落定后的下游联动（确认 / 宣告 / 登记共用） */
function runDownstream(def, projectNo, opts = {}) {
  const done = []
  if ((def.downstream || []).includes('quality')) {
    const tasks = generateTasksFromMilestone(projectNo, def.key)
    if (tasks.length) done.push(`已生成 ${tasks.length} 条质控任务（${tasks.map(t => t.taskNo).join('、')}）`)
  }
  // 不可逆操作同步写结项留痕 —— 与「结项管理」同源，避免同一个业务动作两处各记一份
  if (def.closingAudit) {
    logClosingAudit({
      projectNo,
      action: def.closingAudit,
      target: `${props.project?.shortName || projectNo} / EDC 数据库`,
      operator: CURRENT_OPERATOR,
      role: '机构办',
      detail: `由里程碑「${def.name}」落定触发${opts.reviewer ? `；双签：${CURRENT_OPERATOR} 发起、${opts.reviewer} 复核` : ''}`
    })
    done.push(`已写入结项留痕「${def.closingAudit}」`)
  }
  return done
}

/** 取某节点的门控检查结果（卡片上展示「还差什么」） */
function gatesOf(m) {
  const projectNo = props.project?.projectNo
  if (!projectNo || !m.hasGate) return []
  return gateChecksOf(projectNo, m.key)
}

/** 阻塞项未满足时禁止落定 */
function gateBlocked(m) {
  return gatesOf(m).some(c => c.blocking && !c.pass)
}

/**
 * 登记实际日期（manual 类节点，含数据库锁定 / 总结报告这类门控节点）
 *
 * 门控条件未满足时不允许登记；有双签要求的节点必须填复核人。
 */
function handleRegister(m) {
  const context = actionContext.capture()
  const projectNo = props.project?.projectNo
  if (!actionContext.matches(context) || !projectNo) return
  const snapshot = JSON.stringify(m)
  const checks = gatesOf(m)
  const blocked = checks.filter(c => c.blocking && !c.pass)
  if (blocked.length) {
    return ElMessage.warning(`「${m.name}」前置条件未满足：${blocked.map(c => c.label + (c.detail ? `（${c.detail}）` : '')).join('；')}`)
  }
  const manual = checks.filter(c => c.type === 'manual').map(c => c.label)
  const tip = [
    `「${m.name}」实际日期（YYYY-MM-DD）：`,
    manual.length ? `\n需同时确认：${manual.join('、')}` : '',
    m.doubleSign ? '\n本节点为不可逆操作，需填写复核人（双签）。' : ''
  ].join('')
  ElMessageBox.prompt(tip, `登记「${m.name}」`, {
    inputValue: TODAY,
    inputPlaceholder: 'YYYY-MM-DD',
    inputValidator: v => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '').trim()) ? true : '请填写 YYYY-MM-DD 格式的日期'),
    confirmButtonText: '登记',
    cancelButtonText: '取消'
  }).then(({ value }) => {
    const at = String(value).trim()
    if (m.doubleSign) {
      // 双签：再问一次复核人
      ElMessageBox.prompt('请输入复核人（不可逆操作需双签）：', `复核「${m.name}」`, {
        inputPlaceholder: '如：机构办 / 褚主任',
        inputValidator: v => (v && v.trim() ? true : '复核人不能为空'),
        confirmButtonText: '确认登记',
        cancelButtonText: '取消'
      }).then(({ value: reviewer }) => {
        finishRegister(m, projectNo, at, String(reviewer).trim(), manual, context, snapshot)
      }).catch(() => {})
      return
    }
    finishRegister(m, projectNo, at, '', manual, context, snapshot)
  }).catch(() => {})
}

function finishRegister(m, projectNo, at, reviewer, manualGates, context, snapshot) {
  const current = milestones.value.find(item => item.key === m.key)
  if (!actionContext.matches(context) || !current || JSON.stringify(current) !== snapshot || gateBlocked(current)) return ElMessage.warning('项目、角色或里程碑已变化，请重新检查')
  const def = registerMilestone(projectNo, m.key, CURRENT_OPERATOR, { at, reviewer, manualGates })
  if (!def) return ElMessage.warning('登记失败：请检查必填项')
  const done = runDownstream(def, projectNo, { reviewer })
  ElMessage.success(`「${m.name}」已登记为 ${at}${done.length ? '，' + done.join('；') : ''}`)
}

/** 确认里程碑达成 → 落定实际日期；若节点声明了下游联动则一并触发 */
function handleConfirmMilestone(m) {
  const context = actionContext.capture()
  const projectNo = props.project?.projectNo
  if (!actionContext.matches(context) || !projectNo) return
  const def = confirmMilestone(projectNo, m.key, CURRENT_OPERATOR)
  if (!def) return
  const done = runDownstream(def, projectNo)
  ElMessage.success(`「${m.name}」已确认达成${done.length ? '，' + done.join('；') : ''}`)
}

/**
 * 宣告提前终止入组（口径 B）
 *
 * 计划入组数永远到不了时（提前终止入组），只靠阈值判定里程碑会永久卡死，
 * 下游的数据库锁定、总结报告都无法推进 —— 因此提供这条人工宣告通道。
 */
function handleEarlyDeclare(m) {
  const context = actionContext.capture()
  const projectNo = props.project?.projectNo
  if (!actionContext.matches(context) || !projectNo) return
  const snapshot = JSON.stringify(m)
  ElMessageBox.prompt(
    `「${m.name}」尚未达到判定阈值。提前终止入组需填写理由（将写入确认记录）：`,
    m.declareLabel || '提前宣告',
    { inputPlaceholder: '如：申办方决定提前终止入组，已获伦理批准', inputValidator: v => (v && v.trim() ? true : '理由不能为空'), confirmButtonText: '确认宣告', cancelButtonText: '取消' }
  ).then(({ value }) => {
    const current = milestones.value.find(item => item.key === m.key)
    if (!actionContext.matches(context) || !current || JSON.stringify(current) !== snapshot) return ElMessage.warning('项目、角色或里程碑已变化，请重新检查')
    const def = earlyDeclareMilestone(projectNo, m.key, CURRENT_OPERATOR, value)
    if (!def) return ElMessage.warning('宣告失败：理由不能为空')
    const done = runDownstream(def, projectNo)
    ElMessage.success(`「${m.name}」已宣告提前终止入组${done.length ? '，' + done.join('；') : ''}`)
  }).catch(() => {})
}
</script>

<template>
  <div class="project-detail-panel">
    <div class="pd-head">
      <div>
        <strong>{{ project.name }}</strong>
        <span>{{ project.sponsor }} · {{ project.type }} / {{ project.subType }} · CRO {{ project.cro }}</span>
      </div>
      <el-tag :type="statusType(project.status)" effect="plain" size="small">{{ interviewCase ? '历史 · ' + project.status : project.status }}</el-tag>
    </div>

    <div class="pd-kv">
      <span class="k">项目编号</span><span class="v">{{ project.projectNo }}</span>
      <span class="k">项目简称</span><span class="v">{{ project.shortName }}</span>
      <span class="k">主要研究者</span><span class="v">{{ project.pi }}</span>
      <span class="k">承担科室</span><span class="v">{{ project.department }}</span>
      <span class="k">项目阶段</span><span class="v">{{ interviewCase ? interviewScenario.projectPhase : project.phase }}</span>
      <span class="k">{{ interviewCase ? '历史启动日期' : '立项日期' }}</span><span class="v">{{ interviewCase ? INTERVIEW_HISTORICAL_START : project.startupDate }}</span>
      <template v-if="!interviewCase">
      <span class="k">项目进度</span>
      <span class="v"><el-progress :percentage="project.progress" :stroke-width="10"><span class="ctms-progress-value">{{ project.progress }}%</span></el-progress></span>
      </template>
    </div>

    <h2 class="pd-block-title">
      <el-icon aria-hidden="true"><TrendCharts /></el-icon>
      <span>项目阶段流转</span>
      <em v-if="!interviewCase">立项 → 伦理合同 → 启动准备 → 中心启动 → 入组在研 → 结题关中心 → 归档</em>
    </h2>
    <InterviewSessionPanel v-if="interviewCase" history />
    <ApprovalFlowDiagram v-else :steps="lifecycleSteps" />

    <h2 class="pd-block-title">
      <el-icon aria-hidden="true"><Flag /></el-icon>
      <span>{{ interviewCase ? '既有试验执行及关中心里程碑' : '里程碑 / 关键节点' }}</span>
      <em>共 {{ milestones.length }} 个 · 逾期 {{ milestones.filter(m => m.overdue).length }} 个 · 滞后完成 {{ milestones.filter(m => m.slipped).length }} 个</em>
    </h2>
    <div class="pd-milestones">
      <div v-for="(m, i) in milestones" :key="m.name" class="pd-milestone" :class="{ done: m.status === '已完成', doing: m.status === '进行中', late: m.overdue }">
        <div class="pd-ms-dot">{{ m.status === '已完成' ? '✓' : i + 1 }}</div>
        <div class="pd-ms-body">
          <div class="pd-ms-name">
            <b>{{ m.name }}</b>
            <el-tag v-if="m.key_node" type="warning" effect="dark" size="small">关键</el-tag>
            <el-tag :type="milestoneTagType(m.status)" effect="plain" size="small">{{ m.status }}</el-tag>
            <el-tag v-if="m.auto && m.status === '已完成'" type="info" effect="plain" size="small">自动达成</el-tag>
            <el-tag v-if="m.overdue" type="danger" effect="plain" size="small">逾期</el-tag>
            <el-tag v-else-if="m.slipped" type="warning" effect="plain" size="small">滞后完成</el-tag>
          </div>
          <div class="pd-ms-date">
            计划 {{ m.plan || '—' }}　实际 {{ m.actual || '—' }}
          </div>
          <!-- 待确认：给出判定依据，让人知道「为什么现在可以确认」 -->
          <div v-if="m.confirmable" class="pd-ms-evidence">
            <span>{{ milestoneEvidence(project.projectNo, m.key) }}</span>
            <el-button v-if="editable" type="primary" size="small" @click="handleConfirmMilestone(m)">确认达成</el-button>
          </div>
          <!-- 未达阈值但允许提前宣告（口径 B）：否则计划数到不了，里程碑永久卡死 -->
          <div v-else-if="m.declarable" class="pd-ms-evidence is-info">
            <span>{{ milestoneEvidence(project.projectNo, m.key) }}</span>
            <el-button v-if="editable" size="small" @click="handleEarlyDeclare(m)">{{ m.declareLabel }}</el-button>
          </div>
          <!-- 人工登记类节点（含数据库锁定 / 总结报告这类门控节点） -->
          <div v-else-if="m.manual && m.status !== '已完成'" class="pd-ms-evidence" :class="gateBlocked(m) ? '' : 'is-info'">
            <div class="pd-ms-gates">
              <span v-if="!m.hasGate">需人工登记实际日期</span>
              <template v-else>
                <span class="pd-ms-gate-title">前置条件（{{ gatesOf(m).filter(c => c.pass).length }}/{{ gatesOf(m).length }}）</span>
                <span v-for="c in gatesOf(m)" :key="c.label" class="pd-ms-gate" :class="{ ok: c.pass, manual: c.type === 'manual' }">
                  {{ c.pass ? '✓' : (c.type === 'manual' ? '○' : '✗') }} {{ c.label }}<em v-if="c.detail && !c.pass">{{ c.detail }}</em>
                </span>
              </template>
            </div>
            <el-button v-if="editable" size="small" :type="gateBlocked(m) ? 'info' : 'primary'" :disabled="gateBlocked(m)" @click="handleRegister(m)">
              登记实际日期
            </el-button>
          </div>
        </div>
      </div>
    </div>

    <h2 class="pd-block-title">
      <el-icon aria-hidden="true"><UserFilled /></el-icon>
      <span>项目团队与分工</span>
      <em>授权到人 · 分工到任务</em>
    </h2>
    <TableScrollRegion label="项目研究团队">
    <el-table data-ctms-table-id="55df327f-1" :data-ctms-table-variant="project.projectNo" :data="team" border stripe size="small" class="project-display-table">
      <el-table-column prop="name" label="姓名" width="90" />
      <el-table-column prop="role" label="角色" width="150" />
      <el-table-column prop="org" label="所属" width="150" show-overflow-tooltip />
      <el-table-column prop="duty" label="分工 / 职责" min-width="220" show-overflow-tooltip />
      <el-table-column label="归属" width="110" align="center">
        <template #default="scope">
          <el-tag size="small" effect="plain" :type="scope.row.side === '机构' ? 'primary' : 'info'">{{ scope.row.side }}</el-tag>
        </template>
      </el-table-column>
    </el-table>
    </TableScrollRegion>

    <el-alert type="info" :closable="false" show-icon class="pd-note">
      <template #title>里程碑跟踪口径</template>
      <span>
        <b>逾期</b>＝计划日期已过但尚未完成，需重点跟进并在项目管理会上说明纠偏措施；
        <b>滞后完成</b>＝已完成但实际晚于计划，仅记录偏差、不告警。
        其中 <b>首例入组、末例入组、数据库锁定</b> 为关键节点，逾期须上报申办方。
      </span>
    </el-alert>
  </div>
</template>

<style scoped>
.pd-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding-bottom: 12px; border-bottom: 1px solid #e6e6e7; }
.pd-head strong { font-size: 14px; color: #24242d; display: block; }
.pd-head span { display: block; font-size: 12px; color: var(--ctms-text-2); margin-top: 4px; }
.pd-kv { display: grid; grid-template-columns: 82px 1fr 82px 1fr; gap: 9px 12px; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); margin: 14px 0; }
.pd-kv .k { color: var(--ctms-text-2); }
.pd-kv .v { color: #24242d; }
.pd-block-title { display: flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 600; color: #24242d; margin: 16px 0 10px; }
.pd-block-title em { margin-left: auto; font-style: normal; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); font-weight: 400; color: var(--ctms-text-2); }
.pd-milestones { display: flex; flex-direction: column; gap: 6px; }
.pd-milestone { display: flex; align-items: center; gap: 10px; padding: 8px 11px; border: 1px solid #e6e6e7; border-radius: 6px; }
.pd-milestone.done { border-color: #cfe4ca; background: #fbfff8; }
.pd-milestone.doing { border-color: #f0e3bd; background: #fffdf8; }
.pd-milestone.late { border-color: #e8ccd4; background: #fffafa; }
.pd-ms-dot {
  width: 22px; height: 22px; flex: 0 0 22px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  background: #f0f2f5; color: var(--ctms-text-2); font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux);
}
.pd-ms-evidence {
  margin-top: 6px; padding: 6px 9px; border-radius: 4px;
  background: #fef6f6; border: 1px solid #e8ccd4;
  display: flex; align-items: center; justify-content: space-between; gap: 10px;
  font-size: var(--ctms-fs-aux);
  line-height: var(--ctms-lh-aux); color: #a94442;
}
.pd-ms-evidence.is-info { background: #f4f7fb; border-color: #d9e3f0; color: #4a5a6b; }
.pd-ms-gates { display: flex; flex-wrap: wrap; gap: 4px 12px; align-items: baseline; }
.pd-ms-gate-title { font-weight: 600; }
.pd-ms-gate { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.pd-ms-gate.ok { color: #3f8f14; }
.pd-ms-gate.manual { color: #8a6d3b; }
.pd-ms-gate em { font-style: normal; opacity: .8; margin-left: 4px; }
.pd-milestone.done .pd-ms-dot { background: var(--el-color-success); color: #fff; }
.pd-milestone.doing .pd-ms-dot { background: #d69e00; color: #fff; }
.pd-milestone.late .pd-ms-dot { background: #a01838; color: #fff; }
.pd-ms-body { flex: 1; min-width: 0; }
.pd-ms-name { display: flex; align-items: center; gap: 7px; }
.pd-ms-name b { font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); color: #24242d; }
.pd-ms-date { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); margin-top: 3px; }
.pd-note { margin-top: 16px; }
.project-detail-container .pd-head { padding-bottom: var(--space-4); border-color: var(--ctms-border); }
.project-detail-container .pd-head strong,
.project-detail-container .pd-block-title { font-size: var(--ctms-fs-section-title); line-height: 24px; color: var(--ctms-text-1); }
.project-detail-container .pd-kv { gap: var(--space-2) var(--space-3); font-size: var(--ctms-fs-body); margin: var(--space-4) 0; }
.project-detail-container .pd-kv .v { min-width: 0; overflow-wrap: anywhere; }
.project-detail-container .pd-kv .k, .project-detail-container .pd-block-title em {
  font-size: var(--ctms-fs-aux);
  line-height: var(--ctms-lh-aux);
  color: var(--ctms-text-2);
}
@media (max-width: 767px) {
  .pd-kv { grid-template-columns: 82px minmax(0, 1fr); }
  .pd-kv .v { min-width: 0; overflow-wrap: anywhere; }
  .pd-block-title { flex-wrap: wrap; }
  .pd-block-title em { flex-basis: 100%; margin-left: 0; }
  .pd-ms-name, .pd-ms-evidence { flex-wrap: wrap; }
}
</style>
