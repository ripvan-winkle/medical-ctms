<script setup>
import InterviewEvidencePanel from '../project-management/common/InterviewEvidencePanel.vue'
import { resolveInterviewEvidence } from '../../data/interviewProjectEvidence.js'
import { financeSessionContracts } from '../../data/financeSessionStore.js'
import { dayText } from '../../utils/datetime.js'
import { downloadCsv } from '../../utils/csvExport.js'
import { ref, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Check, Warning, Download } from '@element-plus/icons-vue'
import EngineApprovalPanel from '../common/EngineApprovalPanel.vue'
import { useStartupScope } from '../../composables/useStartupScope.js'
import { projectRows } from '../../data/projectManagement.js'
import { kickoffMeetingOf, isMeetingHeld } from '../../data/meetingManagement.js'
import { teamRowsForProject } from '../../data/studyTeam.js'
import { startupApprovalGateFor, startupLaunchState, startupChecklistState, markStartupChecklistItem } from '../../data/startupApprovals.js'
import { useRoleManagement } from '../../composables/useRoleManagement.js'
import { defaultRolePermissionKeys } from '../../data/platformManagement.js'
import { keepItem } from '../../composables/useMenuAccess.js'
import { roleChangeDestination } from '../../utils/roleTransition.js'

/** 批件未就绪时点「去处理」→ 让父级切到对应的审批页 */
const emit = defineEmits(['go'])

const route = useRoute()
const router = useRouter()
const { projectId, projectNo: workspaceProjectNo, validScope } = useStartupScope()
const { role } = useRoleManagement()
const allowed = computed(() => validScope.value && keepItem(role.value, 'startup', { key: 'startup-prep' }))
const writeAllowed = computed(() => allowed.value && (defaultRolePermissionKeys[role.value] || []).includes('startup.startup-prep.edit'))
const approvalGate = computed(() => startupApprovalGateFor(validScope.value ? workspaceProjectNo.value : ''))
const interviewGate = computed(() => workspaceProjectNo.value === 'CTMS-2026-001' ? resolveInterviewEvidence(workspaceProjectNo.value, projectRows, financeSessionContracts.value, undefined, dayText()) : null)
const canViewEvidence = (segment, view) => !roleChangeDestination(router.resolve({ path: `/workspace/${projectId.value}/${segment}`, query: { view } }), role.value)
const currentProject = computed(() => validScope.value ? projectRows.find(p => String(p.id) === projectId.value) || null : null)


const baseThresholdItems = computed(() => {
  const saved = validScope.value ? startupChecklistState.get(workspaceProjectNo.value) || {} : {}
  return [
    { id: 'contract', label: '合同与预算' },
    { id: 'team', label: '中心与研究团队' },
    { id: 'protocol', label: '方案与访视' },
    { id: 'drug', label: '药品与物资' }
  ].map(item => item.id === 'contract' && interviewGate.value ? ({ ...item, done: interviewGate.value.ready, desc: interviewGate.value.ready ? (canViewEvidence('finance', 'contract') ? `共享财务主合同 ${interviewGate.value.contract.contractNo} · 已生效` : '合同依据已核对') : '前置证据待核对', evidence: true }) : ({ ...item, done: saved[item.id] === true, desc: saved[item.id] ? '已人工核对（本会话）' : '尚未人工核对' }))
})

/**
 * 批件门槛（2026-10-27）
 * 机构 / 伦理 / 遗传办 三道批件，状态**由批件登记结果派生**，不再写死 done: true。
 * 判定口径见 data/startupApprovals.js：有批件号 + 未过期。
 */
const approvalItems = computed(() => approvalGate.value.map(g => {
  if (interviewGate.value && ['institution', 'ethics'].includes(g.key)) {
    const row = g.key === 'institution' ? interviewGate.value.institution : interviewGate.value.ethics
    const canView = canViewEvidence('startup', g.key === 'institution' ? 'institution-review' : 'ethics-review')
    return { id: g.key, done: !!row, label: g.label, desc: row ? (canView ? `合成证据：${row.approvalNo || row.id} · ${row.status}` : '相关依据已核对') : '合成来源缺失、冲突或失效，待核对', approval: true }
  }
  return { id: g.key, done: g.ok, label: g.label, desc: g.reason, approval: true }
}))

/** 启动会：会议管理是唯一来源（不再在本页写死「已完成」） */
const kickoffMeeting = computed(() => validScope.value ? kickoffMeetingOf(workspaceProjectNo.value) : null)

/** 启动会门槛项：状态来自会议管理台账 */
const meetingItem = computed(() => {
  const m = kickoffMeeting.value
  return {
    id: 'meeting',
    done: isMeetingHeld(m),
    label: '启动会',
    desc: m
      ? `会议管理：${m.title}（${m.meetingNo} · ${m.status}）`
      : '尚未在「会议管理」中创建启动会，点击前往创建',
    meeting: true
  }
})

/** 门槛项 = 本地项 + 启动会（启动会排在最后，与启动链路一致） */
const thresholdItems = computed(() => [...approvalItems.value, ...baseThresholdItems.value, meetingItem.value])

/** 启动清单是否全部核对通过 */
const allChecked = computed(() => validScope.value && thresholdItems.value.every(i => i.done))
// Only the 001 interview case adds evidence gating to the approval panel.
const engineActionable = computed(() => writeAllowed.value && (!interviewGate.value || allChecked.value))
const validateEngineAction = () => engineActionable.value && !!currentProject.value
const statCards = computed(() => {
  const members = validScope.value ? teamRowsForProject(workspaceProjectNo.value) : []
  const checked = thresholdItems.value.filter(item => item.done).length
  return [
    { icon: '批', label: '批件门槛', value: `${approvalItems.value.filter(item => item.done).length} / ${approvalItems.value.length}`, sub: '已登记且未过期', color: 'blue' },
    { icon: '人', label: '研究团队', value: String(members.length), sub: `已授权 ${members.filter(member => member.authStatus === '已授权').length} 人`, color: 'green' },
    { icon: '会', label: '启动会', value: kickoffMeeting.value?.status || '未创建', sub: '来自会议管理', color: 'blue' },
    { icon: '核', label: '启动核对', value: `${checked} / ${thresholdItems.value.length}`, sub: '含人工核对项', color: 'green' }
  ]
})
/** 是否已执行项目启动（启动后中心开放入组） */
const launched = computed({ get: () => validScope.value && startupLaunchState.get(workspaceProjectNo.value) === true, set: value => { if (validScope.value) startupLaunchState.set(workspaceProjectNo.value, value) } })

function exportList() {
  if (!allowed.value) return ElMessage.warning('当前项目无法确认或无权操作')
  const header = ['项目编号', '核对项', '状态', '说明']
  downloadCsv(`${workspaceProjectNo.value}_启动清单.csv`, header, thresholdItems.value.map(item => [workspaceProjectNo.value, item.label, item.done ? '已完成' : '待处理', item.desc]))
  ElMessage.success('启动清单已导出')
}
/** 项目启动：启动清单全部核对通过后，执行启动审批并开放入组 */
function updatePlan() {
  if (!writeAllowed.value) return ElMessage.warning('当前项目无法确认或无权操作')
  const openedProject = workspaceProjectNo.value
  const openedRole = role.value
  if (launched.value) {
    ElMessage.info('本会话已模拟标记项目启动')
    return
  }
  const blocked = approvalItems.value.filter(g => !g.done)
  if (blocked.length) {
    ElMessage.warning(`启动前置批件未就绪：${blocked.map(g => `${g.label}（${g.desc}）`).join('；')}`)
    return
  }
  if (!allChecked.value) {
    ElMessage.warning('启动清单尚有未完成项，请先完成全部核对')
    return
  }
  ElMessageBox.confirm(
    '确认在本会话中模拟标记项目启动？此操作不会向外部系统提交或实际开放入组。',
    '项目启动确认',
    { confirmButtonText: '确认启动', cancelButtonText: '取消', type: 'warning', closeOnHashChange: false }
  ).then(() => {
    if (!writeAllowed.value || workspaceProjectNo.value !== openedProject || role.value !== openedRole || !allChecked.value) return ElMessage.warning('项目、角色或启动条件已变化，请重新核对')
    launched.value = true
    ElMessage.success('本会话已模拟标记项目启动')
  }).catch(() => {})
}
/** 前往会议管理（启动会已迁移至该模块，会议管理是启动会的唯一来源） */
function goMeeting() {
  if (!allowed.value) return ElMessage.warning('当前项目无法确认或无权操作')
  router.push({ path: `/workspace/${projectId.value}/meeting`, query: { ...route.query } })
}

function resolveCheckItem(id) {
  if (!allowed.value) return ElMessage.warning('当前项目无法确认或无权操作')
  // 启动会不在这里「点一下就完成」—— 它由会议管理台账里的会议状态决定
  if (id === 'meeting') { goMeeting(); return }
  // 批件门槛：不在这里勾选，跳到对应审批页登记批件
  const APPROVAL_ROUTE = { institution: 'institution-review', ethics: 'ethics-review', hgrac: 'hgrac-approval' }
  if (APPROVAL_ROUTE[id]) { emit('go', APPROVAL_ROUTE[id]); return }
  const item = baseThresholdItems.value.find(c => c.id === id)
  if (item?.evidence) return ElMessage.warning('合同与立项、伦理证据需核对，不能人工绕过')
  if (writeAllowed.value && item && !item.done) {
    const openedProject = workspaceProjectNo.value
    const openedRole = role.value
    ElMessageBox.confirm(`确认已人工核对「${item.label}」？此标记仅保留在本次会话。`, '人工核对', { type: 'info', closeOnHashChange: false })
      .then(() => { if (!writeAllowed.value || openedProject !== workspaceProjectNo.value || openedRole !== role.value) return ElMessage.warning('项目或角色已变化，请重新核对'); markStartupChecklistItem(openedProject, id); ElMessage.success('已记录人工核对') })
      .catch(() => {})
  }
}
</script>

<template>
  <div class="startup-page">
    <InterviewEvidencePanel v-if="allowed && workspaceProjectNo === 'CTMS-2026-001'" inline :project-no="workspaceProjectNo" />
    <el-alert v-if="!validScope" title="当前项目无法唯一确认，启动核对暂不可用。" type="warning" :closable="false" show-icon />
    <!-- 页面标题栏 -->
    <div class="page-header">
      <div class="header-left">
        <div class="breadcrumb">
          <span>项目中心</span>
          <span class="sep">/</span>
          <span>{{ currentProject?.shortName || '项目' }}</span>
          <span class="sep">/</span>
          <span class="current">启动准备与启动会</span>
        </div>
        <h2 class="page-title">启动管理</h2>
        <p class="page-subtitle">核对项目启动条件；人工标记和启动结果仅保存在本次会话。</p>
      </div>
      <div class="header-actions">
        <el-button :disabled="!allowed" @click="goMeeting">会议管理</el-button>
        <el-button :disabled="!allowed" @click="exportList"><el-icon><Download /></el-icon>导出启动清单</el-button>
        <el-button v-if="writeAllowed" type="primary" @click="updatePlan">项目启动</el-button>
      </div>
    </div>

    <div class="lifecycle-section">
      <div class="lifecycle-label"><strong>项目当前状态</strong><span>{{ currentProject?.phase || '阶段未提供' }} · {{ currentProject?.status || '状态未提供' }}</span></div>
    </div>

    <!-- 统计卡片 -->
    <div class="stats-grid">
      <div v-for="(card, i) in statCards" :key="i" class="stat-card">
        <div class="stat-icon" :class="card.color">{{ card.icon }}</div>
        <div class="stat-body">
          <div class="stat-label">{{ card.label }}</div>
          <div class="stat-value">{{ card.value }}</div>
          <div class="stat-note">{{ card.sub }}</div>
        </div>
      </div>
    </div>

    <!-- 启动门槛 -->
    <div class="threshold-section">
      <div class="section-title">启动门槛</div>
      <div class="threshold-grid">
        <div
          v-for="item in thresholdItems"
          :key="item.id"
          class="threshold-item"
          :class="{ done: item.done }"
          @click="resolveCheckItem(item.id)"
        >
          <div class="threshold-status">
            <el-icon v-if="item.done" class="check-icon"><Check /></el-icon>
            <el-icon v-else class="warn-icon"><Warning /></el-icon>
          </div>
          <div class="threshold-content">
            <div class="threshold-label"><b>{{ item.label }}</b></div>
            <div class="threshold-desc">{{ item.desc }}</div>
          </div>
          <el-button v-if="!item.done && (writeAllowed || ['meeting', 'institution', 'ethics', 'hgrac'].includes(item.id))" link type="primary" size="small" @click.stop="resolveCheckItem(item.id)">处理</el-button>
        </div>
      </div>
    </div>

    <!-- 启动审批流 -->
    <div class="launch-approval-section">
      <div class="section-title">启动审批流</div>
      <EngineApprovalPanel v-if="validScope" :actionable="engineActionable" :validate-action="validateEngineAction"
        process-definition-key="CTMS_StartupApproval"
        :business-key="workspaceProjectNo || ''"
        :business-name="currentProject?.name || ''"
        :record="currentProject"
        :summary-fields="['projectNo', 'name', 'sponsor', 'pi', 'phase']"
      />
    </div>
  </div>
</template>

<style scoped>
.startup-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 16px;
  background: #f7f7f8;
  min-height: 100%;
}

/* 标题栏 */
.page-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  background: #fff;
  border-radius: 8px;
  padding: 20px 24px;
  box-shadow: 0 1px 4px rgba(0,0,0,0.06);
}
.header-left { display: flex; flex-direction: column; gap: 6px; }
.breadcrumb { display: flex; align-items: center; gap: 6px; font-size: 13px; color: #898C95; }
.breadcrumb .sep { color: #b4b7be; }
.breadcrumb .current { color: #0066f2; }
.page-title { font-size: var(--ctms-fs-page-title); font-weight: 600; margin: 0; color: var(--ctms-text-1); }
.page-subtitle { font-size: 13px; color: #898C95; margin: 0; }
.header-actions { display: flex; gap: 10px; align-items: center; }

/* 生命周期进度条 */
.lifecycle-section {
  background: #fff;
  border-radius: 8px;
  padding: 16px 24px;
  box-shadow: 0 1px 4px rgba(0,0,0,0.06);
}
.lifecycle-label {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 13px;
  color: #898C95;
  margin-bottom: 16px;
}
.lifecycle-label strong { color: #24242d; font-size: 14px; }
.lifecycle-timeline {
  display: flex;
  align-items: center;
  gap: 0;
}
.lifecycle-step {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  flex: 1;
  cursor: default;
}
.step-dot {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  font-weight: 600;
  border: 2px solid #e6e6e7;
  color: #b4b7be;
  background: #fff;
  transition: all 0.2s;
}
.lifecycle-step.done .step-dot {
  border-color: #2a8018;
  background: #2a8018;
  color: #fff;
}
.lifecycle-step.current .step-dot {
  border-color: #0066f2;
  background: #0066f2;
  color: #fff;
  box-shadow: 0 0 0 3px rgba(0, 101, 242,0.15);
}
.step-name {
  font-size: 12px;
  color: #b4b7be;
  text-align: center;
  white-space: nowrap;
}
.lifecycle-step.done .step-name,
.lifecycle-step.current .step-name { color: #24242d; }
.lifecycle-connector {
  flex: 1;
  height: 2px;
  background: #e6e6e7;
  margin: 0 4px;
  margin-bottom: 20px;
}
.lifecycle-connector.done { background: #2a8018; }

/* 统计卡片 */
.stats-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 14px;
}
.stat-card {
  background: #fff;
  border-radius: 8px;
  padding: 16px 18px;
  display: flex;
  align-items: center;
  gap: 14px;
  box-shadow: 0 1px 4px rgba(0,0,0,0.06);
}
.stat-icon {
  width: 44px;
  height: 44px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  font-weight: 700;
  flex-shrink: 0;
}
.stat-icon.green { background: #e6f1e4; color: #2a8018; }
.stat-icon.blue  { background: #e2edfe; color: #0066f2; }
.stat-body { display: flex; flex-direction: column; gap: 2px; flex: 1; min-width: 0; }
.stat-label { font-size: 12px; color: #898C95; }
.stat-value { font-size: 22px; font-weight: 700; color: #24242d; }
.stat-note { font-size: 11px; color: #b4b7be; }

/* 启动门槛 */
.threshold-section {
  background: #fff;
  border-radius: 8px;
  padding: 16px 20px;
  box-shadow: 0 1px 4px rgba(0,0,0,0.06);
}
.launch-approval-section {
  background: #fff;
  border-radius: 8px;
  padding: 16px 20px;
  box-shadow: 0 1px 4px rgba(0,0,0,0.06);
}
.launch-approval-section .section-title { margin-bottom: 12px; }
.section-title {
  font-size: 15px;
  font-weight: 600;
  color: #24242d;
  margin-bottom: 14px;
  padding-bottom: 10px;
  border-bottom: 1px solid #f1f1f2;
}
.threshold-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}
.threshold-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 8px;
  border: 1px solid #e6e6e7;
  cursor: pointer;
  transition: all 0.15s;
}
.threshold-item:hover { border-color: #0066f2; background: #f5faff; }
.threshold-item.done { border-color: #e1f3d8; background: #e6f1e4; }
.threshold-status { flex-shrink: 0; }
.check-icon { font-size: 18px; color: #2a8018; }
.warn-icon { font-size: 18px; color: #d69e00; }
.threshold-content { flex: 1; min-width: 0; }
.threshold-label { font-size: 13px; color: #24242d; }
.threshold-desc { font-size: 12px; color: #898C95; margin-top: 2px; }
@media (max-width: 1024px) { .stats-grid, .threshold-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 767px) { .startup-page { padding: 12px; } .page-header { flex-wrap: wrap; gap: 12px; padding: 16px; } .header-actions { flex-wrap: wrap; } .stats-grid, .threshold-grid { grid-template-columns: minmax(0, 1fr); } }
</style>
