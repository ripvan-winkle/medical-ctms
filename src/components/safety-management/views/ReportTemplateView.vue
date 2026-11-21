<script setup>
import TableRowActions from '../../common/TableRowActions.js'
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import PaginationScrollRegion from '../../common/PaginationScrollRegion.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { computed, reactive, ref, shallowRef, toRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useWorkspaceProject } from '../../../composables/useWorkspaceProject.js'
import { keepItem } from '../../../composables/useMenuAccess.js'
import { projectRows } from '../../../data/projectManagement.js'
import { safetyMenuRoles } from '../../../data/sidebarMenus.js'
import { hasUniqueMeetingProject } from '../../../utils/meetingScope.js'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Check, Close, CopyDocument, Delete, Edit, Plus, Refresh, Search, Timer, View } from '@element-plus/icons-vue'
import { useListPagination } from '../../../composables/useListPagination.js'
import { useRoleListState } from '../../../composables/useRoleListState.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { currentAccount } from '../../../data/platformManagement.js'
import { logSafetyAudit } from '../../../data/safetyAudit.js'
import { safetyTypeOptions, reportFieldLabel } from '../../../data/safetyManagement.js'
import {
  reportTemplates, reportTemplateById, publishedTemplateOf, templateFieldCount,
  missingRequiredFields, addReportTemplate, copyReportTemplate,
  publishReportTemplate, disableReportTemplate, removeReportTemplate,
  compareVersion, rollbackReportTemplate
} from '../../../data/reportTemplates.js'
import ReportTemplateDesignerDialog from '../dialogs/ReportTemplateDesignerDialog.vue'
import VersionDiffDialog from '../../common/VersionDiffDialog.vue'
import { exportVersionDiffCsv } from '../../../utils/exportVersionDiff.js'
import SearchPanel from '../../common/SearchPanel.vue'

/**
 * 报告模板管理
 *
 * 个例安全性报告（SAE / SUSAR）的**版式与字段清单**在这里维护。
 * 模板只决定「选哪些字段、什么顺序、怎么分组、页眉页脚写什么」，
 * 字段本身与取值来自 `data/safetyManagement.js` 的字段字典 —— 不能自定义字段。
 *
 * 状态机：草稿 → 已发布 → 已停用；同一事件类型同一时刻只有一个生效模板。
 */
const { role } = useRoleManagement()
const canManage = computed(() => ['系统管理员', '业务管理员', 'PM', 'PI'].includes(role.value || '系统管理员'))

/** 筛选两段式（对齐规范 p6 的显式提交）：面板改 draft，点「查询」才写进 applied */
const EMPTY_FILTER = { keyword: '', typeFilter: '', statusFilter: '' }
const applied = reactive({ ...EMPTY_FILTER })
const draft = reactive({ ...EMPTY_FILTER })
const searchOpen = ref(true)
function applyFilter() { Object.assign(applied, draft) }
function resetFilter() { Object.assign(draft, EMPTY_FILTER); Object.assign(applied, EMPTY_FILTER) }

const route = useRoute()
const router = useRouter()
const { projectId, projectNo } = useWorkspaceProject()
const designerOpen = computed(() => route.query.detail === 'safety-template')
const designerRecord = computed(() => String(route.query.record || ''))
const designerAllowed = computed(() => hasUniqueMeetingProject(projectRows, projectId.value, projectNo.value) && canManage.value && keepItem(role.value, 'safety', { key: 'reportTemplate' }, safetyMenuRoles))
const designerContext = shallowRef(null)
function uniqueDesignerTemplate(id) {
  const matches = reportTemplates.filter(row => String(row.id) === id)
  return matches.length === 1 ? matches[0] : null
}
watch([designerOpen, designerRecord, designerAllowed, () => route.query.record], ([open, record, allowed]) => {
  if (!open) { designerContext.value = null; return }
  if (designerContext.value?.record === record) return
  designerContext.value = null
  if (!allowed || !record || Array.isArray(route.query.record)) return
  const template = record === 'new' ? null : uniqueDesignerTemplate(record)
  if (record !== 'new' && !template) return
  designerContext.value = { record, template, snapshot: template ? JSON.stringify(template) : '', projectId: projectId.value, projectNo: projectNo.value, role: role.value }
}, { immediate: true, flush: 'sync' })
const designerAvailable = computed(() => {
  const context = designerContext.value
  if (!context || !designerOpen.value || !designerAllowed.value || Array.isArray(route.query.record) || context.record !== designerRecord.value || context.projectId !== projectId.value || context.projectNo !== projectNo.value || context.role !== role.value) return false
  return context.record === 'new' || (uniqueDesignerTemplate(context.record) === context.template && JSON.stringify(context.template) === context.snapshot)
})
const historyVisible = computed(() => route.query.detail === 'safety-template-history')
const historyAllowed = computed(() => hasUniqueMeetingProject(projectRows, projectId.value, projectNo.value) && keepItem(role.value, 'safety', { key: 'reportTemplate' }, safetyMenuRoles))
const historyRow = computed(() => {
  const id = route.query.record
  if (!historyVisible.value || !historyAllowed.value || id == null || Array.isArray(id) || String(id) === '') return null
  const matches = reportTemplates.filter(row => String(row.id) === String(id))
  return matches.length === 1 ? matches[0] : null
})

const rows = computed(() => {
  const key = applied.keyword.trim().toLowerCase()
  return reportTemplates.filter(t => {
    if (applied.typeFilter && t.eventType !== applied.typeFilter) return false
    if (applied.statusFilter && t.status !== applied.statusFilter) return false
    if (key && ![t.name, t.scope, t.id].some(v => String(v || '').toLowerCase().includes(key))) return false
    return true
  })
})
const { currentPage, pageSize, pagedRows, total } = useListPagination(rows)
useRoleListState(role, computed(() => JSON.stringify([currentAccount, projectNo.value, 'safety-report-template'])), {
  ...Object.fromEntries(Object.keys(EMPTY_FILTER).map(key => [`applied.${key}`, toRef(applied, key)])),
  ...Object.fromEntries(Object.keys(EMPTY_FILTER).map(key => [`draft.${key}`, toRef(draft, key)])),
  searchOpen, currentPage, pageSize
}, total)

const kpis = computed(() => ({
  total: reportTemplates.length,
  published: reportTemplates.filter(t => t.status === '已发布').length,
  draft: reportTemplates.filter(t => t.status === '草稿').length,
  disabled: reportTemplates.filter(t => t.status === '已停用').length
}))

/** 是否是该事件类型的当前生效模板 */
const isActive = t => publishedTemplateOf(t.eventType)?.id === t.id

function reset() { resetFilter() }

function openCreate() { if (designerAllowed.value) router.push({ query: { ...route.query, detail: 'safety-template', record: 'new' } }) }
function openDesign(row) { if (designerAllowed.value && reportTemplateById(row.id)) router.push({ query: { ...route.query, detail: 'safety-template', record: row.id } }) }
function closeDesigner() { const { detail, record, mode, tab, ...query } = route.query; router.replace({ query }) }

/* ---------- 版本历史：对比 + 回滚 ---------- */
const picked = ref([])
const diffVisible = ref(false)
const diffRows = ref([])
const diffOldLabel = ref('')
const diffNewLabel = ref('')
const diffTitle = ref('')
const diffContext = shallowRef(null)

function openHistory(row) {
  if (!historyAllowed.value || row?.id == null || reportTemplates.filter(item => String(item.id) === String(row.id)).length !== 1) return ElMessage.warning('模板不存在、编号不唯一或当前角色无权访问')
  router.push({ query: { ...route.query, detail: 'safety-template-history', record: String(row.id) } })
}
function closeHistory() { const { detail, record, mode, tab, ...query } = route.query; router.replace({ query }) }
watch([() => route.fullPath, role, projectId, projectNo, historyRow, () => historyRow.value ? JSON.stringify(historyRow.value) : ''], () => {
  picked.value = []
  diffVisible.value = false
  diffContext.value = null
}, { flush: 'sync' })
function isCurrentEntry(h) { return !!historyRow.value && historyRow.value.history[0] === h }
function isPicked(h) { return picked.value.includes(h) }
function togglePick(h, val) {
  if (!historyRow.value || !historyRow.value.history.includes(h)) return
  if (val) {
    if (picked.value.length >= 2) picked.value.shift()
    picked.value.push(h)
  } else {
    picked.value = picked.value.filter(x => x !== h)
  }
}
function labelOf(key) { return reportFieldLabel({ key }) }
function sectionMap(snap) {
  const map = {}
  ;(snap?.sections || []).forEach(sec => { map[sec.key] = { title: sec.title, fields: sec.fields || [] } })
  return map
}
/** 对比两份版本快照：页眉 / 各分组字段 / 页脚，逐项标脏 */
function doCompare() {
  const row = historyRow.value
  if (!row || picked.value.length !== 2 || picked.value.some(entry => !row.history.includes(entry))) return ElMessage.warning('模板或版本已变化，请重新选择')
  if (picked.value.some(entry => !entry.snapshot)) return ElMessage.warning('所选版本缺少内容快照，无法对比')
  const [a, b] = [...picked.value].sort((x, y) => compareVersion(x.version, y.version))
  const rows = []
  const ha = a.snapshot?.header || {}, hb = b.snapshot?.header || {}
  ;[['org', '页眉机构'], ['title', '页眉标题'], ['subtitle', '页眉副标题']].forEach(([k, label]) => {
    const x = String(ha[k] ?? '—'), y = String(hb[k] ?? '—')
    rows.push({ key: 'h.' + k, label, old: x, next: y, dirty: x !== y })
  })
  const ma = sectionMap(a.snapshot), mb = sectionMap(b.snapshot)
  const keys = [...new Set([...Object.keys(ma), ...Object.keys(mb)])]
  keys.forEach(k => {
    const fa = ma[k]?.fields || [], fb = mb[k]?.fields || []
    const title = ma[k]?.title || mb[k]?.title || k
    const x = fa.length ? fa.map(labelOf).join('、') : '（无）'
    const y = fb.length ? fb.map(labelOf).join('、') : '（无）'
    rows.push({ key: 's.' + k, label: `分组：${title}`, old: x, next: y, dirty: x !== y })
  })
  const fa = a.snapshot?.footer || {}, fb = b.snapshot?.footer || {}
  ;[['statement', '页脚声明'], ['signOff', '签署栏'], ['showPageNo', '显示页码']].forEach(([k, label]) => {
    const x = String(fa[k] ?? '—'), y = String(fb[k] ?? '—')
    rows.push({ key: 'f.' + k, label, old: x, next: y, dirty: x !== y })
  })
  diffRows.value = rows
  diffOldLabel.value = `${a.version}（${a.at}）`
  diffNewLabel.value = `${b.version}（${b.at}）`
  diffTitle.value = `版本对比 · ${historyRow.value?.name || ''}`
  diffContext.value = { row, path: route.fullPath, role: role.value, projectId: projectId.value, projectNo: projectNo.value, snapshot: JSON.stringify(row) }
  diffVisible.value = true
}
/** 导出对比结果（CSV，与全站口径一致） */
function onExport() {
  const context = diffContext.value
  if (!diffVisible.value || !context || historyRow.value !== context.row || route.fullPath !== context.path || role.value !== context.role || projectId.value !== context.projectId || projectNo.value !== context.projectNo || JSON.stringify(context.row) !== context.snapshot) return ElMessage.warning('模板或版本已变化，请重新对比')
  exportVersionDiffCsv({ title: historyRow.value?.name || '', rows: diffRows.value })
}
function rollbackEntry(h) {
  const row = historyRow.value
  if (!designerAllowed.value || !row || !row.history.includes(h)) return ElMessage.warning('模板或权限已变化，请重新打开')
  if (isCurrentEntry(h)) return
  if (!h.snapshot) return ElMessage.warning('该版本未留存内容快照，无法回滚')
  const context = { path: route.fullPath, role: role.value, projectNo: projectNo.value, snapshot: JSON.stringify(row) }
  ElMessageBox.confirm(
    `确认回滚到 ${h.version}（${h.at}）？\n\n模板内容会恢复为该版本；回滚前版本仍保留在历史中。`,
    '版本回滚',
    { type: 'warning', confirmButtonText: '确认回滚', cancelButtonText: '取消' }
  ).then(() => {
    if (!designerAllowed.value || route.fullPath !== context.path || role.value !== context.role || projectNo.value !== context.projectNo || historyRow.value !== row || !row.history.includes(h) || JSON.stringify(row) !== context.snapshot) return ElMessage.warning('页面、角色或模板已变化，请重新选择')
    const res = rollbackReportTemplate(row.id, h)
    if (!res.ok) return ElMessage.warning(res.reason === 'NO_SNAPSHOT' ? '该版本未留存内容快照' : '回滚失败')
    picked.value = []
    audit('报告模板回滚', row, `回滚到 ${h.version}；内容已恢复，状态回到草稿`)
    ElMessage.success(`已回滚到 ${h.version}`)
  }).catch(() => {})
}

function audit(action, row, detail) {
  logSafetyAudit({
    projectNo: '-',
    operator: row.updatedBy || '当前用户',
    action,
    target: `${row.name} ${row.version}`,
    detail: detail || `${row.eventType} 报告模板`
  })
}

function listActionContext(row) {
  if (!designerAllowed.value || designerOpen.value || historyVisible.value || !row || uniqueDesignerTemplate(String(row.id)) !== row) return null
  return { row, path: route.fullPath, role: role.value, projectId: projectId.value, projectNo: projectNo.value, snapshot: JSON.stringify(row) }
}
function listActionValid(context) {
  return !!context && designerAllowed.value && !designerOpen.value && !historyVisible.value && route.fullPath === context.path && role.value === context.role && projectId.value === context.projectId && projectNo.value === context.projectNo && uniqueDesignerTemplate(String(context.row.id)) === context.row && JSON.stringify(context.row) === context.snapshot
}
function sameTypeSnapshot(eventType) {
  return JSON.stringify(reportTemplates.filter(item => item.eventType === eventType))
}
function invalidListAction() { return ElMessage.warning('页面、项目、角色或模板已变化，请重新操作') }

function handleCopy(row) {
  if (!listActionContext(row)) return invalidListAction()
  const copy = copyReportTemplate(row.id)
  if (!copy) return
  audit('报告模板复制', copy, `由「${row.name} ${row.version}」复制而来，新版本 ${copy.version}`)
  ElMessage.success(`已复制为「${copy.name}」，状态为草稿`)
}

async function handlePublish(row) {
  const context = listActionContext(row)
  if (!context) return invalidListAction()
  const relatedSnapshot = sameTypeSnapshot(row.eventType)
  const missing = missingRequiredFields(row)
  if (missing.length) {
    return ElMessageBox.alert(
      `该模板缺少 ${missing.length} 项法规必填字段，无法发布。请在设计器里补上后再发布。`,
      '发布校验未通过',
      { type: 'warning', confirmButtonText: '去设计器补充' }
    ).then(() => { if (listActionValid(context)) openDesign(row); else invalidListAction() }).catch(() => {})
  }
  const confirmed = await ElMessageBox.confirm(
    `确认发布「${row.name}」${row.version}？\n\n同一事件类型（${row.eventType}）当前的生效模板会自动停用。`,
    '发布报告模板', { type: 'warning', confirmButtonText: '确认发布' }
  ).then(() => true).catch(() => false)
  if (!confirmed) return
  if (!listActionValid(context) || sameTypeSnapshot(row.eventType) !== relatedSnapshot) return invalidListAction()
  const res = publishReportTemplate(row.id)
  if (!res.ok) return ElMessage.warning('发布失败：法规必填字段不齐')
  audit('报告模板发布', row, `发布 ${row.eventType} 报告模板；同类型旧版本已自动停用`)
  ElMessage.success(`「${row.name}」${row.version} 已发布，成为 ${row.eventType} 的生效模板`)
}

async function handleDisable(row) {
  const context = listActionContext(row)
  if (!context) return invalidListAction()
  const confirmed = await ElMessageBox.confirm(`确认停用「${row.name}」？停用后不再用于生成报告。`, '停用模板', { type: 'warning' })
    .then(() => true).catch(() => false)
  if (!confirmed) return
  if (!listActionValid(context)) return invalidListAction()
  disableReportTemplate(row.id)
  audit('报告模板停用', row)
  ElMessage.success('已停用')
}

async function handleRemove(row) {
  const context = listActionContext(row)
  if (!context) return invalidListAction()
  if (row.status === '已发布') return ElMessage.warning('已发布的模板不能删除，请先停用')
  if (row.generatedCount > 0) return ElMessage.warning(`该模板已生成过 ${row.generatedCount} 份报告，不能删除（报告需可追溯到当时的模板版本），请改为停用`)
  const confirmed = await ElMessageBox.confirm(`确认删除「${row.name}」？`, '删除模板', { type: 'warning' })
    .then(() => true).catch(() => false)
  if (!confirmed) return
  if (!listActionValid(context)) return invalidListAction()
  const res = removeReportTemplate(row.id)
  if (!res.ok) return ElMessage.warning('删除失败')
  audit('报告模板删除', row)
  ElMessage.success('已删除')
}

function handleSaved() { closeDesigner() }
</script>

<template>
  <div class="rt-root">
  <PageFrame v-show="!designerOpen && !historyVisible" class="management-table-wrap rt-view">
    <PageHeader title="安全报告模板" />
    <div class="rt-kpis">
      <div class="rt-kpi"><span>模板总数</span><b>{{ kpis.total }}<em>个</em></b></div>
      <div class="rt-kpi ok"><span>已发布</span><b>{{ kpis.published }}<em>个</em></b></div>
      <div class="rt-kpi"><span>草稿</span><b>{{ kpis.draft }}<em>个</em></b></div>
      <div class="rt-kpi warn"><span>已停用</span><b>{{ kpis.disabled }}<em>个</em></b></div>
    </div>

    <div class="rt-note">
      模板只决定<b>选哪些字段、顺序与分组、页眉页脚文案</b>；字段本身与取值来自
      <b>报告字段字典</b>（安全事件属性 + 试验参与者主数据），<b>不能自定义字段值</b> ——
      这是报告与业务属性始终对得上的前提。同一事件类型同一时刻只有一个<b>生效模板</b>，
      生成报告时会记录所用模板的版本以便追溯。
    </div>

    <SearchPanel v-model:open="searchOpen" @query="applyFilter" @reset="resetFilter">
      <el-input v-model="draft.keyword" clearable placeholder="模板名称 / 适用范围" :prefix-icon="Search" style="width: 220px" />
      <el-select v-if="searchOpen" v-model="draft.typeFilter" clearable placeholder="事件类型" style="width: 130px">
        <el-option v-for="t in safetyTypeOptions.filter(x => x !== 'DSUR')" :key="t" :label="t" :value="t" />
      </el-select>
      <el-select v-if="searchOpen" v-model="draft.statusFilter" clearable placeholder="状态" style="width: 120px">
        <el-option v-for="s in ['草稿', '已发布', '已停用']" :key="s" :label="s" :value="s" />
      </el-select>
    </SearchPanel>

    <div class="rt-actions">
      <span class="rt-count">共 {{ rows.length }} 个</span>
      <div class="se-spacer"></div>
      <el-button type="primary" :icon="Plus" :disabled="!designerAllowed" @click="openCreate">新建模板</el-button>
    </div>

    <TableScrollRegion class="list-table-scroll" label="安全报告模板">
      <el-table data-ctms-table-id="2a7b7bf9-1" :data="pagedRows" border stripe height="100%" size="small" class="project-display-table" empty-text="暂无报告模板">
        <el-table-column type="index" label="序号" width="56" align="center" />
        <el-table-column label="模板名称" width="210" fixed="left">
          <template #default="s">
            <div class="rt-name">
              <b>{{ s.row.name }}</b>
              <el-tag v-if="isActive(s.row)" type="success" effect="plain" size="small">生效中</el-tag>
            </div>
            <small class="rt-id">{{ s.row.id }}</small>
          </template>
        </el-table-column>
        <el-table-column prop="eventType" label="事件类型" width="92" align="center">
          <template #default="s"><el-tag effect="plain" size="small" :type="s.row.eventType === 'SUSAR' ? 'danger' : 'warning'">{{ s.row.eventType }}</el-tag></template>
        </el-table-column>
        <el-table-column prop="scope" label="适用范围" width="110" show-overflow-tooltip />
        <el-table-column prop="version" label="版本" width="76" align="center" />
        <el-table-column label="字段数" width="84" align="center">
          <template #default="s">{{ templateFieldCount(s.row) }}<small class="rt-sub"> / {{ 43 }}</small></template>
        </el-table-column>
        <el-table-column label="已生成" width="84" align="center">
          <template #default="s">{{ s.row.generatedCount || 0 }}<small class="rt-sub"> 份</small></template>
        </el-table-column>
        <el-table-column label="最近更新" width="176">
          <template #default="s">
            <div>{{ s.row.updatedAt }}</div>
            <small class="rt-sub">{{ s.row.updatedBy }}</small>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="88" align="center" fixed="right">
          <template #default="s">
            <el-tag size="small" effect="plain" :type="s.row.status === '已发布' ? 'success' : s.row.status === '草稿' ? 'info' : 'warning'">{{ s.row.status }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="248" fixed="right">
          <template #default="s">
            <span class="rt-action-context">{{ s.row.name }} · {{ s.row.id }} · {{ s.row.version }} · {{ s.row.status }}</span>
            <TableRowActions><el-button type="primary" text   size="small" :icon="Edit" :disabled="!designerAllowed" :aria-label="`设计模板 ${s.row.id}`" @click="openDesign(s.row)">设计</el-button>
            <el-button type="primary" text   size="small" :icon="View" :aria-label="`查看模板 ${s.row.id} 的版本`" @click="openHistory(s.row)">版本</el-button>
            <el-button type="primary" text v-if="s.row.status !== '已发布'"   size="small" :icon="CopyDocument" :disabled="!designerAllowed" :aria-label="`复制模板 ${s.row.id}`" @click="handleCopy(s.row)">复制</el-button>
            <el-button type="primary" text v-if="s.row.status === '草稿'"   size="small" :icon="Check" :disabled="!designerAllowed" :aria-label="`发布模板 ${s.row.id}`" @click="handlePublish(s.row)">发布</el-button>
            <el-button type="primary" text v-if="s.row.status === '已发布'"   size="small" :icon="Close" :disabled="!designerAllowed" :aria-label="`停用模板 ${s.row.id}`" @click="handleDisable(s.row)">停用</el-button>
            <el-button type="primary" text   size="small" :icon="Delete" :disabled="!designerAllowed" :aria-label="`删除模板 ${s.row.id}`" @click="handleRemove(s.row)">删除</el-button></TableRowActions>
          </template>
        </el-table-column>
      </el-table>
    </TableScrollRegion>

    <PaginationScrollRegion label="报告模板">
      <el-pagination v-model:current-page="currentPage" v-model:page-size="pageSize" :page-sizes="[10, 20, 50]" :total="rows.length" layout="total, sizes, prev, pager, next" small background />
    </PaginationScrollRegion>



  </PageFrame>
    <PageFrame kind="workspace" v-if="historyVisible" class="rt-history-page">
      <PageHeader :title="`版本历史 · ${historyRow?.name || '报告模板'}`"><template #back><PageBackButton @click="closeHistory">返回模板列表</PageBackButton></template></PageHeader>
      <template v-if="historyRow">
      <div v-if="historyRow" class="rt-his-head">
        <span>共 <b>{{ historyRow.history.length }}</b> 个版本</span>
        <span class="rt-his-cur">当前版本 <b>{{ historyRow.version }}</b></span>
        <span class="rt-his-tip">勾选两个版本可逐字段对比；回滚会恢复该版本的字段与版式</span>
      </div>
      <TableScrollRegion v-if="historyRow" label="安全报告模板版本">
      <el-table data-ctms-table-id="2a7b7bf9-2" :data="historyRow.history" border size="small" class="project-display-table">
        <el-table-column label="对比" width="56" align="center">
          <template #default="s">
            <el-checkbox
              :model-value="isPicked(s.row)"
              :disabled="!isPicked(s.row) && picked.length >= 2"
              @change="togglePick(s.row, $event)"
            ><span class="rt-sr-only">选择版本 {{ s.row.version }}（{{ s.row.at }}）进行对比</span></el-checkbox>
          </template>
        </el-table-column>
        <el-table-column prop="version" label="版本" width="86" align="center">
          <template #default="s">
            <el-tag size="small" effect="plain" :type="isCurrentEntry(s.row) ? 'success' : 'info'">{{ s.row.version }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="action" label="动作" width="76" align="center" />
        <el-table-column prop="at" label="时间" width="150" align="center" />
        <el-table-column prop="by" label="操作人" width="126" />
        <el-table-column prop="remark" label="说明" min-width="170" show-overflow-tooltip />
        <el-table-column label="状态" width="126" align="center">
          <template #default="s">
            <el-tag v-if="isCurrentEntry(s.row)" type="success" effect="plain" size="small">当前</el-tag>
            <span v-else>历史</span>
            <el-tag v-if="s.row.rolledBack" type="warning" effect="plain" size="small" style="margin-left:4px">已回滚至此</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="120" align="center" fixed="right">
          <template #default="s">
            <el-button type="primary" text v-if="!isCurrentEntry(s.row)" :disabled="!designerAllowed"   size="small" :aria-label="`回滚到版本 ${s.row.version}（${s.row.at}）`" @click="rollbackEntry(s.row)">回滚到此版本</el-button>
          </template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>

      <div v-if="picked.length" class="rt-his-compare-bar">
        <span>已选 {{ picked.length }}/2 个版本</span>
        <el-button size="small" type="primary" :disabled="picked.length !== 2" @click="doCompare">对比所选</el-button>
        <el-button size="small" @click="picked = []">清空</el-button>
      </div>

      <el-alert type="info" :closable="false" show-icon class="rt-his-alert">
        <template #title>为什么报告模板要留版本</template>
        <span>生成报告时会记录所用模板的版本；模板后续再改，已出的报告仍能说清是用哪一版字段口径生成的。</span>
      </el-alert>
      </template>
      <el-empty v-else description="模板不存在、编号不唯一或当前角色无权访问" />

      <VersionDiffDialog
        v-model="diffVisible"
        :title="diffTitle"
        mode="fields"
        :rows="diffRows"
        :old-label="diffOldLabel"
        :new-label="diffNewLabel"
        @export="onExport"
      />
    </PageFrame>
  <template v-if="designerOpen">
    <ReportTemplateDesignerDialog v-if="designerContext" v-show="designerAvailable" :key="designerRecord" :inert="!designerAvailable || undefined" :enabled="designerAvailable" :can-edit="() => designerAvailable" :template="designerContext.template" @close="closeDesigner" @saved="handleSaved" />
    <PageFrame v-if="!designerAvailable" kind="workspace" class="rt-history-page">
    <PageHeader title="报告模板不可编辑"><template #back><PageBackButton @click="closeDesigner">返回模板列表</PageBackButton></template></PageHeader>
    <el-empty description="模板、项目或角色已变化，恢复原上下文后可继续编辑" />
  </PageFrame>
  </template>
  </div>
</template>

<style scoped>
.rt-sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
.rt-root { height: 100%; min-height: 0; }
.rt-history-page { height: 100%; min-height: 0; overflow: auto; background: var(--ctms-page-bg); }
@media (max-width: 767px) { .rt-his-head, .rt-his-compare-bar { flex-wrap: wrap; } }
.rt-kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 10px; }
.rt-kpi { background: #fff; border: 1px solid var(--ctms-border); border-radius: var(--ctms-radius-card); padding: 10px 12px; }
.rt-kpi span { font-size: var(--ctms-fs-aux); color: var(--ctms-text-3); }
.rt-kpi b { display: block; margin-top: 5px; font-size: 20px; color: var(--ctms-text-1); }
.rt-kpi b em { font-style: normal; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-3); margin-left: 3px; font-weight: 400; }
.rt-kpi.ok b { color: var(--ctms-success); }
.rt-kpi.warn b { color: var(--ctms-warning); }

.rt-note {
  padding: 11px 13px; margin-bottom: 10px; border-radius: var(--ctms-radius-card);
  background: #f0f6ff; border: 1px solid #d9e8f8; color: #45607d;
  font-size: var(--ctms-fs-aux); line-height: 1.7;
}
.rt-note b { color: #0066f2; }

.rt-name { display: flex; align-items: center; gap: 6px; }
.rt-name b { font-weight: 500; color: var(--ctms-text-1); }
.rt-id { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-3); }
.rt-sub { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-3); }
.rt-action-context { display: none; }
.rt-actions { display: flex; align-items: center; gap: 9px; padding: 10px 2px 0; flex-wrap: wrap; }
.rt-count { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.se-spacer { flex: 1; }
.rt-his-note { margin-top: 2px; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-3); }
.rt-his-alert { margin-top: 10px; }
.rt-his-head { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; font-size: var(--ctms-fs-aux); color: var(--ctms-text-3); flex-wrap: wrap; }
.rt-his-head b { color: var(--ctms-text-1); }
.rt-his-cur { background: #f0faf3; color: #2f7d52; padding: 3px 9px; border-radius: 5px; }
.rt-his-tip { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-3); }
.rt-his-compare-bar { display: flex; align-items: center; gap: 10px; margin-top: 10px; font-size: var(--ctms-fs-aux); color: var(--ctms-text-2); }

@media (max-width: 1280px) { .rt-kpis { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 767px) { .rt-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } .rt-action-context { display: block; color: var(--ctms-text-2); font-size: 12px; line-height: 1.4; white-space: normal; overflow-wrap: anywhere; } }
</style>
