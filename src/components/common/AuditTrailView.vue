<script setup>
import { computed, reactive, ref, toRef } from 'vue'
import { ElMessage } from 'element-plus'
import { Search, Download, Warning, InfoFilled } from '@element-plus/icons-vue'
import { exportAuditCsv } from '../../data/auditFactory.js'
import { useWorkspaceProject } from '../../composables/useWorkspaceProject.js'
import { projectRows } from '../../data/projectManagement.js'
import { hasUniqueMeetingProject } from '../../utils/meetingScope.js'
import { auditRowsForProject } from '../../utils/auditProjectScope.js'
import SearchPanel from './SearchPanel.vue'
import TableScrollRegion from './TableScrollRegion.vue'
import { useRoleListState } from '../../composables/useRoleListState.js'
import { useRoleManagement } from '../../composables/useRoleManagement.js'
import { currentAccount } from '../../data/platformManagement.js'

/**
 * 审计留痕通用视图
 * 生物样本/访视/质控/试验参与者/安全事件结构一致，故抽成通用组件。
 */
const props = defineProps({
  /** 页面标题，如「质控审计留痕」 */
  title: { type: String, required: true },
  /** createAuditStore 返回的 store */
  store: { type: Object, required: true },
  /** 顶部指标卡片：[{ label, key, unit, tone }] */
  metrics: { type: Array, default: () => [] },
  /** 合规说明文案（支持 <b> 标签） */
  note: { type: String, default: '' },
  /** 导出文件名前缀 */
  exportName: { type: String, default: '审计留痕' },
  /** 是否按当前项目过滤（默认 true） */
  scoped: { type: Boolean, default: true }
})

const { projectId, projectNo: workspaceProjectNo } = useWorkspaceProject()
const validScope = computed(() => hasUniqueMeetingProject(projectRows, projectId.value, workspaceProjectNo.value))

/** 筛选两段式（对齐规范 p6 显式提交）：面板改 draft，点「查询」才写进 applied */
const EMPTY_FILTER = { keyword: '', action: '', role: '' }
const applied = reactive({ ...EMPTY_FILTER })
const draft = reactive({ ...EMPTY_FILTER })
const searchOpen = ref(true)
const { role } = useRoleManagement()
useRoleListState(role, computed(() => JSON.stringify([currentAccount, props.scoped ? String(projectId.value || '') : 'hospital', 'audit', props.title])), {
  ...Object.fromEntries(Object.keys(EMPTY_FILTER).map(key => [`applied.${key}`, toRef(applied, key)])),
  ...Object.fromEntries(Object.keys(EMPTY_FILTER).map(key => [`draft.${key}`, toRef(draft, key)])),
  searchOpen
})
function applyFilter() { Object.assign(applied, draft) }
function resetFilter() {
  Object.assign(draft, EMPTY_FILTER)
  Object.assign(applied, EMPTY_FILTER)
}

const scopedRows = computed(() => {
  if (!props.scoped) return props.store.rows
  return auditRowsForProject(props.store.rows, workspaceProjectNo.value, validScope.value)
})

const summary = computed(() => props.store.summarize(scopedRows.value))
const roles = computed(() => [...new Set(scopedRows.value.map(r => r.role))].filter(Boolean))

const rows = computed(() => {
  const key = applied.keyword.trim().toLowerCase()
  return scopedRows.value.filter(r => {
    if (applied.action && r.action !== applied.action) return false
    if (applied.role && r.role !== applied.role) return false
    if (key && ![r.operator, r.target, r.detail, r.id].some(v => String(v || '').toLowerCase().includes(key))) return false
    return true
  })
})

/** 指标卡片的取值：先看自定义指标，再看内置的 total/today */
function metricValue(m) {
  return summary.value[m.key] ?? 0
}

function actionType(action) {
  if (/改期|退回|撤销|删除|失败|偏差|超窗|逾期/.test(action)) return 'warning'
  if (/查看|导出|隐私/.test(action)) return 'warning'
  if (/完成|关闭|通过|发布|上报/.test(action)) return 'success'
  if (/新增|登记|创建/.test(action)) return 'primary'
  return 'info'
}

function doExport() {
  if (!rows.value.length) return ElMessage.warning('没有可导出的记录')
  exportAuditCsv(
    `${props.exportName}_${workspaceProjectNo.value || '项目'}_${new Date().toISOString().slice(0, 10)}.csv`,
    ['记录编号', '操作时间', '操作人', '角色', '操作类型', '操作对象', '详情', '修改前', '修改后', '来源IP'],
    rows.value.map(r => [r.id, r.time, r.operator, r.role, r.action, r.target, r.detail, r.before || '', r.after || '', r.ip])
  )
  ElMessage.success(`已导出 ${rows.value.length} 条审计记录（CSV）`)
}
</script>

<template>
  <div class="management-table-wrap audit-trail-view">
    <el-alert v-if="scoped" :title="validScope ? '仅显示明确归属当前项目的审计记录，无法确认归属的记录不在此展示。' : '当前项目不存在或项目编号无法唯一确认，审计记录暂不可用。'" :type="validScope ? 'info' : 'warning'" :closable="false" show-icon />
    <el-alert title="当前为前端会话演示记录，刷新后重置，不具备真实审计留痕的持久化和防篡改能力。" type="info" :closable="false" show-icon />
    <div class="audit-kpis" :style="{ '--audit-columns': Math.min(metrics.length || 4, 6) }">
      <div v-for="m in metrics" :key="m.key" class="audit-kpi" :class="m.tone">
        <span>{{ m.label }}</span>
        <b>{{ metricValue(m) }}<em>{{ m.unit || '条' }}</em></b>
      </div>
    </div>

    <div v-if="note" class="audit-note">
      <el-icon><Warning /></el-icon>
      <div v-html="note"></div>
    </div>

    <!-- 与「系统平台 → 日志管理」的分工（两者都像日志，必须说清） -->
    <div class="audit-role-tip">
      <el-icon><InfoFilled /></el-icon>
      <span>
        业务审计留痕 —— 记录「谁对<b>哪个业务对象</b>做了什么、<b>改前改后</b>、依据是什么」；
        接口、耗时、报错这类技术日志请看「<b>系统平台 → 日志管理</b>」。
      </span>
    </div>

    <div class="project-table-toolbar">
      <div class="project-table-toolbar-left">
        <strong>{{ title }}</strong>
        <span>共 {{ rows.length }} 条</span>
      </div>
      <div class="project-table-toolbar-right">
        <el-button type="primary" :icon="Download" @click="doExport">导出审计</el-button>
        <span data-ctms-tools-slot></span>
      </div>
    </div>

    <SearchPanel v-model:open="searchOpen" @query="applyFilter" @reset="resetFilter">
      <el-input v-model="draft.keyword" clearable placeholder="记录编号 / 操作人 / 对象 / 详情" :prefix-icon="Search" style="width: 260px; max-width: 100%" />
      <el-select v-if="searchOpen" v-model="draft.action" clearable placeholder="操作类型" style="width: 140px">
        <el-option v-for="a in store.ACTIONS" :key="a" :label="a" :value="a" />
      </el-select>
      <el-select v-if="searchOpen" v-model="draft.role" clearable placeholder="角色" style="width: 130px">
        <el-option v-for="r in roles" :key="r" :label="r" :value="r" />
      </el-select>
    </SearchPanel>

    <TableScrollRegion class="list-table-scroll" :label="title">
      <el-table data-ctms-table-id="29ceccc7-1" :data="rows" border stripe height="100%" size="small" class="project-display-table" empty-text="当前项目暂无审计记录">
        <el-table-column type="index" label="序号" width="58" align="center" />
        <el-table-column prop="id" label="记录编号" width="170" fixed="left" show-overflow-tooltip />
        <el-table-column prop="time" label="操作时间" width="150" fixed="left" />
        <el-table-column prop="operator" label="操作人" width="112" />
        <el-table-column label="角色" width="108" align="center">
          <template #default="s"><el-tag effect="plain" size="small" type="info">{{ s.row.role }}</el-tag></template>
        </el-table-column>
        <el-table-column label="操作类型" width="150" align="center">
          <template #default="s">
            <el-tag :type="actionType(s.row.action)" effect="plain" size="small">{{ s.row.action }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="target" label="操作对象" min-width="180" show-overflow-tooltip />
        <el-table-column prop="detail" label="详情" min-width="300" show-overflow-tooltip />
        <el-table-column label="修改前" min-width="150" show-overflow-tooltip>
          <template #default="s"><span :class="{ 'at-empty': !s.row.before }">{{ s.row.before || '—' }}</span></template>
        </el-table-column>
        <el-table-column label="修改后" min-width="150" show-overflow-tooltip>
          <template #default="s"><span :class="{ 'at-empty': !s.row.after }">{{ s.row.after || '—' }}</span></template>
        </el-table-column>
        <el-table-column prop="ip" label="来源 IP" width="112" />
      </el-table>
    </TableScrollRegion>
  </div>
</template>

<style scoped>
.audit-trail-view { display: flex; flex-direction: column; gap: 10px; height: 100%; min-height: 0; }
.audit-workspace-body.audit-trail-view { height: auto; flex: 1; gap: var(--space-3); }
.audit-workspace-body .list-table-scroll { flex: 1 0 180px; }
.audit-trail-view > :not(.list-table-scroll) { flex-shrink: 0; }
.audit-kpis { display: grid; grid-template-columns: repeat(var(--audit-columns), minmax(0, 1fr)); gap: 12px; }
.audit-kpi { background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; padding: 11px 14px; }
.audit-kpi span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.audit-kpi b { display: block; margin-top: 5px; font-size: 21px; color: #24242d; }
.audit-kpi b em { font-style: normal; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); margin-left: 3px; font-weight: 400; }
.audit-kpi.warn b { color: #d69e00; }
.audit-kpi.danger b { color: #a01838; }
.audit-kpi.ok b { color: var(--el-color-success); }
.audit-note {
  display: flex; gap: 9px; padding: 11px 13px; border-radius: 6px;
  background: #fbf4e2; border: 1px solid #f0e3bd; color: #8a6a00;
  font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body);
}
.audit-note .el-icon { margin-top: 3px; flex: none; }
.audit-role-tip {
  display: flex; gap: 8px; padding: 8px 12px; border-radius: 6px;
  background: #f5f7fa; border: 1px solid #e8ebf0; color: #50505b;
  font-size: 12px; line-height: 1.7;
}
.audit-role-tip .el-icon { margin-top: 3px; flex: none; color: var(--ctms-text-2); }
.at-empty { color: #b4b7be; }
:deep(.el-table__body) .cell .at-empty { font-style: normal; }
@media (max-width: 1280px) { .audit-kpis { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 767px) {
  .audit-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .audit-trail-view :deep(.el-table__cell.el-table-fixed-column--left) { position: static !important; }
}
</style>
