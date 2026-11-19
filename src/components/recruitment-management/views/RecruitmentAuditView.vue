<script setup>
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { computed, reactive, ref, toRef } from 'vue'
import { ElMessage } from 'element-plus'
import { Search, Download, Warning } from '@element-plus/icons-vue'
import { recruitmentAuditRowsForScope, RECRUITMENT_HOSPITAL_SCOPE, auditSummary, AUDIT_ACTIONS } from '../../../data/recruitmentAudit.js'
import SearchPanel from '../../common/SearchPanel.vue'
import { useRoleListState } from '../../../composables/useRoleListState.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { currentAccount } from '../../../data/platformManagement.js'
import { downloadCsv } from '../../../utils/csvExport.js'

const props = defineProps({ projectNo: { type: String, default: '' }, standalone: Boolean })
const scopeKey = computed(() => props.standalone ? RECRUITMENT_HOSPITAL_SCOPE : props.projectNo)
const scopedAudit = computed(() => recruitmentAuditRowsForScope(scopeKey.value))

/** 筛选两段式（对齐规范 p6 的显式提交）：面板改 draft，点「查询」才写进 applied */
const EMPTY_FILTER = { keyword: '', actionFilter: '', roleFilter: '' }
const applied = reactive({ ...EMPTY_FILTER })
const draft = reactive({ ...EMPTY_FILTER })
const searchOpen = ref(true)
const { role } = useRoleManagement()
useRoleListState(role, computed(() => JSON.stringify([currentAccount, props.standalone ? 'hospital' : props.projectNo, 'recruitment', 'audit'])), {
  ...Object.fromEntries(Object.keys(EMPTY_FILTER).map(key => [`applied.${key}`, toRef(applied, key)])),
  ...Object.fromEntries(Object.keys(EMPTY_FILTER).map(key => [`draft.${key}`, toRef(draft, key)])),
  searchOpen
})
function applyFilter() { Object.assign(applied, draft) }
function resetFilter() { Object.assign(draft, EMPTY_FILTER); Object.assign(applied, EMPTY_FILTER) }

const summary = computed(() => auditSummary(scopedAudit.value))

const roles = computed(() => [...new Set(scopedAudit.value.map(r => r.role))])

const rows = computed(() => {
  const key = applied.keyword.trim().toLowerCase()
  return scopedAudit.value.filter(r => {
    if (applied.actionFilter && r.action !== applied.actionFilter) return false
    if (applied.roleFilter && r.role !== applied.roleFilter) return false
    if (key && ![r.operator, r.target, r.detail, r.id].some(v => String(v || '').toLowerCase().includes(key))) return false
    return true
  })
})

function actionType(action) {
  if (action === '查看患者病历' || action === '入排判定') return 'warning'
  if (action === '采纳 推荐' || action === '提交 PI') return 'success'
  if (action === '驳回 推荐') return 'danger'
  if (action.includes('条件组')) return 'primary'
  return 'info'
}

function exportAudit() {
  const header = ['记录编号', '操作时间', '操作人', '角色', '操作类型', '操作对象', '详情', '修改前', '修改后', '来源IP']
  const body = rows.value.map(r => [r.id, r.time, r.operator, r.role, r.action, r.target, r.detail, r.before || '', r.after || '', r.ip])
  downloadCsv('智能招募审计留痕_' + new Date().toISOString().slice(0, 10) + '.csv', header, body)
  ElMessage.success(`已导出 ${rows.value.length} 条审计记录（CSV）`)
}

function reset() {
  resetFilter()
}
</script>

<template>
  <PageFrame class="audit-view">
    <PageHeader title="招募审计留痕" />
    <div class="audit-kpis">
      <div class="audit-kpi"><span>审计记录总数</span><b>{{ summary.total }}<em>条</em></b></div>
      <div class="audit-kpi"><span>演示日操作</span><b>{{ summary.today }}<em>条</em></b></div>
      <div class="audit-kpi"><span>患者数据访问</span><b>{{ summary.patientAccess }}<em>次</em></b></div>
      <div class="audit-kpi"><span>涉及操作人</span><b>{{ summary.operators }}<em>人</em></b></div>
    </div>

    <div class="audit-note">
      <el-icon><Warning /></el-icon>
      <div>
        以下为<b>前端内存中的演示留痕</b>，演示日固定为 2026-09-18；刷新后重置，不能作为真实、不可篡改的审计记录。
        {{ standalone ? '全院视图包含无法归属的历史演示记录；新增记录按来源上下文区分。' : '当前项目仅显示本次会话中可归属的记录，历史未标记记录不计入。' }}
        真实实现需由服务端持久记录并保护审计数据。 
      </div>
    </div>

    <div class="audit-card">
      <SearchPanel v-model:open="searchOpen" @query="applyFilter" @reset="resetFilter">
        <el-input v-model="draft.keyword" clearable placeholder="操作人 / 对象 / 详情" :prefix-icon="Search" style="width: 220px" />
        <el-select v-if="searchOpen" v-model="draft.actionFilter" clearable placeholder="操作类型" style="width: 160px">
          <el-option v-for="a in AUDIT_ACTIONS" :key="a" :label="a" :value="a" />
        </el-select>
        <el-select v-if="searchOpen" v-model="draft.roleFilter" clearable placeholder="角色" style="width: 140px">
          <el-option v-for="r in roles" :key="r" :label="r" :value="r" />
        </el-select>
      </SearchPanel>
      <div class="audit-actions">
        <span class="audit-count">共 {{ rows.length }} 条</span>
        <div class="audit-toolbar-spacer"></div>
        <el-button type="primary" :icon="Download" @click="exportAudit">导出审计</el-button>
      </div>

      <TableScrollRegion label="招募审计记录">
      <el-table data-ctms-table-id="18941c37-1" :data-ctms-table-variant="scopeKey" :data="rows" border stripe size="small" class="project-display-table" max-height="max(240px, calc(100vh - 400px))">
        <el-table-column type="index" label="序号" width="58" align="center" />
        <el-table-column prop="time" label="操作时间" width="160" />
        <el-table-column prop="operator" label="操作人" width="90" />
        <el-table-column label="角色" width="110" align="center">
          <template #default="scope"><el-tag effect="plain" size="small" type="info">{{ scope.row.role }}</el-tag></template>
        </el-table-column>
        <el-table-column label="操作类型" width="130" align="center">
          <template #default="scope">
            <el-tag :type="actionType(scope.row.action)" effect="plain" size="small">{{ scope.row.action }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="target" label="操作对象" min-width="160" show-overflow-tooltip />
        <el-table-column prop="detail" label="详情" min-width="300" show-overflow-tooltip />
        <el-table-column label="修改前" min-width="150" show-overflow-tooltip>
          <template #default="scope"><span v-if="scope.row.before" class="at-before">{{ scope.row.before }}</span><span v-else class="at-empty">—</span></template>
        </el-table-column>
        <el-table-column label="修改后" min-width="150" show-overflow-tooltip>
          <template #default="scope"><span v-if="scope.row.after" class="at-after">{{ scope.row.after }}</span><span v-else class="at-empty">—</span></template>
        </el-table-column>
        <el-table-column prop="ip" label="来源 IP" width="120" />
      </el-table>
      </TableScrollRegion>
    </div>
  </PageFrame>
</template>

<style scoped>
.audit-view { height: 100%; min-height: 0; overflow: auto; display: flex; flex-direction: column; gap: 12px; }
.audit-kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
.audit-kpi { background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; padding: 12px 14px; }
.audit-kpi span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.audit-kpi b { display: block; margin-top: 6px; font-size: 22px; color: #24242d; }
.audit-kpi b em { font-style: normal; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); margin-left: 3px; font-weight: 400; }

.audit-note {
  display: flex; gap: 9px; padding: 11px 13px; border-radius: 6px;
  background: #fbf4e2; border: 1px solid #f0e3bd; color: #8a6a00;
  font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body);
}
.audit-note .el-icon { margin-top: 3px; }

.audit-card { background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; overflow: hidden; }
.audit-toolbar {
  display: flex; align-items: center; gap: 9px;
  padding: 10px 13px; border-bottom: 1px solid #e6e6e7;
}
.audit-toolbar-spacer { flex: 1; }
.audit-count { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.audit-actions { display: flex; align-items: center; gap: 9px; padding: 9px 13px; }
.at-empty { color: #b4b7be; }
.at-before { color: var(--ctms-text-2); }
.at-after { color: #0066f2; font-weight: 600; }

@media (max-width: 1280px) { .audit-kpis { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 767px) { .audit-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
