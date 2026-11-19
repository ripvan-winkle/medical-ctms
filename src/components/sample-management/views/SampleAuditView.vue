<script setup>
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { downloadCsv } from '../../../utils/csvExport.js'
import { computed, reactive, ref, toRef } from 'vue'
import { ElMessage } from 'element-plus'
import { Search, Download, Warning } from '@element-plus/icons-vue'
import { SAMPLE_AUDIT_ACTIONS } from '../../../data/sampleAudit.js'
import { DEMO_TODAY, logAudit } from '../../../data/recruitmentAudit.js'
import { sampleAuditRowsForProject } from '../../../utils/sampleAuditScope.js'
import { useSampleWorkspace } from '../../../composables/useSampleWorkspace.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { useRoleListState } from '../../../composables/useRoleListState.js'
import { currentAccount } from '../../../data/platformManagement.js'
import SearchPanel from '../../common/SearchPanel.vue'

/** 筛选两段式（对齐规范 p6 的显式提交）：面板改 draft，点「查询」才写进 applied */
const EMPTY_FILTER = { keyword: '', actionFilter: '', roleFilter: '' }
const applied = reactive({ ...EMPTY_FILTER })
const draft = reactive({ ...EMPTY_FILTER })
const searchOpen = ref(true)
function applyFilter() { Object.assign(applied, draft) }
function resetFilter() { Object.assign(draft, EMPTY_FILTER); Object.assign(applied, EMPTY_FILTER) }

const props = defineProps({ allowed: { type: Boolean, default: true } })
const { validScope, projectNo } = useSampleWorkspace(toRef(props, 'allowed'))
const { role } = useRoleManagement()
useRoleListState(role, computed(() => JSON.stringify([currentAccount, projectNo.value, 'sample-audit'])), {
  ...Object.fromEntries(Object.keys(EMPTY_FILTER).map(key => [`applied.${key}`, toRef(applied, key)])),
  ...Object.fromEntries(Object.keys(EMPTY_FILTER).map(key => [`draft.${key}`, toRef(draft, key)])),
  searchOpen
})
const scopedAudit = computed(() => sampleAuditRowsForProject(projectNo.value, validScope.value))
const summary = computed(() => ({
  total: scopedAudit.value.length,
  today: scopedAudit.value.filter(row => String(row.time).startsWith(DEMO_TODAY)).length,
  privacy: scopedAudit.value.filter(row => ['查看样本详情', '导出样本清单', '导出样本审计'].includes(row.action)).length,
  disposal: scopedAudit.value.filter(row => ['样本销毁', '样本返还'].includes(row.action)).length
}))
const roles = computed(() => [...new Set(scopedAudit.value.map(row => row.role))])
const actionOptions = computed(() => [...new Set([...SAMPLE_AUDIT_ACTIONS, ...scopedAudit.value.map(row => row.action)])])
const rows = computed(() => {
  const key = applied.keyword.trim().toLowerCase()
  return scopedAudit.value.filter(row => {
    if (applied.actionFilter && row.action !== applied.actionFilter) return false
    if (applied.roleFilter && row.role !== applied.roleFilter) return false
    return !key || [row.operator, row.target, row.detail, row.id].some(value => String(value || '').toLowerCase().includes(key))
  })
})

function actionType(action) {
  // 处置类与隐私类属监管重点，用醒目标识
  if (action === '样本销毁') return 'danger'
  if (action === '样本返还') return 'warning'
  if (action === '查看试验参与者信息' || action === '导出样本清单') return 'warning'
  if (action === '样本采集登记' || action === '样本接收') return 'success'
  if (action === '数据接口回传') return 'info'
  return 'primary'
}

function exportAudit() {
  if (!validScope.value || !rows.value.length) return ElMessage.warning('当前项目没有可导出的审计记录')
  const header = ['记录编号', '操作时间', '操作人', '角色', '操作类型', '操作对象', '详情', '修改前', '修改后', '来源IP']
  const body = rows.value.map(r => [r.id, r.time, r.operator, r.role, r.action, r.target, r.detail, r.before || '', r.after || '', r.ip])
  downloadCsv('生物样本审计留痕_' + new Date().toISOString().slice(0, 10) + '.csv', header, body)
  const exportedCount = rows.value.length
  logAudit({ operator: currentAccount || '未知账号', action: '导出样本审计', target: '样本审计记录', detail: `导出 ${exportedCount} 条`, role: role.value || '当前角色' }, projectNo.value)
  ElMessage.success(`已导出 ${exportedCount} 条审计记录（CSV）`)
}

function reset() {
  resetFilter()
}
</script>

<template>
  <PageFrame class="audit-view">
    <PageHeader title="样本审计留痕">
      <template v-if="validScope" #description>{{ projectNo }} · 本会话样本操作记录</template>
    </PageHeader>
    <el-alert :type="validScope ? 'info' : 'warning'" :title="validScope ? '仅显示本会话中明确归属当前项目的样本操作；无法归属的历史演示记录不显示。' : '当前项目不存在、编号不唯一或无权查看审计记录。'" :closable="false" show-icon />
    <template v-if="validScope">
    <div class="audit-kpis">
      <div class="audit-kpi"><span>审计记录总数</span><b>{{ summary.total }}<em>条</em></b></div>
      <div class="audit-kpi"><span>演示日操作</span><b>{{ summary.today }}<em>条</em></b></div>
      <div class="audit-kpi"><span>隐私访问 / 导出</span><b>{{ summary.privacy }}<em>次</em></b></div>
      <div class="audit-kpi danger"><span>销毁 / 返还</span><b>{{ summary.disposal }}<em>次</em></b></div>
    </div>

    <div class="audit-note">
      <el-icon><Warning /></el-icon>
      <div>
        本页展示当前项目的样本操作模拟记录，包括采集、流转、处置和导出等操作。记录日期固定为演示日 {{ DEMO_TODAY }}，时间取操作时的本地时间。
        <b>数据仅保存在前端内存中，刷新后重置，不具备真实审计持久化或防篡改能力。</b>
      </div>
    </div>

    <div class="audit-card">
      <SearchPanel v-model:open="searchOpen" @query="applyFilter" @reset="resetFilter">
        <el-input v-model="draft.keyword" clearable placeholder="记录编号 / 操作人 / 对象 / 详情" :prefix-icon="Search" style="width: 260px" />
        <el-select v-if="searchOpen" v-model="draft.actionFilter" clearable placeholder="操作类型" style="width: 170px">
          <el-option v-for="a in actionOptions" :key="a" :label="a" :value="a" />
        </el-select>
        <el-select v-if="searchOpen" v-model="draft.roleFilter" clearable placeholder="角色" style="width: 150px">
          <el-option v-for="r in roles" :key="r" :label="r" :value="r" />
        </el-select>
      </SearchPanel>
      <div class="audit-actions">
        <span class="audit-count">共 {{ rows.length }} 条</span>
        <div class="audit-toolbar-spacer"></div>
        <el-button type="primary" :icon="Download" @click="exportAudit">导出审计</el-button>
      </div>

      <TableScrollRegion label="样本审计记录表">
        <el-table data-ctms-table-id="6b42baa8-1" :data="rows" border stripe size="small" class="project-display-table" max-height="max(240px, calc(100vh - 400px))">
        <el-table-column type="index" label="序号" width="58" align="center" />
        <el-table-column prop="id" label="记录编号" width="180" show-overflow-tooltip />
        <el-table-column prop="time" label="操作时间" width="160" />
        <el-table-column prop="operator" label="操作人" width="120" />
        <el-table-column label="角色" width="120" align="center">
          <template #default="scope"><el-tag effect="plain" size="small" type="info">{{ scope.row.role }}</el-tag></template>
        </el-table-column>
        <el-table-column label="操作类型" width="130" align="center">
          <template #default="scope">
            <el-tag :type="actionType(scope.row.action)" effect="plain" size="small">{{ scope.row.action }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="target" label="操作对象" min-width="180" show-overflow-tooltip />
        <el-table-column prop="detail" label="详情" min-width="320" show-overflow-tooltip />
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
    </template>
  </PageFrame>
</template>

<style scoped>
.audit-view { height: 100%; min-height: 0; overflow: auto; display: flex; flex-direction: column; gap: 12px; }
.audit-view > * { flex: 0 0 auto; min-width: 0; }
.audit-kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
.audit-kpi { background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; padding: 12px 14px; }
.audit-kpi span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.audit-kpi b { display: block; margin-top: 6px; font-size: 22px; color: #24242d; }
.audit-kpi b em { font-style: normal; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); margin-left: 3px; font-weight: 400; }
.audit-kpi.danger b { color: #a01838; }

.audit-note {
  display: flex; gap: 9px; padding: 11px 13px; border-radius: 6px;
  background: #fbf4e2; border: 1px solid #f0e3bd; color: #8a6a00;
  font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body);
}
.audit-note .el-icon { margin-top: 3px; }

.audit-card { min-width: 0; background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; overflow: hidden; }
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
