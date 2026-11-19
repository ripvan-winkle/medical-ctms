<script setup>
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import PaginationScrollRegion from '../../common/PaginationScrollRegion.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
/**
 * 文档权限配置
 *
 * 逐个文件/目录配置三种权限（数据 / 文件 / 管理），每类可选「角色」与「人员」。
 * 未单独配置的节点**继承最近一级已配置的上级目录**；显式「沿用上级」= 删除本节点配置。
 */
import { computed, reactive, ref, toRef, watch } from 'vue'
import { useRoleListState } from '../../../composables/useRoleListState.js'
import { currentAccount, defaultRolePermissionKeys } from '../../../data/platformManagement.js'
import { useRoute, useRouter } from 'vue-router'
import { useWorkspaceProject } from '../../../composables/useWorkspaceProject.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { keepItem } from '../../../composables/useMenuAccess.js'
import { documentMenuRoles } from '../../../data/sidebarMenus.js'
import { projectRows } from '../../../data/projectManagement.js'
import { hasUniqueMeetingProject } from '../../../utils/meetingScope.js'
import { documentPermissionNodeIndex } from '../../../utils/documentPermissionNodes.js'
import { ElMessage } from 'element-plus'
import { Search } from '@element-plus/icons-vue'
import { documentLibrary } from '../../../data/documentManagement.js'
import {
  DOC_PERM_TYPES, documentPermissions, docPermUsers,
  saveDocPermission, clearDocPermission
} from '../../../data/documentPermissions.js'
import SearchPanel from '../../common/SearchPanel.vue'
import { useListPagination } from '../../../composables/useListPagination.js'
import DocumentPermissionDialog from '../dialogs/DocumentPermissionDialog.vue'

/* ---------- 把文档树拍平（带 parentId，用于继承） ---------- */
const nodeIndex = computed(() => documentPermissionNodeIndex(documentLibrary))

/** 取某节点的**生效**权限：自身配置 → 最近一级已配置的上级 → 无 */
function resolvePerm(row) {
  const own = documentPermissions[row.id]
  if (own) return { perm: own, source: 'own', from: '' }
  let cur = row.parentId ? nodeIndex.value[row.parentId] : null
  while (cur) {
    const p = documentPermissions[cur.id]
    if (p) return { perm: p, source: 'inherit', from: cur.name }
    cur = cur.parentId ? nodeIndex.value[cur.parentId] : null
  }
  return { perm: null, source: 'none', from: '' }
}

const allRows = computed(() => Object.values(nodeIndex.value).map(row => {
  const r = resolvePerm(row)
  const summary = {}
  for (const t of DOC_PERM_TYPES) {
    const p = r.perm?.[t.key]
    const roles = p?.roles || []
    const users = p?.users || []
    summary[t.key] = { roles, users, count: roles.length + users.length }
  }
  return { ...row, permSource: r.source, permFrom: r.from, permSummary: summary }
}))

const stats = computed(() => ({
  files: allRows.value.filter(x => x.nodeType === 'file').length,
  folders: allRows.value.filter(x => x.nodeType === 'folder').length,
  own: allRows.value.filter(x => x.permSource === 'own').length
}))

/* ---------- 筛选 ---------- */
const EMPTY_FILTER = { keyword: '', nodeType: '' }
const applied = reactive({ ...EMPTY_FILTER })
const draft = reactive({ ...EMPTY_FILTER })
const searchOpen = ref(true)
function applyFilter() { Object.assign(applied, draft) }
function resetFilter() {
  Object.assign(draft, EMPTY_FILTER)
  Object.assign(applied, EMPTY_FILTER)
}

const rows = computed(() => {
  const key = applied.keyword.trim().toLowerCase()
  return allRows.value.filter(x => {
    if (applied.nodeType && x.nodeType !== applied.nodeType) return false
    if (key && ![x.name, x.path, x.projectNo].some(v => String(v || '').toLowerCase().includes(key))) return false
    return true
  })
})
const { currentPage, pageSize, pagedRows } = useListPagination(rows)

/* ---------- 配置弹窗 ---------- */
const route = useRoute(), router = useRouter()
const { projectId, projectNo } = useWorkspaceProject()
const { role } = useRoleManagement()
useRoleListState(role, computed(() => JSON.stringify([currentAccount, projectNo.value, 'document-permission'])), {
  ...Object.fromEntries(Object.keys(EMPTY_FILTER).map(key => [`applied.${key}`, toRef(applied, key)])),
  ...Object.fromEntries(Object.keys(EMPTY_FILTER).map(key => [`draft.${key}`, toRef(draft, key)])), searchOpen, currentPage, pageSize
}, computed(() => rows.value.length))
const allowed = computed(() => hasUniqueMeetingProject(projectRows, projectId.value, projectNo.value) && keepItem(role.value, 'document', { key: 'permission' }, documentMenuRoles))
const canEdit = computed(() => allowed.value && (defaultRolePermissionKeys[role.value] || []).includes('document.permission.edit'))
const dialogVisible = computed(() => route.query.detail === 'document-permission-edit')
const recordKey = computed(() => String(route.query.record || ''))
const editing = computed(() => allowed.value ? nodeIndex.value[recordKey.value] || null : null)
const ownPerm = computed(() => editing.value ? documentPermissions[editing.value.id] || null : null)
const inheritedPerm = computed(() => {
  let cur = editing.value?.parentId ? nodeIndex.value[editing.value.parentId] : null
  while (cur) {
    if (documentPermissions[cur.id]) return { perm: documentPermissions[cur.id], from: cur.name }
    cur = cur.parentId ? nodeIndex.value[cur.parentId] : null
  }
  return null
})
const formRef = ref(null), openedProject = ref(''), openedRole = ref(''), snapshot = ref('')
let initializedKey = ''
function currentSnapshot() { return JSON.stringify({ node: editing.value, own: ownPerm.value, inherited: inheritedPerm.value }) }
watch([dialogVisible, recordKey, projectId, allowed, () => !!editing.value], ([open]) => {
  if (!open) { initializedKey = ''; return }
  if (!editing.value) return
  const key = JSON.stringify([projectId.value, recordKey.value])
  if (initializedKey === key) return
  initializedKey = key; openedProject.value = projectNo.value; openedRole.value = role.value; snapshot.value = currentSnapshot()
}, { immediate: true })
const formEditable = computed(() => !!editing.value && canEdit.value && role.value === openedRole.value && projectNo.value === openedProject.value && currentSnapshot() === snapshot.value)
function openConfig(row) {
  if (!allowed.value || !nodeIndex.value[row.id]) return
  router.push({ query: { ...route.query, detail: 'document-permission-edit', record: row.id } })
}
function closeConfig() { const { detail, record, tab, mode, ...query } = route.query; router.replace({ query }) }
function handleSave(payload) {
  if (!formEditable.value) return ElMessage.warning('项目、权限或节点配置已变化，请重新打开')
  if (payload.inherit) { clearDocPermission(editing.value.id); ElMessage.success('已改为沿用上级权限') }
  else { saveDocPermission(editing.value.id, payload.perm); ElMessage.success('文档权限已保存') }
  formRef.value?.markBaseline()
  closeConfig()
}

/* ---------- 展示辅助 ---------- */
function permNames(p) {
  if (!p || !p.count) return '未授权任何人'
  const roles = (p.roles || []).map(r => `角色：${r}`)
  const users = (p.users || []).map(a => {
    const u = docPermUsers.find(x => x.value === a)
    return `人员：${u ? u.label : a}`
  })
  return [...roles, ...users].join('、')
}
function sourceText(row) {
  if (row.permSource === 'own') return '本节点'
  if (row.permSource === 'inherit') return '继承'
  return '未配置'
}
</script>

<template>
  <div class="document-permission-root">
  <PageFrame v-show="!dialogVisible" class="management-table-wrap">
    <PageHeader title="文档权限" />
    <el-alert v-if="!allowed" title="当前项目无法确认或无权访问" type="warning" :closable="false" show-icon />
    <div v-show="allowed" class="qc-note">
      文档权限按<b>文件 / 目录</b>逐个配置，分三类：<b>数据权限</b>（看元数据与摘要）、
      <b>文件权限</b>（预览 / 下载原始文件）、<b>管理权限</b>（上传 / 编辑 / 移动 / 删除 / 归档）。
      未单独配置的节点默认<b>继承最近一级已配置的上级目录</b>。
    </div>

    <div v-show="allowed" class="qc-level-summary">
      <span class="qc-level-chip">文件 <b>{{ stats.files }}</b></span>
      <span class="qc-level-chip">目录 <b>{{ stats.folders }}</b></span>
      <span class="qc-level-chip">已单独配置 <b>{{ stats.own }}</b></span>
      <span class="qc-level-total">共 {{ rows.length }} 个节点</span>
    </div>

    <div v-show="allowed" class="project-table-toolbar quality-toolbar">
      <div class="project-table-toolbar-left">
        <strong>文档权限</strong>
        <span>共 {{ rows.length }} 个节点</span>
      </div>
    </div>

    <SearchPanel v-show="allowed" v-model:open="searchOpen" @query="applyFilter" @reset="resetFilter">
      <el-input v-model="draft.keyword" clearable placeholder="文件 / 目录 / 项目" :prefix-icon="Search" style="width: 240px" />
      <el-select v-if="searchOpen" v-model="draft.nodeType" clearable placeholder="类型" style="width: 120px">
        <el-option label="目录" value="folder" />
        <el-option label="文件" value="file" />
      </el-select>
    </SearchPanel>

    <TableScrollRegion v-show="allowed" class="list-table-scroll" label="文档权限节点">
      <el-table data-ctms-table-id="077d6dc7-1" :data="pagedRows" border stripe height="100%" size="small" class="project-display-table" empty-text="没有匹配的文档节点">
        <el-table-column type="index" label="序号" width="52" align="center" />
        <el-table-column label="名称" width="220" fixed="left" show-overflow-tooltip>
          <template #default="s">
            <el-tag size="small" effect="plain" :type="s.row.nodeType === 'folder' ? 'warning' : 'info'" style="margin-right:6px">{{ s.row.nodeType === 'folder' ? '目录' : '文件' }}</el-tag>
            {{ s.row.name }}
          </template>
        </el-table-column>
        <el-table-column prop="projectNo" label="所属项目" width="130" fixed="left" />
        <el-table-column prop="path" label="路径" min-width="240" show-overflow-tooltip />

        <el-table-column v-for="t in DOC_PERM_TYPES" :key="t.key" :label="t.label" width="116" align="center">
          <template #default="s">
            <el-tooltip :content="permNames(s.row.permSummary[t.key])" placement="top" :show-after="150">
              <div class="dp-cell" :class="{ empty: !s.row.permSummary[t.key].count }">
                <b>{{ s.row.permSummary[t.key].count }}</b>
                <span>{{ sourceText(s.row) }}</span>
              </div>
            </el-tooltip>
          </template>
        </el-table-column>

        <el-table-column label="操作" width="84" fixed="right">
          <template #default="s">
            <el-button type="primary" text   :aria-label="`${canEdit ? '配置' : '查看'}权限 ${s.row.name}`" @click="openConfig(s.row)">{{ canEdit ? '配置' : '查看' }}</el-button>
          </template>
        </el-table-column>
      </el-table>
    </TableScrollRegion>

    <PaginationScrollRegion v-show="allowed" label="文档权限">
      <el-pagination v-model:current-page="currentPage" v-model:page-size="pageSize" :page-sizes="[10, 20, 50, 100]" :total="rows.length" layout="total, sizes, prev, pager, next, jumper" small background />
    </PaginationScrollRegion>

  </PageFrame>
    <DocumentPermissionDialog v-if="dialogVisible" :key="`${projectId}:${recordKey}`" ref="formRef" :model-value="true" :available="!!editing" :editable="formEditable" :node="editing" :own="ownPerm" :inherited="inheritedPerm" @update:model-value="closeConfig" @save="handleSave" />
  </div>
</template>

<style scoped>
.document-permission-root { height: 100%; min-height: 0; }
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
.qc-level-total { margin-left: auto; font-size: 12px; color: var(--ctms-text-2); }
.dp-cell { display: inline-flex; flex-direction: column; align-items: center; line-height: 1.2; cursor: default; }
.dp-cell b { font-size: 13px; color: #1a5fb4; }
.dp-cell span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.dp-cell.empty b { color: #c0c4cc; }
</style>
