<script setup>
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { computed, reactive, ref, shallowRef, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Document, Plus, Lock, CircleCheck, Refresh, View } from '@element-plus/icons-vue'
import FindingDialog from './FindingDialog.vue'
import SecureReviewDialog from './SecureReviewDialog.vue'
import { checkRemoteVisitAccess, roleProfiles, DEMO_NOW, DEMO_TODAY } from '../../../data/remoteMonitoring.js'

const props = defineProps({
  modelValue: Boolean,
  visit: { type: Object, default: null },
  accessLogs: { type: Array, default: () => [] },
  /** 当前模拟登录角色 —— 透传给安全复核，决定脱敏级别与水印 */
  activeRole: { type: String, default: 'CRA' },
  globalRole: { type: String, default: '' },
  editable: { type: Boolean, default: true },
  applications: { type: Array, default: () => [] }
})
const emit = defineEmits(['close', 'update-visit', 'add-access-log'])
const route = useRoute()
const router = useRouter()

/** 本次访视依据的授权单 —— 访视侧只存 `requestNo`，详情在这里回链 */
const linkedApplication = computed(() => {
  const matches = props.applications.filter(item => item.requestNo && item.requestNo === props.visit?.requestNo)
  return matches.length === 1 ? matches[0] : null
})
const working = ref(null)
const activeTab = ref('scope')
const findingVisible = computed(() => route.query.mode === 'finding-new')
const findingDetailVisible = computed(() => route.query.mode === 'finding-detail')
const findingDetailEl = ref(null)
let findingScrollOwner = null, findingScrollTop = 0
watch(findingDetailVisible, async (open, previous) => {
  await nextTick()
  if (open !== findingDetailVisible.value) return
  if (open && findingDetailEl.value) {
    let parent = findingDetailEl.value.parentElement
    while (parent) {
      const overflow = getComputedStyle(parent).overflowY
      if (/(auto|scroll)/.test(overflow) && (parent.scrollHeight > parent.clientHeight || parent.scrollTop > 0)) break
      parent = parent.parentElement
    }
    findingScrollOwner = parent
    findingScrollTop = parent?.scrollTop || 0
    if (parent) parent.scrollTop = 0
  } else if (!open && previous && findingScrollOwner) {
    findingScrollOwner.scrollTop = findingScrollTop
    findingScrollOwner = null
  }
}, { immediate: true })
const selectedFinding = computed(() => {
  const no = route.query.finding
  if (!findingDetailVisible.value || typeof no !== 'string' || !no) return null
  const matches = (working.value?.findings || []).filter(item => item.no != null && String(item.no) === no)
  return matches.length === 1 ? matches[0] : null
})
function openFindingDetail(row) {
  if (!row?.no || (working.value?.findings || []).filter(item => item.no === row.no).length !== 1) return ElMessage.warning('发现项不存在或编号不唯一')
  router.push({ query: { ...route.query, tab: 'findings', mode: 'finding-detail', finding: row.no } })
}
function closeFindingDetail() { const { mode, finding, ...query } = route.query; router.replace({ query: { ...query, tab: 'findings' } }) }
const findingForm = ref(null)
const secureVisible = computed(() => route.query.mode === 'secure-review')
const currentScope = computed(() => {
  const category = route.query.scope
  if (!category || Array.isArray(category)) return null
  const matches = (working.value?.scopes || []).filter(item => item.category === category)
  return matches.length === 1 ? matches[0] : null
})
function closeSecure() { const { mode, scope, ...query } = route.query; router.replace({ query }) }
const findingScopeCategory = computed(() => typeof route.query.scope === 'string' ? route.query.scope : '')
const findingContext = shallowRef(null)
watch([findingVisible, () => route.query.scope, () => props.editable], ([open]) => {
  if (!open) { findingContext.value = null; return }
  const category = findingScopeCategory.value
  if (findingContext.value?.category === category) return
  const scopes = (props.visit?.scopes || []).filter(item => item.category === category)
  const validScopeQuery = route.query.scope == null || (typeof route.query.scope === 'string' && !!category)
  findingContext.value = props.editable && props.visit && validScopeQuery && (!category || scopes.length === 1)
    ? { role: props.activeRole, globalRole: props.globalRole, snapshot: JSON.stringify(props.visit), category }
    : null
}, { immediate: true, flush: 'sync' })
const findingAllowed = computed(() => props.editable && !!findingContext.value && !!working.value && props.globalRole === findingContext.value.globalRole && props.activeRole === findingContext.value.role && JSON.stringify(props.visit) === findingContext.value.snapshot && findingScopeCategory.value === findingContext.value.category)
function closeFinding() { const { mode, scope, ...query } = route.query; router.replace({ query }) }
const report = reactive({ summary: '', followUp: '', generatedAt: '' })
const reportBaseline = ref('')
const reportDirty = computed(() => report.summary + '\n' + report.followUp !== reportBaseline.value)
const reportOwner = ref(null)
const reportDraftVisible = computed(() => !reportOwner.value || (reportOwner.value.globalRole === props.globalRole && reportOwner.value.activeRole === props.activeRole))
const reportEditable = computed(() => props.editable && reportDraftVisible.value)
let initializingReport = false
watch(() => [report.summary, report.followUp], () => {
  if (initializingReport) return
  if (reportDirty.value && !reportOwner.value) reportOwner.value = { globalRole: props.globalRole, activeRole: props.activeRole }
  else if (!reportDirty.value) reportOwner.value = null
}, { flush: 'sync' })
const clone = value => JSON.parse(JSON.stringify(value))

watch(() => props.visit, value => {
  const keepReport = !!working.value && !!value && working.value.id === value.id && working.value.visitNo === value.visitNo && reportDirty.value
  working.value = value ? clone(value) : null
  activeTab.value = ['scope', 'findings', 'report', 'logs'].includes(String(route.query.tab)) ? String(route.query.tab) : 'scope'
  if (working.value && !keepReport) {
    initializingReport = true
    if (working.value.reportDraft) Object.assign(report, working.value.reportDraft)
    else buildReport(false)
    reportBaseline.value = report.summary + '\n' + report.followUp
    reportOwner.value = null
    initializingReport = false
  }
}, { immediate: true, deep: true })


watch(() => route.query.tab, tab => { if (['scope', 'findings', 'report', 'logs'].includes(String(tab))) activeTab.value = String(tab) })
watch(activeTab, tab => {
  if (route.query.detail === 'remote-visit' && (route.query.tab || 'scope') !== tab) router.replace({ query: { ...route.query, tab } })
})
const removeEditGuard = router.beforeEach(async (to, from) => {
  const leaving = to.path !== from.path || to.query.detail !== from.query.detail || to.query.record !== from.query.record
  if (!leaving || !reportDirty.value) return true
  try {
    await ElMessageBox.confirm('监查记录或报告文字尚未保存，离开后将丢失。', '确认离开', { closeOnHashChange: false, confirmButtonText: '离开', cancelButtonText: '继续编辑', type: 'warning' })
    return true
  } catch { return false }
})
function warnBeforeUnload(event) {
  if (!reportDirty.value) return
  event.preventDefault()
  event.returnValue = ''
}
onMounted(() => window.addEventListener('beforeunload', warnBeforeUnload))
onBeforeUnmount(() => { removeEditGuard(); window.removeEventListener('beforeunload', warnBeforeUnload) })

const visitLogs = computed(() => props.accessLogs.filter(item => item.visitNo === working.value?.visitNo))
const completedScopes = computed(() => working.value?.scopes?.filter(item => item.status === '已完成').length || 0)
const openFindings = computed(() => working.value?.findings?.filter(item => item.status !== '已关闭').length || 0)
const overdueFindings = computed(() => working.value?.findings?.filter(item => item.status !== '已关闭' && item.due < DEMO_TODAY).length || 0)
const progressPercent = computed(() => {
  const total = working.value?.scopes?.length || 0
  return total ? Math.round(completedScopes.value / total * 100) : 0
})
const stepActive = computed(() => {
  const status = working.value?.status
  if (status === '待执行') return 0
  if (status === '执行中') return 1
  if (status === '待跟进') return 2
  if (status === '报告审核') return 3
  if (status === '已完成') return 4
  return 1
})

function statusType(value) {
  if (value === '已完成' || value === '已关闭' || value === '已核实') return 'success'
  if (value === '执行中' || value === '已回复' || value === '审阅中') return 'primary'
  if (value === '待跟进' || value === '待中心回复' || value === '待审阅' || value === '报告审核') return 'warning'
  if (value === 'Open') return 'danger'
  return 'info'
}
function severityType(value) { return value === 'Critical' ? 'danger' : value === 'Major' ? 'warning' : 'info' }

function syncVisit() {
  if (!props.editable || !working.value) return false
  const previous = working.value.lastUpdated
  working.value.lastUpdated = DEMO_NOW
  let saved = false
  emit('update-visit', clone(working.value), result => { saved = result })
  if (!saved) working.value.lastUpdated = previous
  return saved
}

function startVisit() {
  if (!props.editable || !working.value) return
  const before = clone(working.value)
  working.value.status = '执行中'
  working.value.actualDate = working.value.actualDate || DEMO_TODAY
  if (!syncVisit()) { working.value = before; return }
  ElMessage.success('RMV 状态已更新（模拟数据）')
}

function openScope(row) {
  if (!row || !row.category || (working.value?.scopes || []).filter(item => item.category === row.category).length !== 1) return ElMessage.warning('监查范围不存在或不唯一')
  const access = checkRemoteVisitAccess(working.value, row, props.activeRole, linkedApplication.value)
  if (!access.ok) {
    emit('add-access-log', { id: Date.now(), visitNo: working.value?.visitNo, time: `${DEMO_NOW}:18`, user: roleProfiles[props.activeRole]?.user || '未知用户', role: props.activeRole, action: '安全阅览权限校验', target: row?.category || '未指定范围', result: '拒绝', ip: '10.22.16.***' })
    return ElMessage.warning(`无法进入安全阅览：${access.reason}`)
  }
  if (!props.editable) return router.push({ query: { ...route.query, mode: 'secure-review', scope: row.category } })
  const before = clone(working.value)
  if (row.status === '待审阅') row.status = '审阅中'
  if (working.value.status === '待执行') working.value.status = '执行中'
  if (syncVisit()) router.push({ query: { ...route.query, mode: 'secure-review', scope: row.category } })
  else working.value = before
}

function finishScope(done) {
  if (!props.editable || !currentScope.value || !checkRemoteVisitAccess(working.value, currentScope.value, props.activeRole, linkedApplication.value).ok) return done?.(false)
  const before = { status: currentScope.value.status, result: currentScope.value.result }
  currentScope.value.status = '已完成'
  if (!currentScope.value.result) currentScope.value.result = '已完成远程审阅，未新增 Finding'
  const saved = syncVisit()
  if (!saved) Object.assign(currentScope.value, before)
  done?.(saved)
}

function openFinding(scope) {
  if (!props.editable) return ElMessage.warning('当前角色没有编辑权限')
  if (scope && (!scope.category || (working.value?.scopes || []).filter(item => item.category === scope.category).length !== 1)) return ElMessage.warning('监查范围不存在或不唯一')
  const { scope: oldScope, ...query } = route.query
  router.push({ query: { ...query, mode: 'finding-new', ...(scope?.category ? { scope: scope.category } : {}) } })
}

function addFinding(payload) {
  if (!findingAllowed.value || !['知情同意','入排标准','AE/SAE','方案偏离','试验用药','研究者文件','其他'].includes(payload.category) || !['Critical', 'Major', 'Minor'].includes(payload.severity) || !String(payload.description || '').trim() || !String(payload.action || '').trim()) return ElMessage.warning('访视、角色或 Finding 内容已变化，请重新检查')
  const before = clone(working.value)
  const list = working.value.findings || (working.value.findings = [])
  let index = 1
  while (list.some(item => item.no === `F-${String(index).padStart(3, '0')}`)) index++
  const nextNo = `F-${String(index).padStart(3, '0')}`
  let id = Date.now()
  while (list.some(item => item.id === id)) id++
  list.push({ id, no: nextNo, ...payload, status: 'Open' })
  const scope = working.value.scopes.find(item => item.category === payload.category)
  if (scope) scope.findingCount = (scope.findingCount || 0) + 1
  working.value.status = '待跟进'
  if (!syncVisit()) { working.value = before; return ElMessage.warning('访视未保存，请重试') }
  addOperationLog('创建发现项', nextNo)
  findingForm.value?.markBaseline()
  closeFinding()
  ElMessage.success(`${nextNo} 已创建并纳入 Follow-up`)
}

function advanceFinding(row) {
  if (!props.editable || !working.value?.findings?.includes(row) || !row?.no || working.value.findings.filter(item => item.no === row.no).length !== 1) return ElMessage.warning('当前角色无权操作或发现项不唯一')
  const before = clone(working.value)
  const previousStatus = row.status
  const map = { Open: '待中心回复', '待中心回复': '已回复', '已回复': '已核实', '已核实': '已关闭', '已关闭': 'Open' }
  const next = map[row.status]
  if (!next) row.status = 'Open'
  else row.status = next
  if (working.value.findings.every(item => item.status === '已关闭') && completedScopes.value === working.value.scopes.length) working.value.status = '待跟进'
  if (!syncVisit()) { working.value = before; return }
  addOperationLog('推进发现项', `${row.no}：${previousStatus} → ${row.status}`)
  ElMessage.success(`${row.no} 状态更新为 ${row.status}`)
}

function buildReport(showMessage = true) {
  if (!working.value || (showMessage && !reportEditable.value)) return false
  const before = showMessage ? clone(working.value) : null
  const reportBefore = showMessage ? { ...report } : null
  const ownerBefore = reportOwner.value
  const scopes = working.value.scopes || []
  const findings = working.value.findings || []
  const completed = scopes.filter(item => item.status === '已完成').length
  const criticalMajor = findings.filter(item => ['Critical','Major'].includes(item.severity)).length
  report.summary = `本次 ${working.value.mode} 对 ${working.value.siteNo} ${working.value.siteName} 开展监查。计划范围 ${scopes.length} 项，已完成 ${completed} 项。共记录 Finding ${findings.length} 项，其中 Critical/Major ${criticalMajor} 项，当前未关闭 ${findings.filter(item => item.status !== '已关闭').length} 项。\n\n主要结论：\n${scopes.map(item => `- ${item.category}：${item.result || item.status}`).join('\n')}\n\n建议：中心按 Finding 要求完成整改并提交证据，CRA 核实后关闭。`
  report.followUp = `主题：${working.value.visitNo} 远程监查 Follow-up\n\n尊敬的研究中心团队：\n本次远程监查已完成阶段性审阅。当前共有 ${findings.filter(item => item.status !== '已关闭').length} 项待跟进事项，请按各 Finding 的责任人和 Due Date 完成整改并提交证据。\n\n请注意：源文件仅通过授权的只读安全通道进行远程阅览，CTMS 不保存患者源文件副本。`
  report.generatedAt = working.value.reportStatus === '未生成' ? '' : DEMO_NOW
  if (showMessage) {
    working.value.reportStatus = '草稿'
    report.generatedAt = DEMO_NOW
    if (!syncVisit()) { working.value = before; Object.assign(report, reportBefore); reportOwner.value = ownerBefore; return false }
    ElMessage.success('已根据当前 Scope 与 Finding 自动生成监查报告草稿')
  }
  return true
}

async function regenerateReport() {
  if (!reportEditable.value) return ElMessage.warning('当前角色无法编辑此报告草稿')
  const context = JSON.stringify([props.globalRole, props.activeRole, props.visit])
  if (reportDirty.value) {
    try { await ElMessageBox.confirm('重新生成将覆盖已编辑的报告文字。', '确认重新生成', { confirmButtonText: '重新生成', cancelButtonText: '取消', type: 'warning' }) }
    catch { return }
  }
  if (!reportEditable.value || context !== JSON.stringify([props.globalRole, props.activeRole, props.visit])) return ElMessage.warning('访视或角色已变化，请重新检查')
  buildReport(true)
}

function saveReport(recordLog = true) {
  if (!reportEditable.value || !working.value) return false
  const before = clone(working.value)
  working.value.reportDraft = { summary: report.summary, followUp: report.followUp, generatedAt: report.generatedAt }
  if (working.value.reportStatus === '未生成') working.value.reportStatus = '草稿'
  if (!syncVisit()) { working.value = before; return false }
  reportBaseline.value = report.summary + '\n' + report.followUp
  reportOwner.value = null
  if (recordLog) addOperationLog('保存报告草稿', working.value.visitNo)
  return true
}
async function submitReport() {
  if (!saveReport(false)) return
  const before = clone(working.value)
  working.value.reportStatus = '审核中'
  working.value.status = '报告审核'
  if (!syncVisit()) { working.value = before; return }
  addOperationLog('提交报告审核', working.value.visitNo)
  ElMessage.success('监查报告已提交审核')
}

function approveAndClose() {
  if (!saveReport(false)) return
  const before = clone(working.value)
  working.value.reportStatus = '已批准'
  working.value.status = '已完成'
  if (!syncVisit()) { working.value = before; return }
  addOperationLog('批准并关闭访视', working.value.visitNo)
  ElMessage.success('RMV 已完成并关闭')
}

function addOperationLog(action, target) {
  emit('add-access-log', {
    id: Date.now(), visitNo: working.value.visitNo, time: `${DEMO_NOW}:18`,
    user: roleProfiles[props.activeRole]?.user || '未知用户', role: props.activeRole,
    action, target, result: '成功', ip: '演示数据'
  })
}

function addAccessLog(doc) {
  emit('add-access-log', {
    id: Date.now(),
    visitNo: working.value.visitNo,
    time: `${DEMO_NOW}:18`,
    user: roleProfiles[props.activeRole]?.user || '未知用户',
    role: props.activeRole,
    action: doc.folder === '研究者文件' ? '查看研究者文件' : '查看脱敏源文件',
    target: `${doc.subject !== '-' ? `${doc.subject} / ` : ''}${doc.document}`,
    result: '成功',
    ip: '10.22.16.***'
  })
}
</script>

<template>
  <section class="remote-detail-page">
    <template v-if="working">
      <div v-show="!secureVisible && !findingVisible && !findingDetailVisible">
      <div class="remote-detail-header">
        <div>
          <div class="remote-detail-kicker">REMOTE MONITORING VISIT · 演示数据仅在当前会话保留</div>
          <div class="remote-detail-title"><b>{{ working.visitNo }}</b><el-tag :type="statusType(working.status)" effect="plain">{{ working.status }}</el-tag><el-tag :type="working.riskLevel === '高' ? 'danger' : working.riskLevel === '中' ? 'warning' : 'success'" effect="plain">{{ working.riskLevel }}风险</el-tag></div>
          <div class="remote-detail-sub">{{ working.siteNo }} {{ working.siteName }}</div>
        </div>
        <div class="remote-detail-actions">
          <el-button v-if="editable" :icon="Refresh" @click="syncVisit">保存访视状态</el-button>
          <el-button v-if="editable && working.status === '待执行'" type="primary" :icon="View" @click="startVisit">开始远程监查</el-button>
          <el-button v-else type="primary" :icon="Lock" @click="openScope(working.scopes.find(item => item.status !== '已完成') || working.scopes[0])">进入安全阅览</el-button>
          <el-button @click="emit('close')">返回</el-button>
        </div>
      </div>

      <div class="remote-detail-summary">
        <div>
          <span>监查申请</span>
          <b v-if="linkedApplication">{{ working.requestNo }}（{{ linkedApplication.type }} · {{ linkedApplication.status }}）</b>
          <b v-else class="text-danger">未关联授权单</b>
        </div>
        <div><span>负责 CRA</span><b>{{ working.cra }}</b></div>
        <div><span>计划 / 实际</span><b>{{ working.plannedDate }} / {{ working.actualDate || '-' }}</b></div>
        <div><span>访问时间窗</span><b>{{ working.accessStart }} ~ {{ working.accessEnd }}</b></div>
        <div><span>触发原因</span><b>{{ working.trigger }}</b></div>
        <div><span>Scope 进度</span><b>{{ completedScopes }}/{{ working.scopes.length }}（{{ progressPercent }}%）</b></div>
        <div><span>开放 Finding</span><b :class="{ 'text-danger': openFindings }">{{ openFindings }} <small v-if="overdueFindings">/ 逾期 {{ overdueFindings }}</small></b></div>
      </div>

      <div class="remote-process-strip">
        <el-steps :active="stepActive" finish-status="success" align-center>
          <el-step title="访视准备" description="范围与授权" />
          <el-step title="资料审阅" description="Remote SDR/SDV" />
          <el-step title="Finding 跟踪" description="Action / Evidence" />
          <el-step title="报告审核" description="MVR Review" />
          <el-step title="关闭" description="Audit Ready" />
        </el-steps>
      </div>

      <el-tabs v-model="activeTab" class="remote-detail-tabs">
        <el-tab-pane label="监查范围" name="scope">
          <div class="remote-tab-toolbar"><div><b>Monitoring Scope</b><span>按风险和 Monitoring Plan 配置，本页只记录审阅结果，不保存患者源文件副本。</span></div><el-button type="primary" :icon="Lock" @click="openScope(working.scopes.find(item => item.status !== '已完成') || working.scopes[0])">安全阅览</el-button></div>
          <TableScrollRegion label="监查范围">
          <el-table data-ctms-table-id="a8740718-1" :data="working.scopes" border size="small" class="project-display-table remote-scope-table">
            <el-table-column type="index" label="#" width="50" align="center" />
            <el-table-column prop="category" label="监察内容" width="128" fixed="left" />
            <el-table-column prop="reviewRange" label="审阅范围" min-width="220" show-overflow-tooltip />
            <el-table-column prop="source" label="数据/文件来源" width="155" />
            <el-table-column prop="result" label="结果" min-width="230" show-overflow-tooltip><template #default="scope"><span :class="{ muted: !scope.row.result }">{{ scope.row.result || '尚未记录' }}</span></template></el-table-column>
            <el-table-column prop="status" label="状态" width="92" fixed="right"><template #default="scope"><el-tag :type="statusType(scope.row.status)" effect="plain" size="small">{{ scope.row.status }}</el-tag></template></el-table-column>
            <el-table-column prop="findingCount" label="Finding" width="82" align="center" fixed="right"><template #default="scope"><el-tag v-if="scope.row.findingCount" type="danger" effect="plain" size="small">{{ scope.row.findingCount }}</el-tag><span v-else>0</span></template></el-table-column>
            <el-table-column label="操作" width="190" fixed="right"><template #default="scope"><el-button type="primary" text   @click="openScope(scope.row)">{{ scope.row.status === '已完成' ? '复核' : '审阅' }}</el-button><el-button type="primary" text v-if="editable"   @click="openFinding(scope.row)">新增 Finding</el-button></template></el-table-column>
          </el-table>
          </TableScrollRegion>
        </el-tab-pane>

        <el-tab-pane :label="`Finding / Action (${working.findings.length})`" name="findings">
          <div class="remote-tab-toolbar"><div><b>Finding & Action Item</b><span>Open → 待中心回复 → 已回复 → 已核实 → 已关闭</span></div><el-button v-if="editable" type="primary" :icon="Plus" @click="openFinding(null)">新增 Finding</el-button></div>
          <TableScrollRegion label="监查发现项">
          <el-table data-ctms-table-id="a8740718-2" :data="working.findings" border size="small" class="project-display-table">
            <el-table-column prop="no" label="编号" width="80" fixed="left" />
            <el-table-column prop="category" label="分类" width="105" />
            <el-table-column prop="severity" label="等级" width="86"><template #default="scope"><el-tag :type="severityType(scope.row.severity)" effect="plain" size="small">{{ scope.row.severity }}</el-tag></template></el-table-column>
            <el-table-column prop="subject" label="试验参与者" width="92" />
            <el-table-column prop="description" label="Finding" min-width="245" show-overflow-tooltip />
            <el-table-column prop="action" label="Action" min-width="230" show-overflow-tooltip />
            <el-table-column prop="owner" label="责任人" width="88" />
            <el-table-column prop="due" label="Due Date" width="105" fixed="right"><template #default="scope"><span :class="{ 'text-danger': scope.row.status !== '已关闭' && scope.row.due < DEMO_TODAY }">{{ scope.row.due }}</span></template></el-table-column>
            <el-table-column prop="status" label="状态" width="108" fixed="right"><template #default="scope"><el-tag :type="statusType(scope.row.status)" effect="plain" size="small">{{ scope.row.status }}</el-tag></template></el-table-column>
            <el-table-column label="操作" width="152" fixed="right"><template #default="scope"><el-button type="primary" text   @click="openFindingDetail(scope.row)">查看</el-button><el-button type="primary" text v-if="editable"   @click="advanceFinding(scope.row)">推进状态</el-button></template></el-table-column>
          </el-table>
          </TableScrollRegion>
        </el-tab-pane>

        <el-tab-pane label="监查报告" name="report">
          <div class="remote-tab-toolbar"><div><b>Monitoring Visit Report</b><span>保存后返回列表仍可查看；离开工作台或刷新后恢复初始数据。</span></div><div v-if="reportEditable"><el-button :icon="Document" @click="regenerateReport">重新生成</el-button><el-button @click="saveReport">保存草稿</el-button><el-button type="primary" @click="submitReport">提交审核</el-button><el-button type="success" :icon="CircleCheck" @click="approveAndClose">批准并关闭</el-button></div></div>
          <el-alert v-if="!reportEditable" :title="reportOwner ? '报告草稿已保留，请恢复原角色后继续编辑。' : '当前角色只能查看报告。'" type="info" :closable="false" show-icon />
          <div v-if="reportDraftVisible" class="report-editor-grid">
            <div class="report-card"><div class="report-card-head"><b>监查报告草稿</b><span>{{ working.reportStatus }} · {{ report.generatedAt || '未生成' }}</span></div><el-input v-model="report.summary" :readonly="!reportEditable" type="textarea" :rows="18" /></div>
            <div class="report-card"><div class="report-card-head"><b>Follow-up Letter</b><span>中心整改沟通模板</span></div><el-input v-model="report.followUp" :readonly="!reportEditable" type="textarea" :rows="18" /></div>
          </div>
        </el-tab-pane>

        <el-tab-pane :label="`操作留痕 (${visitLogs.length})`" name="logs">
          <div class="remote-tab-toolbar"><div><b>操作留痕 · 演示</b><span>展示模拟角色的阅览、发现项及报告操作；仅在当前工作台会话保留，时间为演示时间。</span></div><el-tag type="info" effect="plain">模拟记录</el-tag></div>
          <TableScrollRegion label="访视操作留痕">
          <el-table data-ctms-table-id="a8740718-3" :data="visitLogs" border size="small" class="project-display-table">
            <el-table-column prop="time" label="时间" width="160" />
            <el-table-column prop="user" label="用户" width="95" />
            <el-table-column prop="role" label="角色" width="75" />
            <el-table-column prop="action" label="动作" width="150" />
            <el-table-column prop="target" label="操作对象" min-width="260" show-overflow-tooltip />
            <el-table-column prop="ip" label="来源 IP" width="125" />
            <el-table-column prop="result" label="结果" width="88"><template #default="scope"><el-tag :type="scope.row.result === '成功' ? 'success' : 'danger'" effect="plain" size="small">{{ scope.row.result }}</el-tag></template></el-table-column>
          </el-table>
          </TableScrollRegion>
        </el-tab-pane>
      </el-tabs>

      </div>
      <section v-if="findingDetailVisible" ref="findingDetailEl" class="remote-finding-detail">
        <el-button link type="primary" @click="closeFindingDetail">← 返回发现项列表</el-button>
        <template v-if="selectedFinding">
          <header class="finding-detail-head">
            <div><h1>发现项 {{ selectedFinding.no }}</h1><p>{{ working.visitNo }} · {{ working.siteName }}</p></div>
            <el-tag :type="statusType(selectedFinding.status)" effect="plain">{{ selectedFinding.status }}</el-tag>
          </header>
          <section class="finding-detail-section">
            <h2>发现项信息</h2>
            <dl class="finding-detail-grid">
              <div><dt>分类</dt><dd>{{ selectedFinding.category || '—' }}</dd></div>
              <div><dt>等级</dt><dd>{{ selectedFinding.severity || '—' }}</dd></div>
              <div><dt>试验参与者</dt><dd>{{ selectedFinding.subject || '—' }}</dd></div>
              <div><dt>责任人</dt><dd>{{ selectedFinding.owner || '—' }}</dd></div>
              <div><dt>完成期限</dt><dd>{{ selectedFinding.due || '—' }}</dd></div>
            </dl>
            <h3>发现项描述</h3><p class="finding-detail-text">{{ selectedFinding.description || '暂无描述' }}</p>
            <h3>行动项</h3><p class="finding-detail-text">{{ selectedFinding.action || '暂无行动项' }}</p>
          </section>
        </template>
        <el-empty v-else description="发现项不存在、编号不唯一或所属访视已变化" />
      </section>
      <FindingDialog v-if="findingVisible" :key="findingScopeCategory" ref="findingForm" :model-value="true" :available="findingAllowed" :scope-category="findingScopeCategory" @update:model-value="closeFinding" @save="addFinding" />
      <SecureReviewDialog v-if="secureVisible && currentScope" :model-value="true" :visit="working" :scope="currentScope" :active-role="activeRole" :authorization="linkedApplication" :can-complete="editable" @update:model-value="closeSecure" @accessed="addAccessLog" @scope-reviewed="finishScope" />
      <section v-else-if="secureVisible" class="secure-review-page"><el-button link type="primary" @click="closeSecure">← 返回监查工作台</el-button><el-empty description="监查范围不存在或不唯一" /></section>
    </template>
  </section>
</template>

<style scoped>
.remote-finding-detail { max-width: 1440px; margin: 0 auto; }
.finding-detail-head { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px; margin: 16px 0 20px; }
.finding-detail-head h1 { margin: 0 0 6px; font-size: 24px; }
.finding-detail-head p { margin: 0; color: var(--ctms-text-2, #64748b); }
.finding-detail-section { padding: 20px 24px; background: #fff; border: 1px solid var(--ctms-border, #e6edf5); border-radius: 12px; }
.finding-detail-section h2 { margin: 0 0 16px; font-size: 16px; }
.finding-detail-section h3 { margin: 20px 0 6px; font-size: 14px; }
.finding-detail-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 16px; margin: 0; }
.finding-detail-grid dt { color: var(--ctms-text-2, #64748b); font-size: 12px; }
.finding-detail-grid dd { margin: 5px 0 0; overflow-wrap: anywhere; }
.finding-detail-text { margin: 0; line-height: 1.6; white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
