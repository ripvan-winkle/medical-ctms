<script setup>
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { useFilterDraft } from '../../../composables/useFilterDraft.js'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Search, Download, Warning } from '@element-plus/icons-vue'
import { visitAuditRows, visitAuditSummary, VISIT_AUDIT_ACTIONS } from '../../../data/visitAudit.js'
import { useVisitManagement } from '../../../composables/useVisitManagement.js'
import { visitAuditForProject } from '../../../utils/visitScope.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { useRoleListState } from '../../../composables/useRoleListState.js'
import { currentAccount } from '../../../data/platformManagement.js'

const { workspaceProjectNo, validScope, exportCsv } = useVisitManagement()

const keyword = ref('')
const actionFilter = ref('')
const roleFilter = ref('')
const { role } = useRoleManagement()
useRoleListState(role, computed(() => JSON.stringify([currentAccount, workspaceProjectNo.value, 'visit-audit'])), { keyword, actionFilter, roleFilter })

/** 只展示当前项目的留痕（与其他视图口径一致） */
const scoped = computed(() => visitAuditForProject(visitAuditRows, workspaceProjectNo.value, validScope.value))

const summary = computed(() => visitAuditSummary(scoped.value))
const roles = computed(() => [...new Set(scoped.value.map(r => r.role))])

const rows = computed(() => {
  const key = keyword.value.trim().toLowerCase()
  return scoped.value.filter(r => {
    if (actionFilter.value && r.action !== actionFilter.value) return false
    if (roleFilter.value && r.role !== roleFilter.value) return false
    if (key && ![r.operator, r.target, r.detail, r.id].some(v => String(v || '').toLowerCase().includes(key))) return false
    return true
  })
})

function actionType(action) {
  // 计划变更与隐私访问属监管关注点，用醒目色
  if (action.includes('改期')) return 'warning'
  if (action === '查看试验参与者信息' || action === '导出访视清单') return 'warning'
  if (action === '访视登记完成' || action === '批量登记完成') return 'success'
  if (action === '新增计划外访视') return 'danger'
  if (action.includes('版本') || action.includes('规则')) return 'primary'
  return 'info'
}

function reset() {
  keyword.value = ''
  actionFilter.value = ''
  roleFilter.value = ''
}

function exportAudit() {
  if (!rows.value.length) return ElMessage.warning('没有可导出的记录')
  exportCsv(
    `访视审计留痕_${workspaceProjectNo.value || '项目'}_${new Date().toISOString().slice(0, 10)}.csv`,
    ['记录编号', '操作时间', '操作人', '角色', '操作类型', '操作对象', '详情', '修改前', '修改后', '来源IP'],
    rows.value.map(r => [r.id, r.time, r.operator, r.role, r.action, r.target, r.detail, r.before || '', r.after || '', r.ip])
  )
  ElMessage.success(`已导出 ${rows.value.length} 条审计记录（CSV）`)
}

const { draft: tableFilterDraft, apply: confirmTableFilters, sync: syncTableFilters } = useFilterDraft({ keyword, actionFilter, roleFilter })
</script>

<template>
  <PageFrame class="management-table-wrap visit-audit-view">
    <PageHeader title="访视审计留痕" />
    <div class="va-kpis">
      <div class="va-kpi"><span>审计记录总数</span><b>{{ summary.total }}<em>条</em></b></div>
      <div class="va-kpi"><span>今日操作</span><b>{{ summary.today }}<em>条</em></b></div>
      <div class="va-kpi"><span>隐私访问 / 导出</span><b>{{ summary.privacy }}<em>次</em></b></div>
      <div class="va-kpi warn"><span>计划变更（改期）</span><b>{{ summary.changed }}<em>次</em></b></div>
    </div>

    <div class="va-note">
      <el-icon><Warning /></el-icon>
      <div>
        本页展示访视相关的会话模拟记录，包括登记、改期和计划外访视等操作。
        <b>数据仅保存在前端内存中，刷新后重置，不具备真实审计持久化或防篡改能力。</b>
      </div>
    </div>

    <div class="project-table-toolbar visit-toolbar">
      <div class="project-table-toolbar-left">
        <span>共 {{ rows.length }} 条</span>
      </div>
      <div class="project-table-toolbar-right wrap-actions ctms-filter-strip">
        <el-input v-model="tableFilterDraft.keyword" clearable placeholder="记录编号 / 操作人 / 对象 / 详情" class="management-search" :prefix-icon="Search" />
        <el-select v-model="tableFilterDraft.actionFilter" clearable placeholder="操作类型" class="management-select">
          <el-option v-for="a in VISIT_AUDIT_ACTIONS" :key="a" :label="a" :value="a" />
        </el-select>
        <el-select v-model="tableFilterDraft.roleFilter" clearable placeholder="角色" class="management-select">
          <el-option v-for="r in roles" :key="r" :label="r" :value="r" />
        </el-select>
        <el-button type="primary" @click="confirmTableFilters">确定</el-button>
        <el-button @click="reset(); syncTableFilters()">重置</el-button>
        <el-button type="primary" :icon="Download" @click="exportAudit">导出审计</el-button>
      </div>
    </div>

    <TableScrollRegion class="list-table-scroll" label="访视审计留痕">
      <el-table data-ctms-table-id="c6ca98a7-1" :data="rows" border stripe height="100%" size="small" class="project-display-table" empty-text="当前项目暂无审计记录">
        <el-table-column type="index" label="序号" width="58" align="center" />
        <el-table-column prop="id" label="记录编号" width="160" />
        <el-table-column prop="time" label="操作时间" width="150" />
        <el-table-column prop="operator" label="操作人" width="110" />
        <el-table-column label="角色" width="110" align="center">
          <template #default="scope"><el-tag effect="plain" size="small" type="info">{{ scope.row.role }}</el-tag></template>
        </el-table-column>
        <el-table-column label="操作类型" width="124" align="center">
          <template #default="scope">
            <el-tag :type="actionType(scope.row.action)" effect="plain" size="small">{{ scope.row.action }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="target" label="操作对象" min-width="190" show-overflow-tooltip />
        <el-table-column prop="detail" label="详情" min-width="320" show-overflow-tooltip />
        <el-table-column label="修改前" min-width="150" show-overflow-tooltip>
          <template #default="scope"><span v-if="scope.row.before" class="at-before">{{ scope.row.before }}</span><span v-else class="at-empty">—</span></template>
        </el-table-column>
        <el-table-column label="修改后" min-width="150" show-overflow-tooltip>
          <template #default="scope"><span v-if="scope.row.after" class="at-after">{{ scope.row.after }}</span><span v-else class="at-empty">—</span></template>
        </el-table-column>
        <el-table-column prop="ip" label="来源 IP" width="112" />
      </el-table>
    </TableScrollRegion>
  </PageFrame>
</template>

<style scoped>
.visit-audit-view { display: flex; flex-direction: column; gap: 10px; height: 100%; min-height: 0; }
.va-kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
.va-kpi { background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; padding: 12px 14px; }
.va-kpi span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.va-kpi b { display: block; margin-top: 6px; font-size: 22px; color: #24242d; }
.va-kpi b em { font-style: normal; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); margin-left: 3px; font-weight: 400; }
.va-kpi.warn b { color: #d69e00; }

.va-note {
  display: flex; gap: 9px; padding: 11px 13px; border-radius: 6px;
  background: #fbf4e2; border: 1px solid #f0e3bd; color: #8a6a00;
  font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body);
}
.va-note .el-icon { margin-top: 3px; }
.at-empty { color: #b4b7be; }
.at-before { color: var(--ctms-text-2); }
.at-after { color: #0066f2; font-weight: 600; }

@media (max-width: 1280px) { .va-kpis { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 767px) { .va-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
