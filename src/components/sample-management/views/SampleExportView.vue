<script setup>
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { computed, ref, toRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import CreateRecordPage from '../../common/CreateRecordPage.vue'
import { sampleProjectData } from '../../../data/sampleProjectStore.js'
import { useSampleWorkspace } from '../../../composables/useSampleWorkspace.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { currentAccount, defaultRolePermissionKeys } from '../../../data/platformManagement.js'
import { logAudit } from '../../../data/recruitmentAudit.js'
import { nowText } from '../../../utils/datetime.js'
import { nextSampleExportPageContext, sampleExportPageContextValid } from '../../../utils/sampleExportPageContext.js'

const props = defineProps({ allowed: { type: Boolean, default: true } })
const { validScope, projectNo } = useSampleWorkspace(toRef(props, 'allowed'))
const { role } = useRoleManagement()
const canEditExport = computed(() => validScope.value && (defaultRolePermissionKeys[role.value] || []).includes('sample.export.edit'))
const data = computed(() => validScope.value ? sampleProjectData(projectNo.value) : null)
const requests = computed(() => data.value?.requests || [])
const backups = computed(() => data.value?.backups || [])
const route = useRoute(), router = useRouter()
const pageTypes = { 'sample-export-create': 'request', 'sample-export-review': 'review', 'sample-backup-create': 'backup' }
const pageMode = computed(() => pageTypes[String(route.query.detail || '')] || '')
const recordKey = computed(() => String(route.query.record || ''))
const reviewTarget = computed(() => {
  const matches = pageMode.value === 'review' && recordKey.value ? requests.value.filter(row => String(row.id) === recordKey.value) : []
  return matches.length === 1 ? matches[0] : null
})
const pageAvailable = computed(() => canEditExport.value && !!pageMode.value && (pageMode.value !== 'review' || (!!reviewTarget.value && reviewTarget.value.prereport === '未提交')))
const pageForm = ref(null)
const pageContext = ref(null)
let pageState = { identity: '', context: null }
watch([pageMode, recordKey, pageAvailable], ([mode, record, available]) => {
  pageState = nextSampleExportPageContext(pageState, { mode, record, available, projectNo: projectNo.value, role: role.value, reviewTarget: reviewTarget.value })
  pageContext.value = pageState.context
}, { immediate: true, flush: 'sync' })
const pageCurrent = computed(() => sampleExportPageContextValid({ available: pageAvailable.value, mode: pageMode.value, projectNo: projectNo.value, role: role.value, context: pageContext.value, reviewTarget: reviewTarget.value }))
function openPage(mode, row = null) {
  if (!canEditExport.value) return
  const detail = Object.keys(pageTypes).find(key => pageTypes[key] === mode)
  if (!detail) return
  const { record, tab, mode: previousMode, ...query } = route.query
  router.push({ query: { ...query, detail, ...(row ? { record: String(row.id) } : {}) } })
}
function closePage() { const { detail, record, tab, mode, ...query } = route.query; router.replace({ query }) }
function validPage(mode) {
  return pageCurrent.value && pageMode.value === mode
}
function finishPage() { pageForm.value?.markBaseline(); closePage() }
const reviewDefaults = computed(() => ({ outbound: reviewTarget.value?.outbound || '待核实', review: reviewTarget.value?.needReview == null ? '待核实' : reviewTarget.value.needReview ? '需要' : '不需要', reviewBasis: reviewTarget.value?.reviewBasis || '' }))
const reviewFields = [
  { key: 'outbound', label: '提供范围', type: 'select', required: true, options: ['待核实', '境内流转', '向境外提供'] },
  { key: 'review', label: '安全审查人工评估', type: 'select', required: true, options: ['待核实', '需要', '不需要'] },
  { key: 'reviewBasis', label: '评估依据 / 备注', type: 'textarea', span: 24 }
]
const requestFields = [
  { key: 'purpose', label: '目的 / 用途', type: 'text', required: true, span: 24 },
  { key: 'receiver', label: '接收方', type: 'text', required: true },
  { key: 'infoType', label: '信息类型', type: 'text', required: true },
  { key: 'count', label: '数量（例）', type: 'number', required: true, min: 0 },
  { key: 'outbound', label: '提供范围', type: 'select', required: true, options: ['待核实', '境内流转', '向境外提供'] },
  { key: 'review', label: '安全审查人工评估', type: 'select', required: true, options: ['待核实', '需要', '不需要'] },
  { key: 'reviewBasis', label: '评估依据 / 备注', type: 'textarea', span: 24 }
]
const backupFields = [
  { key: 'name', label: '备份内容', type: 'text', required: true, span: 24 },
  { key: 'scope', label: '范围', type: 'text', required: true },
  { key: 'format', label: '格式 / 加密', type: 'text' },
  { key: 'location', label: '存放位置', type: 'text', required: true, span: 24 }
]
function nextId(prefix, rows) {
  let id = `${prefix}-${Date.now()}`
  let n = 1
  while (rows.some(row => row.id === id)) id = `${prefix}-${Date.now()}-${n++}`
  return id
}
function addRequest(form) {
  if (!validPage('request') || !data.value) return ElMessage.warning('项目或权限已变化，请重新打开')
  if (![form.purpose, form.receiver, form.infoType].every(value => String(value || '').trim())) return ElMessage.warning('请填写用途、接收方和信息类型')
  if (!Number.isInteger(Number(form.count)) || Number(form.count) < 0) return ElMessage.warning('数量须为非负整数')
  if (!['待核实', '需要', '不需要'].includes(form.review) || !['待核实', '境内流转', '向境外提供'].includes(form.outbound)) return ElMessage.warning('请选择有效的提供范围与评估状态')
  if (form.review !== '待核实' && !String(form.reviewBasis || '').trim()) return ElMessage.warning('记录人工评估结论时请填写依据')
  requests.value.unshift({
    id: nextId('EXP', requests.value), purpose: form.purpose, receiver: form.receiver, infoType: form.infoType,
    count: Number(form.count), outbound: form.outbound, needReview: form.review === '待核实' ? null : form.review === '需要',
    reviewBasis: form.reviewBasis || '', prereport: '未提交', backup: '待核实', status: '待确认', owner: '', due: ''
  })
  logAudit({ operator: currentAccount || '未知账号', role: role.value || '当前角色', action: '样本对外提供记录', target: requests.value[0].id, detail: '新增模拟申请' }, projectNo.value)
  finishPage()
  ElMessage.success('已添加当前项目的模拟申请')
}
function addBackup(form) {
  if (!validPage('backup') || !data.value) return ElMessage.warning('项目或权限已变化，请重新打开')
  if (![form.name, form.scope, form.location].every(value => String(value || '').trim())) return ElMessage.warning('请填写备份内容、范围和位置')
  backups.value.unshift({ id: nextId('BAK', backups.value), name: form.name, scope: form.scope, format: form.format || '', location: form.location, updatedAt: nowText(), status: '待准备' })
  logAudit({ operator: currentAccount || '未知账号', role: role.value || '当前角色', action: '样本备份记录', target: backups.value[0].id, detail: '新增模拟备份记录' }, projectNo.value)
  finishPage()
  ElMessage.success('已添加当前项目的模拟备份记录')
}
function openReview(row) {
  if (!canEditExport.value || !requests.value.includes(row) || row.prereport !== '未提交') return
  if (requests.value.filter(item => String(item.id) === String(row.id)).length !== 1) return ElMessage.warning('申请编号不唯一')
  openPage('review', row)
}
function saveReview(form) {
  const row = reviewTarget.value
  if (!validPage('review') || !row || !requests.value.includes(row) || row.prereport !== '未提交') return ElMessage.warning('项目、权限或申请已变化，请重新打开')
  if (!['待核实', '需要', '不需要'].includes(form.review) || !['待核实', '境内流转', '向境外提供'].includes(form.outbound)) return ElMessage.warning('请选择有效的提供范围与评估状态')
  if (form.review !== '待核实' && !String(form.reviewBasis || '').trim()) return ElMessage.warning('记录人工评估结论时请填写依据')
  row.outbound = form.outbound
  row.needReview = form.review === '待核实' ? null : form.review === '需要'
  row.reviewBasis = String(form.reviewBasis || '').trim()
  logAudit({ operator: currentAccount || '未知账号', role: role.value || '当前角色', action: '样本对外提供记录', target: row.id, detail: '更新人工评估记录' }, projectNo.value)
  finishPage()
  ElMessage.success('人工评估记录已更新（模拟）')
}
function submitReport(row) {
  if (!canEditExport.value || !requests.value.includes(row) || row.prereport !== '未提交') return
  if (row.needReview == null || row.outbound === '待核实') return ElMessage.warning('请先核实提供范围并记录人工评估')
  row.prereport = '已记录（模拟）'
  row.status = row.needReview ? '已记录 · 待安全审查' : '已记录'
  logAudit({ operator: currentAccount || '未知账号', role: role.value || '当前角色', action: '样本对外提供记录', target: row.id, detail: '模拟标记事先报告' }, projectNo.value)
  ElMessage.success('已在本次会话中模拟记录，未向外部系统提交')
}
function markBackupReady(row) {
  if (!canEditExport.value || !backups.value.includes(row) || row.status !== '待准备') return
  row.status = '已就绪'; row.updatedAt = nowText()
  logAudit({ operator: currentAccount || '未知账号', role: role.value || '当前角色', action: '样本备份记录', target: row.id, detail: '标记模拟备份就绪' }, projectNo.value)
  ElMessage.success('模拟备份记录已标记就绪')
}
function submitBackup(row) {
  if (!canEditExport.value || !backups.value.includes(row) || row.status !== '已就绪') return
  row.status = '已记录（模拟）'; row.updatedAt = nowText()
  logAudit({ operator: currentAccount || '未知账号', role: role.value || '当前角色', action: '样本备份记录', target: row.id, detail: '模拟标记备份提交' }, projectNo.value)
  ElMessage.success('已在本次会话中模拟记录，未向外部系统提交')
}
</script>

<template>
  <div class="sx-view">
    <PageFrame v-show="!pageMode" class="sx-list">
    <PageHeader title="样本导出" />
    <el-alert v-if="!validScope" title="当前项目不存在、编号不唯一或无权查看对外提供记录。" type="warning" :closable="false" show-icon />
    <template v-else>
      <el-alert v-if="!canEditExport" title="当前角色仅可查看记录，不能修改。" type="info" :closable="false" show-icon />
      <el-alert title="当前为项目内会话模拟记录，不会向外部系统提交；安全审查结论须人工核实，刷新后记录重置。" type="info" :closable="false" show-icon />
      <div class="sx-card">
        <div class="sx-card-head"><strong>信息对外提供申请</strong><span>共 {{ requests.length }} 项</span><el-button v-if="canEditExport" type="primary" size="small" :icon="Plus" @click="openPage('request')">新增记录</el-button></div>
        <TableScrollRegion label="信息对外提供申请表">
        <el-table data-ctms-table-id="07f45583-1" :data="requests" border stripe size="small" class="project-display-table" empty-text="当前项目暂无记录">
          <el-table-column prop="id" label="申请编号" width="170" fixed="left" />
          <el-table-column prop="purpose" label="目的 / 用途" min-width="200" show-overflow-tooltip />
          <el-table-column prop="receiver" label="接收方" min-width="160" show-overflow-tooltip />
          <el-table-column prop="infoType" label="信息类型" min-width="140" />
          <el-table-column prop="count" label="数量（例）" width="100" />
          <el-table-column prop="outbound" label="提供范围" width="130" />
          <el-table-column label="人工评估" width="110"><template #default="scope">{{ scope.row.needReview === null ? '待核实' : scope.row.needReview ? '需要审查' : '不需要审查' }}</template></el-table-column>
          <el-table-column prop="reviewBasis" label="评估依据" min-width="180" show-overflow-tooltip />
          <el-table-column prop="prereport" label="事先报告" width="140" fixed="right" />
          <el-table-column label="操作" width="190" fixed="right"><template #default="scope"><span class="sx-action-object">{{ scope.row.id }}</span><el-button type="primary" text v-if="canEditExport"   :aria-label="`更新评估：${scope.row.id}`" :disabled="scope.row.prereport !== '未提交'" @click="openReview(scope.row)">更新评估</el-button><el-button type="primary" text v-if="canEditExport"   :aria-label="`模拟记录报告：${scope.row.id}`" :disabled="scope.row.needReview == null || scope.row.outbound === '待核实' || scope.row.prereport !== '未提交'" @click="submitReport(scope.row)">模拟记录报告</el-button></template></el-table-column>
        </el-table>
      </TableScrollRegion>
      </div>
      <div class="sx-card">
        <div class="sx-card-head"><strong>信息备份记录</strong><span>共 {{ backups.length }} 项</span><el-button v-if="canEditExport" size="small" :icon="Plus" @click="openPage('backup')">新增记录</el-button></div>
        <TableScrollRegion label="信息备份记录表">
        <el-table data-ctms-table-id="07f45583-2" :data="backups" border stripe size="small" class="project-display-table" empty-text="当前项目暂无记录">
          <el-table-column prop="id" label="编号" width="170" fixed="left" />
          <el-table-column prop="name" label="备份内容" min-width="180" />
          <el-table-column prop="scope" label="范围" min-width="120" />
          <el-table-column prop="format" label="格式 / 加密" min-width="130" />
          <el-table-column prop="location" label="存放位置" min-width="150" />
          <el-table-column prop="updatedAt" label="最近更新" width="160" />
          <el-table-column prop="status" label="状态" width="130" fixed="right" />
          <el-table-column label="操作" width="150" fixed="right"><template #default="scope"><span class="sx-action-object">{{ scope.row.id }}</span><el-button type="primary" text v-if="canEditExport && scope.row.status === '待准备'"   :aria-label="`标记就绪：${scope.row.id}`" @click="markBackupReady(scope.row)">标记就绪</el-button><el-button type="primary" text v-else-if="canEditExport && scope.row.status === '已就绪'"   :aria-label="`模拟记录提交：${scope.row.id}`" @click="submitBackup(scope.row)">模拟记录提交</el-button></template></el-table-column>
        </el-table>
      </TableScrollRegion>
      </div>
    </template>
    </PageFrame>
    <CreateRecordPage v-if="pageMode && pageContext" :key="`${pageMode}:${recordKey}`" ref="pageForm" :model-value="true" :available="pageCurrent" unavailable-text="项目、角色或记录已变化，草稿已保留；恢复原上下文后可继续，或返回并重新打开。" :title="pageMode === 'request' ? '新增对外提供记录' : pageMode === 'review' ? '更新人工评估' : '新增备份记录'" :fields="pageMode === 'request' ? requestFields : pageMode === 'review' ? reviewFields : backupFields" :defaults="pageMode === 'request' ? { outbound: '待核实', review: '待核实', count: 0 } : pageMode === 'review' ? reviewDefaults : {}" @update:model-value="closePage" @save="pageMode === 'request' ? addRequest($event) : pageMode === 'review' ? saveReview($event) : addBackup($event)" />
    <section v-else-if="pageMode" class="create-record-page"><el-button link type="primary" @click="closePage">← 返回列表</el-button><el-empty description="当前项目或记录不存在，或无权操作" /></section>
  </div>
</template>

<style scoped>
.sx-list { display: flex; flex-direction: column; gap: 12px; }
.sx-view { height: 100%; min-height: 0; overflow: auto; padding: 12px; display: flex; flex-direction: column; gap: 12px; }
.sx-card { background: #fff; border: 1px solid var(--ctms-border); border-radius: var(--ctms-radius-card); overflow: hidden; }
.sx-card-head { display: flex; align-items: center; gap: 10px; padding: 12px; border-bottom: 1px solid var(--ctms-border); flex-wrap: wrap; }
.sx-card-head span { color: var(--ctms-text-2); margin-left: auto; font-size: 12px; }
.sx-action-object { display: none; }
@media (max-width: 767px) { .sx-action-object { display: block; color: var(--ctms-text-2); font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); overflow-wrap: anywhere; } }
</style>
