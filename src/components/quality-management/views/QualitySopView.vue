<script setup>
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { computed, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { defaultRolePermissionKeys } from '../../../data/platformManagement.js'
import { Plus, Edit, Top, Bottom } from '@element-plus/icons-vue'
import {
  qualitySopTemplates,
  addSopTemplate, saveSopTemplate, copySopTemplate, removeSopTemplate, toggleSopTemplate,
  addSopItem, saveSopItem, removeSopItem, moveSopItem, nextSopItemId
} from '../../../data/qualityManagement.js'
import { useQualityManagement } from '../../../composables/useQualityManagement.js'
import { useWorkspaceProject } from '../../../composables/useWorkspaceProject.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { keepItem } from '../../../composables/useMenuAccess.js'
import { qualityMenuRoles } from '../../../data/sidebarMenus.js'
import { projectRows } from '../../../data/projectManagement.js'
import { hasUniqueMeetingProject } from '../../../utils/meetingScope.js'
import { sopTemplateUsage } from '../../../utils/sopTemplateUsage.js'
import SopTemplateDialog from '../dialogs/SopTemplateDialog.vue'
import SopItemDialog from '../dialogs/SopItemDialog.vue'

/**
 * SOP 与 Checklist —— 模板与检查项的维护入口
 *
 * 这里是质控执行「尺子」的维护台：模板本身可增删改，检查项可逐项维护。
 * 版本纪律：改动检查项会自动递增版本号；被计划/任务引用的模板不可删除，只能停用。
 */
const { records, plans } = useQualityManagement()
const { projectId, projectNo } = useWorkspaceProject()
const { role } = useRoleManagement()
const allowed = computed(() => hasUniqueMeetingProject(projectRows, projectId.value, projectNo.value) && keepItem(role.value, 'quality', { key: 'sop' }, qualityMenuRoles))
const canEdit = computed(() => allowed.value && (defaultRolePermissionKeys[role.value] || []).includes('quality.sop.edit'))
const tplForm = ref(null), itemForm = ref(null)
const openedProject = ref(''), openedRole = ref(''), templateSnapshot = ref(''), itemTemplateId = ref(''), itemSnapshot = ref('')
function checkAccess(current) { if (!current) { ElMessage.warning('项目、角色或模板已变化，请恢复原上下文'); return false } return true }


const activeId = ref(qualitySopTemplates[0]?.id || '')
const active = computed(() =>
  qualitySopTemplates.find(t => t.id === activeId.value) || qualitySopTemplates[0] || null)

/** 引用计数 —— 判断模板改动的影响面 & 能否删除 */
const usageOf = id => sopTemplateUsage(id, records.value, plans.value)

const grouped = computed(() => {
  const map = new Map()
  ;(active.value?.items || []).forEach(it => {
    if (!map.has(it.category)) map.set(it.category, [])
    map.get(it.category).push(it)
  })
  return [...map.entries()].map(([category, items]) => ({ category, items }))
})

/* ---------------- 模板维护 ---------------- */
const tplDialogVisible = ref(false)
const editingTpl = ref(null)
const existedCodes = computed(() => qualitySopTemplates.map(t => t.code))
const tplCurrent = computed(() => tplDialogVisible.value && canEdit.value && openedProject.value === projectNo.value && openedRole.value === role.value && templateSnapshot.value === JSON.stringify(qualitySopTemplates))

function openAddTemplate() {
  if (!canEdit.value || tplDialogVisible.value || itemDialogVisible.value) return
  openedProject.value = projectNo.value; openedRole.value = role.value; templateSnapshot.value = JSON.stringify(qualitySopTemplates)
  editingTpl.value = null
  tplDialogVisible.value = true
}
function openEditTemplate(t) {
  if (!canEdit.value || tplDialogVisible.value || itemDialogVisible.value || !(t || active.value) || !qualitySopTemplates.includes(t || active.value)) return
  openedProject.value = projectNo.value; openedRole.value = role.value; templateSnapshot.value = JSON.stringify(qualitySopTemplates)
  if (t) activeId.value = t.id
  editingTpl.value = t || active.value
  tplDialogVisible.value = true
}

function saveTemplate(payload) {
  if (!checkAccess(tplCurrent.value)) return
  if (qualitySopTemplates.some(t => t.code === payload.code && t.id !== editingTpl.value?.id)) return ElMessage.warning('模板编号已存在')
  if (editingTpl.value && (!qualitySopTemplates.includes(editingTpl.value) || JSON.stringify(qualitySopTemplates) !== templateSnapshot.value)) return ElMessage.warning('模板已变化，请重新打开')
  if (editingTpl.value) {
    saveSopTemplate(editingTpl.value.id, payload)
    ElMessage.success('模板信息已保存')
    tplForm.value?.markBaseline(); tplDialogVisible.value = false
    return
  }
  const t = addSopTemplate(payload)
  activeId.value = t.id
  ElMessage.success(`已新增模板「${t.name}」，请继续添加检查项`)
  tplForm.value?.markBaseline(); tplDialogVisible.value = false
}

function doCopyTemplate(t) {
  if (!canEdit.value || !qualitySopTemplates.includes(t)) return
  const c = copySopTemplate(t.id)
  if (!c) return
  activeId.value = c.id
  ElMessage.success(`已复制为「${c.name}」（版本回到 V1.0，共 ${c.items.length} 个检查项）`)
}

async function doRemoveTemplate(t) {
  if (!canEdit.value || !qualitySopTemplates.includes(t)) return
  const context = projectNo.value, openedAs = role.value, snapshot = JSON.stringify(t)
  const u = usageOf(t.id)
  if (u.tasks || u.plans) {
    ElMessage.warning(`「${t.name}」已被 ${u.plans} 个计划、${u.tasks} 个任务引用，不能删除；如不再使用请改为「停用」`)
    return
  }
  try {
    await ElMessageBox.confirm(
      `确认删除模板「${t.name}」？其 ${(t.items || []).length} 个检查项将一并删除。`,
      '删除确认',
      { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消', closeOnHashChange: false }
    )
  } catch { return }
  const updatedUsage = usageOf(t.id)
  if (!canEdit.value || projectNo.value !== context || role.value !== openedAs || !qualitySopTemplates.includes(t) || JSON.stringify(t) !== snapshot || updatedUsage.tasks || updatedUsage.plans) return ElMessage.warning('项目、角色、模板或引用状态已变化，请重新检查')
  removeSopTemplate(t.id)
  if (activeId.value === t.id) activeId.value = qualitySopTemplates[0]?.id || ''
  ElMessage.success('模板已删除')
}

function doToggleTemplate(t) {
  if (!canEdit.value || !qualitySopTemplates.includes(t)) return
  toggleSopTemplate(t.id)
  ElMessage.success(t.enabled === false
    ? `「${t.name}」已停用 —— 不再出现在新建质控计划/任务的下拉中，已有任务不受影响`
    : `「${t.name}」已启用`)
}

/* ---------------- 检查项维护 ---------------- */
const itemDialogVisible = ref(false)
const editingItem = ref(null)
const itemCurrent = computed(() => itemDialogVisible.value && canEdit.value && openedProject.value === projectNo.value && openedRole.value === role.value && active.value?.id === itemTemplateId.value && JSON.stringify(active.value) === itemSnapshot.value)

const categories = computed(() => [...new Set((active.value?.items || []).map(i => i.category).filter(Boolean))])
const nextItemId = computed(() => (active.value ? nextSopItemId(active.value) : ''))

function openAddItem() {
  if (!canEdit.value || tplDialogVisible.value || itemDialogVisible.value || !active.value) return
  openedProject.value = projectNo.value; openedRole.value = role.value; itemTemplateId.value = active.value.id; itemSnapshot.value = JSON.stringify(active.value)
  editingItem.value = null
  itemDialogVisible.value = true
}
function openEditItem(it) {
  if (!canEdit.value || tplDialogVisible.value || itemDialogVisible.value || !active.value || !active.value.items.includes(it)) return
  openedProject.value = projectNo.value; openedRole.value = role.value; itemTemplateId.value = active.value.id; itemSnapshot.value = JSON.stringify(active.value)
  editingItem.value = it
  itemDialogVisible.value = true
}

function saveItem(payload) {
  const t = active.value
  if (!checkAccess(itemCurrent.value)) return
  if (!t || t.id !== itemTemplateId.value || JSON.stringify(t) !== itemSnapshot.value) return ElMessage.warning('模板已变化，请重新打开')
  if (!editingItem.value && t.items.some(item => item.id === payload.id)) return ElMessage.warning('检查项编号已被使用，请重新打开')
  const before = t.version
  if (editingItem.value) {
    saveSopItem(t.id, editingItem.value.id, { category: payload.category, item: payload.item, required: payload.required })
    ElMessage.success(`检查项已保存，版本 ${before} → ${t.version}`)
  } else {
    addSopItem(t.id, payload)
    ElMessage.success(`已新增检查项 ${payload.id}，版本 ${before} → ${t.version}`)
  }
  itemForm.value?.markBaseline(); itemDialogVisible.value = false
}

function doRemoveItem(it) {
  const t = active.value
  if (!canEdit.value || !t || !t.items.includes(it)) return
  const before = t.version
  if (removeSopItem(t.id, it.id)) {
    ElMessage.success(`已删除检查项 ${it.id}，版本 ${before} → ${t.version}`)
  }
}

function doMoveItem(it, delta) {
  const t = active.value
  if (!canEdit.value || !t || !t.items.includes(it)) return
  const before = t.version
  if (moveSopItem(t.id, it.id, delta)) {
    ElMessage.success(`已调整顺序，版本 ${before} → ${t.version}`)
  } else {
    ElMessage.info('已在当前分组的边界')
  }
}
</script>

<template>
  <PageFrame class="management-table-wrap qc-sop-view">
    <PageHeader title="SOP 模板" />
    <el-alert v-if="!allowed" title="当前项目无法确认或无权访问" type="warning" :closable="false" show-icon />
    <el-alert v-if="tplDialogVisible && !tplCurrent" title="项目、角色或模板已变化，草稿已保留；恢复原上下文后可继续。" type="warning" :closable="false" show-icon><el-button link type="primary" @click="tplForm?.close()">放弃草稿</el-button></el-alert>
    <el-alert v-if="itemDialogVisible && !itemCurrent" title="项目、角色或模板已变化，草稿已保留；恢复原上下文后可继续。" type="warning" :closable="false" show-icon><el-button link type="primary" @click="itemForm?.close()">放弃草稿</el-button></el-alert>
    <div v-show="allowed" class="qc-note">
      SOP 检查表模板<b>在本页维护</b>：模板可新增 / 编辑 / 复制 / 停用 / 删除，检查项可增删改与排序。
      改动检查项会<b>自动递增版本号</b>；已被计划或任务引用的模板<b>不能删除、只能停用</b>。
      质控管理员按模板逐项记录「符合 / 不符合 / 不适用」，不符合项转为质控问题，历史任务保留创建时的模板快照。
    </div>

    <div v-show="allowed" class="qc-sop-layout">
      <aside class="qc-sop-list">
        <div class="qc-sop-list-head">
          <span>检查表模板（{{ qualitySopTemplates.length }}）</span>
          <el-button v-if="canEdit" type="primary" size="small" :icon="Plus" @click="openAddTemplate">新增模板</el-button>
        </div>
        <div
          v-for="t in qualitySopTemplates"
          :key="t.id"
          class="qc-sop-item"
          :class="{ active: t.id === activeId, disabled: t.enabled === false }"
        >
          <el-button text class="qc-sop-select" :aria-pressed="t.id === activeId" @click="activeId = t.id">
          <span class="qc-sop-item-main">
            <b>{{ t.name }}</b>
            <span>{{ t.code }} · {{ t.version }}</span>
          </span>
          <span class="qc-sop-item-meta">
            <el-tag effect="plain" size="small" type="info">{{ t.applicableType }}</el-tag>
            <el-tag v-if="t.enabled === false" effect="plain" size="small" type="danger">已停用</el-tag>
            <span class="qc-sop-usage">
              {{ (t.items || []).length }} 项 · 全项目任务 {{ usageOf(t.id).tasks }} · 计划 {{ usageOf(t.id).plans }}
            </span>
          </span>
          </el-button>
          <div v-if="canEdit" class="qc-sop-item-ops">
            <el-button link type="primary" size="small" @click="openEditTemplate(t)">编辑</el-button>
            <el-button link type="primary" size="small" @click="doCopyTemplate(t)">复制</el-button>
            <el-button link type="warning" size="small" @click="doToggleTemplate(t)">
              {{ t.enabled === false ? '启用' : '停用' }}
            </el-button>
            <el-button link type="danger" size="small" @click="doRemoveTemplate(t)">删除</el-button>
          </div>
        </div>
        <div v-if="!qualitySopTemplates.length" class="qc-sop-list-empty">
          {{ canEdit ? '暂无模板，点「新增模板」开始维护' : '暂无模板' }}
        </div>
      </aside>

      <section v-if="active" class="qc-sop-detail">
        <div class="qc-sop-detail-head">
          <div class="qc-sop-detail-title">
            <strong>{{ active.name }}</strong>
            <span>{{ active.code }} · {{ active.version }} · 适用：{{ active.applicableType }}</span>
          </div>
          <el-tag effect="plain" size="small">{{ (active.items || []).length }} 个检查项</el-tag>
          <div v-if="canEdit" class="qc-sop-detail-ops">
            <el-button size="small" :icon="Edit" @click="openEditTemplate(null)">编辑模板</el-button>
            <el-button size="small" type="primary" :icon="Plus" @click="openAddItem">新增检查项</el-button>
          </div>
        </div>

        <div class="qc-sop-scroll">
          <div v-for="g in grouped" :key="g.category" class="qc-sop-group">
            <div class="qc-sop-group-head">
              <b>{{ g.category }}</b>
              <span>{{ g.items.length }} 项</span>
            </div>
            <div class="qc-sop-rows">
              <div v-for="it in g.items" :key="it.id" class="qc-sop-row">
                <span class="qc-sop-id">{{ it.id }}</span>
                <span class="qc-sop-text">{{ it.item }}</span>
                <el-tag :type="it.required ? 'danger' : 'info'" effect="plain" size="small">
                  {{ it.required ? '必查' : '选查' }}
                </el-tag>
                <div v-if="canEdit" class="qc-sop-row-ops">
                  <el-button link size="small" :icon="Top" title="上移" :aria-label="`上移检查项 ${it.id}`" @click="doMoveItem(it, -1)" />
                  <el-button link size="small" :icon="Bottom" title="下移" :aria-label="`下移检查项 ${it.id}`" @click="doMoveItem(it, 1)" />
                  <el-button link type="primary" size="small" :aria-label="`编辑检查项 ${it.id}`" @click="openEditItem(it)">编辑</el-button>
                  <el-button link type="danger" size="small" :aria-label="`删除检查项 ${it.id}`" @click="doRemoveItem(it)">删除</el-button>
                </div>
              </div>
            </div>
          </div>
          <div v-if="!grouped.length" class="qc-sop-empty">
            {{ canEdit ? '该模板暂无检查项，点右上角「新增检查项」开始维护' : '该模板暂无检查项' }}
          </div>
        </div>
      </section>

      <section v-else class="qc-sop-detail qc-sop-detail-empty">
        <div class="qc-sop-empty">暂无检查表模板</div>
      </section>
    </div>

    <SopTemplateDialog
      ref="tplForm"
      v-model="tplDialogVisible"
      :available="tplCurrent"
      :template="editingTpl"
      :existed-codes="existedCodes"
      @save="saveTemplate"
    />
    <SopItemDialog
      ref="itemForm"
      v-model="itemDialogVisible"
      :available="itemCurrent"
      :item="editingItem"
      :categories="categories"
      :next-id="nextItemId"
      @save="saveItem"
    />
  </PageFrame>
</template>

<style scoped>
.qc-sop-view { display: flex; flex-direction: column; gap: 10px; height: 100%; min-height: 0; }
.qc-note {
  padding: 11px 13px; border-radius: 6px;
  background: #f0f6ff; border: 1px solid #d9e8f8; color: #45607d;
  font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body);
}
.qc-sop-layout { display: grid; grid-template-columns: 320px minmax(0, 1fr); gap: 12px; flex: 1; min-height: 0; }
.qc-sop-list {
  background: #fff; border: 1px solid #e6e6e7; border-radius: 6px;
  overflow: auto; padding: 6px;
}
.qc-sop-list-head {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: 6px 8px 8px; font-size: 12px; color: var(--ctms-text-2);
}
.qc-sop-list-empty { padding: 30px 10px; text-align: center; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); color: var(--ctms-text-2); }
.qc-sop-item {
  width: 100%; display: flex; flex-direction: column; gap: 6px;
  padding: 10px; margin-bottom: 4px; border: 1px solid transparent;
  border-radius: 5px; background: #f7f7f8; cursor: pointer; text-align: left;
  transition: all .15s;
}
.qc-sop-item:hover { background: #f2f6fb; }
.qc-sop-item.active { background: #e2edfe; border-color: #b3d8ff; }
.qc-sop-item.disabled { opacity: .6; }
.qc-sop-select.el-button.is-text { width: 100%; min-width: 0; height: auto; margin: 0; padding: 0; color: inherit; text-align: left; }
.qc-sop-select :deep(> span) { display: flex; flex-direction: column; align-items: flex-start; gap: 6px; width: 100%; white-space: normal; }
.qc-sop-select:focus-visible { outline: 2px solid var(--ctms-primary, #0066f2); outline-offset: 3px; }
.qc-sop-item-main { display: flex; flex-direction: column; gap: 2px; }
.qc-sop-item-main b { font-size: var(--ctms-fs-body); color: #24242d; line-height: var(--ctms-lh-body); }
.qc-sop-item-main span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.qc-sop-item-meta { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; width: 100%; }
.qc-sop-item-meta :deep(.el-tag) { flex: none; }
.qc-sop-usage { margin-left: auto; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); white-space: nowrap; }
.qc-sop-item-ops {
  display: flex; gap: 2px; opacity: .45; transition: opacity .15s;
  border-top: 1px dashed #e8ebf0; padding-top: 6px;
}
.qc-sop-item:hover .qc-sop-item-ops,
.qc-sop-item.active .qc-sop-item-ops { opacity: 1; }
.qc-sop-item-ops :deep(.el-button) { padding: 0 4px; height: 20px; }

.qc-sop-detail { background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; display: flex; flex-direction: column; min-height: 0; }
.qc-sop-detail-empty { align-items: center; justify-content: center; }
.qc-sop-detail-head {
  display: flex; align-items: center; gap: 10px;
  padding: 10px 13px; border-bottom: 1px solid #e6e6e7;
}
.qc-sop-detail-title strong { font-size: var(--ctms-fs-section-title); line-height: 24px; }
.qc-sop-detail-title span { display: block; margin-top: 2px; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.qc-sop-detail-ops { margin-left: auto; display: flex; gap: 8px; }
.qc-sop-scroll { padding: 12px 14px; overflow: auto; flex: 1; min-height: 0; }
.qc-sop-group { margin-bottom: 14px; }
.qc-sop-group-head { display: flex; align-items: baseline; gap: 8px; margin-bottom: 6px; }
.qc-sop-group-head b { font-size: 13px; color: #24242d; }
.qc-sop-group-head span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.qc-sop-rows { display: flex; flex-direction: column; gap: 5px; }
.qc-sop-row {
  display: flex; align-items: center; gap: 10px;
  padding: 7px 10px; border-radius: 4px; background: #f7f7f8; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body);
}
.qc-sop-row:hover { background: #f2f6fb; }
.qc-sop-id {
  flex: none; min-width: 40px; padding: 1px 6px; border-radius: 3px;
  background: #e8f1fb; color: #3a6fa8; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); font-weight: 600; text-align: center;
}
.qc-sop-text { flex: 1; color: #3c4450; }
.qc-sop-row-ops {
  flex: none; display: flex; align-items: center; gap: 2px;
  opacity: .35; transition: opacity .15s;
}
.qc-sop-row:hover .qc-sop-row-ops { opacity: 1; }
.qc-sop-row-ops :deep(.el-button) { padding: 0 4px; height: 20px; }
.qc-sop-empty { padding: 40px; text-align: center; color: var(--ctms-text-2); font-size: 13px; }
@media (max-width: 1024px) {
  .qc-sop-view { overflow: auto; }
  .qc-sop-layout { grid-template-columns: minmax(0, 1fr); flex: none; }
  .qc-sop-list { max-height: 260px; }
  .qc-sop-detail { min-width: 0; min-height: 360px; }
  .qc-sop-detail-head, .qc-sop-detail-ops, .qc-sop-row { flex-wrap: wrap; }
  .qc-sop-detail-ops { margin-left: 0; }
  .qc-sop-text { min-width: 0; overflow-wrap: anywhere; }
  .qc-sop-item-meta { flex-wrap: wrap; }
  .qc-sop-usage { white-space: normal; }
  .qc-sop-row-ops, .qc-sop-item-ops { opacity: 1; }
}
</style>
