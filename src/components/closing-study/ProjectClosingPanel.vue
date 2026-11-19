<script setup>
import { computed, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Download, Upload, Check, Warning, DocumentChecked, Money, Box } from '@element-plus/icons-vue'
import { subjectRows } from '../../data/subjectManagement.js'
import { closingDrugEvidence, assessClosingDrugEvidence } from '../../data/closingDrugReconciliation.js'
import { documentLibrary } from '../../data/documentManagement.js'
import { projectFilesOf } from '../../utils/fileUtils.js'
import { closingRecordOf } from '../../data/closingManagement.js'
import { logClosingAudit } from '../../data/closingAudit.js'
import EngineApprovalPanel from '../common/EngineApprovalPanel.vue'
import { downloadCsv } from '../../utils/csvExport.js'
import { dayText } from '../../utils/datetime.js'
import { useClosingActionContext } from '../../composables/useClosingActionContext.js'
import { useRoleManagement } from '../../composables/useRoleManagement.js'
import { currentAccount, userRows } from '../../data/platformManagement.js'

/**
 * 结题结题面板
 *
 * 原「结项管理 → 结题与结题」子菜单的内容，现并入「阶段管理 → 项目阶段管理」。
 * 只接收 `project` 由父级传入 —— 不在这里取工作区上下文，
 * 免得「项目列表详情抽屉」复用本组件时拿到的是另一个项目的上下文。
 */
const props = defineProps({
  project: { type: Object, required: true },
  active: { type: Boolean, default: true },
  editable: { type: Boolean, default: false }
})

const projectNo = computed(() => props.project?.projectNo || '')
const { role } = useRoleManagement()
const operator = computed(() => userRows.find(user => user.account === currentAccount)?.name || currentAccount)
const actionContext = useClosingActionContext(props)

/* ---------- 数据 ---------- */
const record = computed(() => closingRecordOf(projectNo.value))
const issues = computed(() => record.value.issues || [])

/** 该项目的全部文件（按项目定位目录，避免列出别的项目的文件） */
const projectFiles = computed(() => projectFilesOf(documentLibrary, projectNo.value))
const tmfStats = computed(() => {
  const files = projectFiles.value
  const total = files.length
  const archived = files.filter(f => f.archived).length
  return { total, archived, missing: total - archived, rate: total ? Math.round(archived / total * 100) : 0 }
})

/** 试验参与者结题：已进入终态（结束 / 退出）的比例 */
const subjectClosing = computed(() => {
  const list = subjectRows.filter(s => s.projectNo === projectNo.value)
  const ended = list.filter(s => s.status === '结束' || s.status === '退出').length
  return { total: list.length, ended }
})

const drugAssessment = computed(() => assessClosingDrugEvidence(projectNo.value, closingDrugEvidence))

const highRiskIssues = computed(() => issues.value.filter(i => i.level === '高').length)

/* ---------- 结题门槛 ---------- */
/** 已人工确认完成的门槛项（仅本会话内存态） */
const resolved = ref([])
const checklist = computed(() => {
  const t = tmfStats.value
  const s = subjectClosing.value
  const items = [
    { id: 'subject', label: '试验参与者结题', desc: `${s.ended}/${s.total} 例已完成研究结束或退出`, done: s.total > 0 && s.ended === s.total },
    { id: 'drug', label: '药品清点', desc: drugAssessment.value.reason, done: drugAssessment.value.done },
    { id: 'issue', label: '遗留问题', desc: issues.value.length ? `${issues.value.length} 个问题未关闭（高风险 ${highRiskIssues.value}）` : '无未关闭问题', done: issues.value.length === 0 },
    { id: 'report', label: '监查报告', desc: '待核实结题监查报告归档情况', done: false },
    { id: 'finance', label: '经费结算', desc: record.value.finance?.note || '—', done: (record.value.finance?.pending || '¥ 0') === '¥ 0' },
    { id: 'doc', label: '文件完整性', desc: t.total ? `TMF 完整率 ${t.rate}%（缺失 ${t.missing} 份）` : '暂无项目文件', done: t.total > 0 && t.missing === 0 }
  ]
  return items.map(i => ({ ...i, done: i.id === 'drug' ? i.done : i.done || resolved.value.includes(i.id) }))
})
const checklistDone = computed(() => checklist.value.filter(i => i.done).length)
/** 门槛未全绿时不允许提交结题申请（与里程碑门控同一口径） */
const canSubmitClosing = computed(() => checklistDone.value === checklist.value.length)

function resolveCheckItem(item) {
  const context = actionContext.capture()
  const snapshot = JSON.stringify(item)
  if (!actionContext.matches(context) || item.done) return
  if (item.id === 'drug') return ElMessage.warning('药品清点须由全部批次证据核对，不能人工绕过')
  ElMessageBox.confirm(`确认在本会话中将「${item.label}」标记为完成？此操作不会更改相关业务数据。`, '确认检查项', { type: 'info', confirmButtonText: '确认标记', cancelButtonText: '取消', closeOnHashChange: false })
    .then(() => {
      const current = checklist.value.find(entry => entry.id === item.id)
      if (!actionContext.matches(context) || !current || JSON.stringify(current) !== snapshot || current.done) return ElMessage.warning('项目、角色或检查项已变化，请重新检查')
      resolved.value = [...resolved.value, item.id]
      logClosingAudit({
        projectNo: projectNo.value,
        action: '结题检查表提交',
        target: `${props.project?.shortName || projectNo.value} / ${item.label}`,
        detail: `人工确认「${item.label}」完成：${item.desc}`,
        operator: operator.value,
        role: role.value
      })
      ElMessage.success(`「${item.label}」已标记完成`)
    })
    .catch(() => {})
}

/* ---------- 动作 ---------- */
function exportCenterList() {
  downloadCsv(`结题清单_${projectNo.value}_${dayText()}.csv`,
    ['项目编号', '检查项', '当前依据', '状态', '确认方式'],
    checklist.value.map(item => [projectNo.value, item.label, item.desc, item.done ? '已完成' : '待完成', resolved.value.includes(item.id) ? '人工确认（本会话）' : '按当前数据判断']))
  logClosingAudit({
    projectNo: projectNo.value,
    action: '导出结项清单',
    target: `${props.project?.shortName || projectNo.value} / 结题清单`,
    detail: `导出结题清单（试验参与者 ${subjectClosing.value.ended}/${subjectClosing.value.total} 例结题、${issues.value.length} 项遗留问题）`,
    operator: operator.value,
    role: role.value
  })
  ElMessage.success('结题清单已导出')
}

function submitClosingApplication() {
  const context = actionContext.capture()
  if (!actionContext.matches(context)) return
  if (!canSubmitClosing.value) {
    const left = checklist.value.filter(i => !i.done).map(i => i.label)
    return ElMessage.warning(`结题门槛未全部满足，待完成：${left.join('、')}`)
  }
  const snapshot = JSON.stringify(checklist.value)
  ElMessageBox.confirm(
    `确认记录「${props.project?.shortName || '当前项目'}」的模拟结题申请？不会发起审批流程。`,
    '记录模拟结题申请',
    { type: 'warning', confirmButtonText: '确认记录', cancelButtonText: '取消', closeOnHashChange: false }
  ).then(() => {
    if (!actionContext.matches(context) || !canSubmitClosing.value || JSON.stringify(checklist.value) !== snapshot) return ElMessage.warning('项目、角色或结题门槛已变化，请重新检查')
    logClosingAudit({
      projectNo: projectNo.value,
      action: '结题申请提交',
      target: `${props.project?.shortName || projectNo.value}`,
      detail: `模拟结题申请：本会话结题门槛 ${checklistDone.value}/${checklist.value.length} 项已确认，未发起审批流程`,
      operator: operator.value,
      role: role.value
    })
    ElMessage.success('已记录模拟结题申请，尚未发起审批')
  }).catch(() => {})
}
</script>

<template>
  <div class="pc-panel">
    <div class="pc-actions">
      <span class="pc-actions-note">
        结题门槛 <b>{{ checklistDone }}/{{ checklist.length }}</b> 项满足后可记录模拟申请；人工确认仅本会话有效
      </span>
      <el-button size="small" :icon="Download" @click="exportCenterList">导出结题清单</el-button>
      <el-button v-if="editable" size="small" type="primary" :icon="Upload" @click="submitClosingApplication">提交结题申请</el-button>
    </div>

    <!-- 统计 -->
    <div class="pc-stats">
      <div class="pc-stat">
        <div class="pc-stat-icon is-orange"><el-icon><DocumentChecked /></el-icon></div>
        <div class="pc-stat-body">
          <div class="pc-stat-label">试验参与者结题</div>
          <div class="pc-stat-value">{{ subjectClosing.ended }}<span class="pc-stat-sep">/</span>{{ subjectClosing.total }}</div>
          <div class="pc-stat-note">已完成研究结束或退出</div>
        </div>
      </div>
      <div class="pc-stat">
        <div class="pc-stat-icon is-red"><el-icon><Warning /></el-icon></div>
        <div class="pc-stat-body">
          <div class="pc-stat-label">遗留问题</div>
          <div class="pc-stat-value">{{ issues.length }}<span class="pc-stat-tag">高风险 {{ highRiskIssues }}</span></div>
          <div class="pc-stat-note">待处理</div>
        </div>
      </div>
      <div class="pc-stat">
        <div class="pc-stat-icon is-purple"><el-icon><Box /></el-icon></div>
        <div class="pc-stat-body">
          <div class="pc-stat-label">待清点药品</div>
          <div class="pc-stat-value is-text">{{ drugAssessment.done ? '已核对' : '待核对' }}</div>
          <div class="pc-stat-note">独立合成批次 · 按单位核对</div>
        </div>
      </div>
      <div class="pc-stat">
        <div class="pc-stat-icon is-blue"><el-icon><Money /></el-icon></div>
        <div class="pc-stat-body">
          <div class="pc-stat-label">待结算金额</div>
          <div class="pc-stat-value is-text">{{ record.finance?.pending || '¥ 0' }}</div>
          <div class="pc-stat-note">结题尾款</div>
        </div>
      </div>
    </div>

    <section class="pc-evidence"><h3>药品清点证据 · {{ projectNo }}</h3><p>独立合成样例；按项目、批次和单位分别核对，发放、参与者回收、退回/处置、库存及隔离为不同流向。</p><p v-if="!drugAssessment.rows.length">没有可核实批次，待核对。</p><article v-for="row in drugAssessment.rows" :key="`${row.projectNo}:${row.batch}:${row.unit}`"><strong>{{ row.batch }} · {{ row.unit }} · {{ row.result }}</strong><p>接收 {{ row.receipt }}（{{ row.sources?.receipt || '来源缺失' }}） · 发放 {{ row.dispensed }}（{{ row.sources?.dispensed || '来源缺失' }}） · 参与者回收 {{ row.recovered }}（{{ row.sources?.recovered || '来源缺失' }}） · 参与者使用 {{ row.participantUsed }}（{{ row.sources?.participantUsed || '来源缺失' }}）</p><p>退回申办方 {{ row.returned }}（{{ row.sources?.returned || '来源缺失' }}） · 处置 {{ row.disposed }}（{{ row.sources?.disposed || '来源缺失' }}） · 库存 {{ row.stock }}（{{ row.sources?.stock || '来源缺失' }}） · 隔离 {{ row.isolated }}（{{ row.sources?.isolated || '来源缺失' }}）</p><p>清点：{{ row.counted ? '已清点' : '未清点' }}（{{ row.sources?.counted || '凭证缺失' }}） · {{ row.reason }}</p></article></section>
    <!-- 结题门槛 -->
    <div class="pc-block-title">
      <span>结题门槛</span>
      <em>逐项确认后才可提交结题申请</em>
    </div>
    <div class="pc-checklist">
      <div
        v-for="item in checklist"
        :key="item.id"
        class="pc-check"
        :class="{ done: item.done, 'is-readonly': !editable }"
        @click="editable && resolveCheckItem(item)"
      >
        <el-icon class="pc-check-icon"><component :is="item.done ? Check : Warning" /></el-icon>
        <div class="pc-check-body">
          <b>{{ item.label }}</b>
          <span>{{ item.desc }}</span>
          <span v-if="resolved.includes(item.id)">已人工确认（仅本会话）</span>
        </div>
        <el-button v-if="editable && !item.done" link type="primary" size="small" :aria-label="`处理结题检查项 ${item.label}`" @click.stop="resolveCheckItem(item)">处理</el-button>
      </div>
    </div>

  </div>
</template>

<style scoped>
.pc-evidence{padding:14px;border:1px solid var(--ctms-border);border-radius:8px;overflow-wrap:anywhere}.pc-evidence h3{font-size:var(--ctms-fs-section-title);line-height:24px}.pc-evidence p{font-size:13px;color:var(--ctms-text-2);line-height:1.6}.pc-evidence article{border-top:1px solid var(--ctms-border);padding-top:10px}
.pc-panel { display: flex; flex-direction: column; gap: 10px; }
.pc-actions { display: flex; align-items: center; gap: 8px; }
.pc-actions-note { margin-right: auto; font-size: var(--ctms-fs-aux); color: var(--ctms-text-3); }
.pc-actions-note b { color: var(--ctms-text-1); }

.pc-stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
.pc-stat {
  display: flex; align-items: center; gap: 10px;
  padding: 10px 12px; border: 1px solid var(--ctms-border); border-radius: var(--ctms-radius-card);
}
.pc-stat-icon {
  width: 34px; height: 34px; flex: 0 0 34px; border-radius: 8px;
  display: flex; align-items: center; justify-content: center; font-size: 17px;
}
.pc-stat-icon.is-orange { background: #fef0e7; color: #d69e00; }
.pc-stat-icon.is-red { background: #f4e4e8; color: #a01838; }
.pc-stat-icon.is-purple { background: #f4f0ff; color: #8b5cf6; }
.pc-stat-icon.is-blue { background: var(--ctms-primary-light); color: var(--ctms-primary); }
.pc-stat-body { min-width: 0; }
.pc-stat-label { font-size: var(--ctms-fs-aux); color: var(--ctms-text-3); }
.pc-stat-value { font-size: 19px; font-weight: 700; color: var(--ctms-text-1); display: flex; align-items: baseline; gap: 5px; }
.pc-stat-value.is-text { font-size: 16px; }
.pc-stat-sep { font-size: 13px; font-weight: 400; color: var(--ctms-text-3); }
.pc-stat-unit { font-size: var(--ctms-fs-aux); font-weight: 400; color: var(--ctms-text-3); }
.pc-stat-tag { font-size: var(--ctms-fs-aux); line-height:var(--ctms-lh-aux); font-weight: 400; background: #f4e4e8; color: #a01838; border-radius: var(--ctms-radius); padding: 1px 5px; }
.pc-stat-note { font-size: var(--ctms-fs-aux); line-height:var(--ctms-lh-aux); color: var(--ctms-text-3); }

.pc-block-title {
  display: flex; align-items: center; gap: 8px;
  font-size: var(--ctms-fs-body); font-weight: 600; color: var(--ctms-text-1);
  margin-top: 6px; padding-bottom: 7px; border-bottom: 1px solid #f1f1f2;
}
.pc-block-title em { margin-left: auto; font-style: normal; font-size: var(--ctms-fs-aux); line-height:var(--ctms-lh-aux); font-weight: 400; color: var(--ctms-text-3); }

.pc-checklist { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.pc-check {
  display: flex; align-items: center; gap: 8px;
  padding: 9px 11px; border: 1px solid var(--ctms-border); border-radius: var(--ctms-radius-card);
  cursor: pointer; transition: all .15s;
}
.pc-check:not(.is-readonly):hover { border-color: var(--ctms-primary); background: #f5faff; }
.pc-check.is-readonly { cursor: default; }
.pc-check.done { border-color: #cfe4ca; background: #f6fcf2; cursor: default; }
.pc-check-icon { font-size: 16px; color: var(--ctms-warning); flex: 0 0 auto; }
.pc-check.done .pc-check-icon { color: var(--ctms-success); }
.pc-check-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.pc-check-body b { font-size: var(--ctms-fs-aux); color: var(--ctms-text-1); }
.pc-check-body span { font-size: var(--ctms-fs-aux); line-height:var(--ctms-lh-aux); color: var(--ctms-text-3); }
.pc-progress-text { display: block; margin-top: 2px; font-size: var(--ctms-fs-aux); line-height:var(--ctms-lh-aux); color: var(--ctms-text-3); }
.pc-muted { font-size: var(--ctms-fs-aux); line-height:var(--ctms-lh-aux); color: var(--ctms-text-3); }
.pc-dialog-flow { margin-top: 14px; }

@media (max-width: 1280px) { .pc-stats { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 767px) {
  .pc-actions { flex-wrap: wrap; }
  .pc-actions-note { flex: 0 0 100%; }
  .pc-actions :deep(.el-button + .el-button) { margin-left: 0; }
  .pc-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .pc-stat { align-items: flex-start; flex-direction: column; }
  .pc-stat-value { flex-wrap: wrap; }
  .pc-block-title { flex-wrap: wrap; }
  .pc-block-title em { flex-basis: 100%; margin-left: 0; }
  .pc-checklist { grid-template-columns: minmax(0, 1fr); }
}
</style>
