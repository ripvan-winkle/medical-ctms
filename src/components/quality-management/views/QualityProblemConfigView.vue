<script setup>
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { computed, reactive, ref, toRef } from 'vue'
import { useRoleListState } from '../../../composables/useRoleListState.js'
import { currentAccount, defaultRolePermissionKeys } from '../../../data/platformManagement.js'
import { ElMessage } from 'element-plus'
import { useRoute, useRouter } from 'vue-router'
import { useWorkspaceProject } from '../../../composables/useWorkspaceProject.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { keepItem } from '../../../composables/useMenuAccess.js'
import { qualityMenuRoles } from '../../../data/sidebarMenus.js'
import { projectRows } from '../../../data/projectManagement.js'
import { hasUniqueMeetingProject } from '../../../utils/meetingScope.js'
import { updateSharedProblemCatalog } from '../../../utils/qualityProblemCatalog.js'
import { Search, Setting, Download } from '@element-plus/icons-vue'
import { useQualityManagement } from '../../../composables/useQualityManagement.js'
import SearchPanel from '../../common/SearchPanel.vue'
import { qualityLevelOptions } from '../../../data/qualityManagement.js'
import QualityProblemConfigDialog from '../dialogs/QualityProblemConfigDialog.vue'

const { problemCatalog, exportCsv, workspaceProjectNo, levelType } = useQualityManagement()

const EMPTY_FILTER = { keyword: '', level: '' }
const applied = reactive({ ...EMPTY_FILTER })
const draft = reactive({ ...EMPTY_FILTER })
const searchOpen = ref(true)
function applyFilter() { Object.assign(applied, draft) }
function resetFilter() {
  Object.assign(draft, EMPTY_FILTER)
  Object.assign(applied, EMPTY_FILTER)
}
const route = useRoute(), router = useRouter()
const { projectId } = useWorkspaceProject()
const { role } = useRoleManagement()
useRoleListState(role, computed(() => JSON.stringify([currentAccount, workspaceProjectNo.value, 'quality-problem-catalog'])), {
  ...Object.fromEntries(Object.keys(EMPTY_FILTER).map(key => [`applied.${key}`, toRef(applied, key)])),
  ...Object.fromEntries(Object.keys(EMPTY_FILTER).map(key => [`draft.${key}`, toRef(draft, key)])), searchOpen
})
const allowed = computed(() => hasUniqueMeetingProject(projectRows, projectId.value, workspaceProjectNo.value) && keepItem(role.value, 'quality', { key: 'problemConfig' }, qualityMenuRoles))
const canEdit = computed(() => allowed.value && (defaultRolePermissionKeys[role.value] || []).includes('quality.problemConfig.edit'))
const configVisible = computed(() => route.query.detail === 'quality-problem-config')
function openConfig() { if (canEdit.value) router.push({ query: { ...route.query, detail: 'quality-problem-config' } }) }
function closeConfig() { const { detail, record, tab, mode, ...query } = route.query; router.replace({ query }) }

const rows = computed(() => {
  const key = applied.keyword.trim().toLowerCase()
  return problemCatalog.value.filter(p => {
    if (applied.level && p.level !== applied.level) return false
    if (key && ![p.code, p.title, p.category, p.description].some(v => String(v || '').toLowerCase().includes(key))) return false
    return true
  })
})

/** 按等级统计目录项，便于确认各等级是否有足够条目 */
const byLevel = computed(() => {
  const list = problemCatalog.value
  return qualityLevelOptions.map(lv => ({ level: lv, count: list.filter(x => x.level === lv).length }))
})

function exportCatalog() {
  if (!rows.value.length) return ElMessage.warning('没有可导出的目录项')
  exportCsv(
    `质控问题目录_${workspaceProjectNo.value || '平台'}_${new Date().toISOString().slice(0, 10)}.csv`,
    ['问题编码', '问题名称', '分类', '默认等级', '说明'],
    rows.value.map(p => [p.code, p.title, p.category || '', p.level || '', p.description || ''])
  )
  ElMessage.success(`已导出 ${rows.value.length} 条问题目录（CSV）`)
}

function handleUpdate(list, snapshot, context) {
  const updated = canEdit.value && context?.role === role.value && context?.project === workspaceProjectNo.value ? updateSharedProblemCatalog(problemCatalog.value, list, snapshot) : null
  if (!updated) return ElMessage.warning('权限或问题目录已变化，请重新打开')
  problemCatalog.value = updated
}
</script>

<template>
  <div class="quality-problem-root">
  <PageFrame v-show="!configVisible" class="management-table-wrap">
    <PageHeader title="质控问题目录" />
    <el-alert v-if="!allowed" title="当前项目无法确认或无权访问" type="warning" :closable="false" show-icon />
    <div v-show="allowed" class="qc-note">
      问题目录是质控管理员登记问题时可选的标准条目：<b>统一编码与分级口径</b>，
      避免同一问题被不同人描述成不同等级。目录为平台级配置，对所有项目生效。
    </div>

    <div v-show="allowed" class="qc-level-summary">
      <span v-for="l in byLevel" :key="l.level" class="qc-level-chip" :class="l.level">
        {{ l.level }} <b>{{ l.count }}</b>
      </span>
      <span class="qc-level-total">目录共 {{ problemCatalog.length }} 条</span>
    </div>

    <div v-show="allowed" class="project-table-toolbar quality-toolbar">
      <div class="project-table-toolbar-left">
        <strong>问题目录</strong>
        <span>共 {{ rows.length }} 条</span>
      </div>
      <div class="project-table-toolbar-right">
        <el-button :icon="Download" @click="exportCatalog">导出</el-button>
        <el-button v-if="canEdit" type="primary" :icon="Setting" @click="openConfig">目录配置</el-button>
      </div>
    </div>

    <SearchPanel v-show="allowed" v-model:open="searchOpen" @query="applyFilter" @reset="resetFilter">
      <el-input v-model="draft.keyword" clearable placeholder="编码 / 名称 / 分类" :prefix-icon="Search" style="width: 220px" />
      <el-select v-if="searchOpen" v-model="draft.level" clearable placeholder="默认等级" style="width: 130px">
        <el-option v-for="i in qualityLevelOptions" :key="i" :label="i" :value="i" />
      </el-select>
    </SearchPanel>

    <TableScrollRegion v-show="allowed" class="list-table-scroll" label="质控问题目录表格">
      <el-table data-ctms-table-id="4cab10fb-1" :data="rows" border stripe height="100%" size="small" class="project-display-table" empty-text="暂无问题目录项">
        <el-table-column type="index" label="序号" width="58" align="center" />
        <el-table-column prop="code" label="问题编码" width="130" />
        <el-table-column prop="title" label="问题名称" min-width="200" show-overflow-tooltip />
        <el-table-column prop="category" label="分类" width="130" />
        <el-table-column label="默认等级" width="100" align="center">
          <template #default="s">
            <el-tag v-if="s.row.level" :type="levelType(s.row.level)" effect="plain" size="small">{{ s.row.level }}</el-tag>
            <span v-else>—</span>
          </template>
        </el-table-column>
        <el-table-column prop="description" label="说明" min-width="260" show-overflow-tooltip />
      </el-table>
    </TableScrollRegion>

  </PageFrame>
  <QualityProblemConfigDialog v-if="configVisible" :model-value="true" :available="canEdit" :project-no="workspaceProjectNo" :role="role" :catalog="problemCatalog" @update:model-value="closeConfig" @update-catalog="handleUpdate" />
  </div>
</template>

<style scoped>
.quality-problem-root { height: 100%; min-height: 0; }
@media (max-width: 767px) { .qc-level-summary { flex-wrap: wrap; } }
.qc-note {
  padding: 11px 13px; margin-bottom: 10px; border-radius: 6px;
  background: #f0f6ff; border: 1px solid #d9e8f8; color: #45607d;
  font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body);
}
.qc-level-summary { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; }
.qc-level-chip {
  padding: 4px 10px; border-radius: 4px; font-size: 12px;
  background: #f7f7f8; color: #50505b;
}
.qc-level-chip b { margin-left: 4px; font-size: 13px; }
.qc-level-chip.重大 { background: #f4e4e8; color: #a01838; }
.qc-level-chip.一般 { background: #fbf4e2; color: #d69e00; }
.qc-level-chip.提示 { background: #f4f4f5; color: var(--ctms-text-2); }
.qc-level-total { margin-left: auto; font-size: 12px; color: var(--ctms-text-2); }
</style>
