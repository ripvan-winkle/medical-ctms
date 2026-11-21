<script setup>
import TableRowActions from '../../common/TableRowActions.js'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
/**
 * 检查项字典（稽查检查表）
 *
 * 稽查任务新建时按本字典**自动生成**检查项（按主题，每项带依据）。
 * 这里维护的是**平台级字典**：改完只影响之后新建的稽查任务，
 * 已生成的稽查任务持有的是快照（auditItems），不追溯。
 */
import { computed, reactive, ref, toRef } from 'vue'
import { useRoleListState } from '../../../composables/useRoleListState.js'
import { currentAccount, defaultRolePermissionKeys } from '../../../data/platformManagement.js'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Search, RefreshLeft } from '@element-plus/icons-vue'
import {
  auditChecklist, addAuditItem, saveAuditItem, removeAuditItem, moveAuditItem, moveAuditItemToTopic, resetAuditChecklist
} from '../../../data/qualityManagement.js'
import SearchPanel from '../../common/SearchPanel.vue'
import AuditChecklistItemDialog from '../dialogs/AuditChecklistItemDialog.vue'
import { useWorkspaceProject } from '../../../composables/useWorkspaceProject.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { keepItem } from '../../../composables/useMenuAccess.js'
import { qualityMenuRoles } from '../../../data/sidebarMenus.js'
import { projectRows } from '../../../data/projectManagement.js'
import { hasUniqueMeetingProject } from '../../../utils/meetingScope.js'

const { projectId, projectNo } = useWorkspaceProject()
const { role } = useRoleManagement()
const allowed = computed(() => hasUniqueMeetingProject(projectRows, projectId.value, projectNo.value) && keepItem(role.value, 'quality', { key: 'auditChecklist' }, qualityMenuRoles))
const canEdit = computed(() => allowed.value && (defaultRolePermissionKeys[role.value] || []).includes('quality.auditChecklist.edit'))
const formDialog = ref(null)
const openedProject = ref(''), openedRole = ref(''), dictionarySnapshot = ref('')
let editSnapshot = ''
function uniqueRow(id) { const matches = allRows.value.filter(row => row.id === id); return matches.length === 1 ? matches[0] : null }
function sameRow(row) { const current = uniqueRow(row.id); return !!current && JSON.stringify(current) === JSON.stringify(row) }


const topics = computed(() => auditChecklist.map(g => g.topic))
const allRows = computed(() => auditChecklist.flatMap(g => g.items.map(it => ({ ...it, topic: g.topic }))))
const totalEnabled = computed(() => allRows.value.filter(x => x.enabled !== false).length)

/** 每项在所属主题内的位置，用于上移/下移按钮的边界判断 */
const posMap = computed(() => {
  const m = {}
  for (const g of auditChecklist) {
    g.items.forEach((it, i) => { m[it.id] = { i, len: g.items.length } })
  }
  return m
})

const EMPTY_FILTER = { keyword: '', topic: '' }
const applied = reactive({ ...EMPTY_FILTER })
const draft = reactive({ ...EMPTY_FILTER })
const searchOpen = ref(true)
useRoleListState(role, computed(() => JSON.stringify([currentAccount, projectNo.value, 'quality-audit-checklist'])), {
  ...Object.fromEntries(Object.keys(EMPTY_FILTER).map(key => [`applied.${key}`, toRef(applied, key)])),
  ...Object.fromEntries(Object.keys(EMPTY_FILTER).map(key => [`draft.${key}`, toRef(draft, key)])), searchOpen
})
function applyFilter() { Object.assign(applied, draft) }
function resetFilter() {
  Object.assign(draft, EMPTY_FILTER)
  Object.assign(applied, EMPTY_FILTER)
}

const rows = computed(() => {
  const key = applied.keyword.trim().toLowerCase()
  return allRows.value.filter(x => {
    if (applied.topic && x.topic !== applied.topic) return false
    if (key && ![x.topic, x.item, x.basis].some(v => String(v || '').toLowerCase().includes(key))) return false
    return true
  })
})

const dialogVisible = ref(false)
const editing = ref(null)
const editorCurrent = computed(() => dialogVisible.value && canEdit.value && openedProject.value === projectNo.value && openedRole.value === role.value && dictionarySnapshot.value === JSON.stringify(auditChecklist))
function openAdd() { if (!canEdit.value || dialogVisible.value) return; openedProject.value = projectNo.value; openedRole.value = role.value; dictionarySnapshot.value = JSON.stringify(auditChecklist); editSnapshot = ''; editing.value = null; dialogVisible.value = true }
function openEdit(row) { if (!canEdit.value || dialogVisible.value || !sameRow(row)) return; openedProject.value = projectNo.value; openedRole.value = role.value; dictionarySnapshot.value = JSON.stringify(auditChecklist); editSnapshot = JSON.stringify(row); editing.value = { ...row }; dialogVisible.value = true }

function handleSave(payload) {
  if (!editorCurrent.value || String(payload.id || '') !== String(editing.value?.id || '')) return ElMessage.warning('项目、角色或字典已变化，请恢复原上下文')
  if (payload.id && (!uniqueRow(payload.id) || JSON.stringify(uniqueRow(payload.id)) !== editSnapshot)) return ElMessage.warning('检查项已变化，请重新打开')
  if (!String(payload.item || '').trim()) return ElMessage.warning('请填写检查项')
  if (payload.id) {
    const cur = allRows.value.find(x => x.id === payload.id)
    if (cur && cur.topic !== payload.topic) {
      moveAuditItemToTopic(payload.id, payload.topic, { item: payload.item, basis: payload.basis, enabled: payload.enabled !== false })
    } else {
      saveAuditItem(payload.id, { item: payload.item, basis: payload.basis, enabled: payload.enabled !== false })
    }
    ElMessage.success('检查项已保存')
  } else {
    addAuditItem({ topic: payload.topic, item: payload.item, basis: payload.basis, enabled: payload.enabled !== false })
    ElMessage.success('检查项已新增')
  }
  formDialog.value?.markBaseline()
  dialogVisible.value = false
}

function toggleEnabled(row, val) {
  if (!canEdit.value || !sameRow(row)) return ElMessage.warning('项目、权限或检查项已变化')
  saveAuditItem(row.id, { enabled: val })
  ElMessage.success(`检查项已${val ? '启用' : '停用'}`)
}

function move(row, dir) {
  if (!canEdit.value || !sameRow(row)) return ElMessage.warning('项目、权限或检查项已变化')
  moveAuditItem(row.id, dir)
}

async function remove(row) {
  if (!canEdit.value || !sameRow(row)) return
  const context = { project: projectNo.value, role: role.value }
  try {
    await ElMessageBox.confirm(
      `确认删除检查项「${row.item}」？删除后新建稽查任务将不再生成该项（已生成的任务不受影响）。`,
      '删除检查项',
      { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' }
    )
  } catch { return }
  if (!canEdit.value || projectNo.value !== context.project || role.value !== context.role || !sameRow(row)) return ElMessage.warning('项目、角色或检查项已变化，请重新检查')
  removeAuditItem(row.id)
  ElMessage.success('检查项已删除')
}

async function restoreDefault() {
  if (!canEdit.value) return
  const context = { project: projectNo.value, role: role.value }, snapshot = JSON.stringify(auditChecklist)
  try {
    await ElMessageBox.confirm('恢复默认字典会丢弃当前所有修改（新增 / 编辑 / 停用 / 删除），是否继续？', '恢复默认', { type: 'warning', confirmButtonText: '恢复默认', cancelButtonText: '取消' })
  } catch { return }
  if (!canEdit.value || projectNo.value !== context.project || role.value !== context.role || JSON.stringify(auditChecklist) !== snapshot) return ElMessage.warning('项目、角色或字典已变化，请重新检查')
  resetAuditChecklist()
  ElMessage.success('已恢复默认检查项字典')
}
</script>

<template>
  <PageFrame class="management-table-wrap">
    <PageHeader title="稽查检查表" />
    <el-alert v-if="!allowed" title="当前项目无法确认或无权访问" type="warning" :closable="false" show-icon />
    <el-alert v-if="dialogVisible && !editorCurrent" title="项目、角色或字典已变化，草稿已保留；恢复原上下文后可继续。" type="warning" :closable="false" show-icon><el-button link type="primary" @click="formDialog?.close()">放弃草稿</el-button></el-alert>
    <div v-show="allowed" class="qc-note">
      检查项字典是稽查任务的<b>生成模板</b>：按主题组织，每项带法规 / SOP 依据。
      修改只影响<b>之后新建</b>的稽查任务；已生成的稽查检查表是快照，不追溯。
    </div>

    <div v-show="allowed" class="qc-level-summary">
      <span class="qc-level-chip">主题 <b>{{ topics.length }}</b></span>
      <span class="qc-level-chip">启用检查项 <b>{{ totalEnabled }}</b></span>
      <span class="qc-level-total">字典共 {{ allRows.length }} 项</span>
    </div>

    <div v-show="allowed" class="project-table-toolbar quality-toolbar">
      <div class="project-table-toolbar-left">
        <strong>检查项字典</strong>
        <span>共 {{ rows.length }} 条</span>
      </div>
      <div class="project-table-toolbar-right">
        <el-button v-if="canEdit" :icon="RefreshLeft" @click="restoreDefault">恢复默认</el-button>
        <el-button v-if="canEdit" type="primary" :icon="Plus" @click="openAdd">新增检查项</el-button>
      </div>
    </div>

    <SearchPanel v-show="allowed" v-model:open="searchOpen" @query="applyFilter" @reset="resetFilter">
      <el-input v-model="draft.keyword" clearable placeholder="检查项 / 依据 / 主题" :prefix-icon="Search" style="width: 240px" />
      <el-select v-if="searchOpen" v-model="draft.topic" clearable placeholder="主题" style="width: 170px">
        <el-option v-for="t in topics" :key="t" :label="t" :value="t" />
      </el-select>
    </SearchPanel>

    <TableScrollRegion v-show="allowed" class="list-table-scroll" label="稽查检查项字典">
      <el-table data-ctms-table-id="71b1ca26-1" :data="rows" border stripe height="100%" size="small" class="project-display-table" empty-text="暂无检查项">
        <el-table-column type="index" label="序号" width="52" align="center" />
        <el-table-column prop="topic" label="主题" width="150" show-overflow-tooltip />
        <el-table-column prop="item" label="检查项" width="320" fixed="left" show-overflow-tooltip />
        <el-table-column prop="basis" label="依据（法规 / SOP）" width="200" show-overflow-tooltip />
        <el-table-column label="启用" width="72" align="center" fixed="right">
          <template #default="s">
            <el-switch :model-value="s.row.enabled !== false" :disabled="!canEdit" :aria-label="`启用检查项 ${s.row.item}`" size="small" @change="v => toggleEnabled(s.row, v)" />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="196" fixed="right">
          <template #default="s">
            <template v-if="canEdit"><TableRowActions>
              <el-button type="primary" text   @click="openEdit(s.row)">编辑</el-button>
              <el-button type="primary" text   :disabled="(posMap[s.row.id]?.i ?? 0) <= 0" @click="move(s.row, -1)">上移</el-button>
              <el-button type="primary" text   :disabled="(posMap[s.row.id]?.i ?? 0) >= (posMap[s.row.id]?.len ?? 1) - 1" @click="move(s.row, 1)">下移</el-button>
              <el-button type="primary" text   @click="remove(s.row)">删除</el-button>
            </TableRowActions></template><span v-else>—</span>
          </template>
        </el-table-column>
      </el-table>
    </TableScrollRegion>

    <AuditChecklistItemDialog ref="formDialog" v-model="dialogVisible" :available="editorCurrent" :record="editing" :topics="topics" @save="handleSave" />
  </PageFrame>
</template>

<style scoped>
.qc-note {
  padding: 11px 13px; margin-bottom: 10px; border-radius: 6px;
  background: #f0f6ff; border: 1px solid #d9e8f8; color: #45607d;
  font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body);
}
@media (max-width: 767px) { .qc-level-summary { flex-wrap: wrap; } }
.qc-level-summary { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; }
.qc-level-chip {
  padding: 4px 10px; border-radius: 4px; font-size: 12px;
  background: #f7f7f8; color: #50505b;
}
.qc-level-chip b { margin-left: 4px; font-size: 13px; }
.qc-level-total { margin-left: auto; font-size: 12px; color: var(--ctms-text-2); }
</style>
