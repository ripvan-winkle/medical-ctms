<script setup>
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { computed, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { keepItem } from '../../../composables/useMenuAccess.js'
import { projectRows } from '../../../data/projectManagement.js'
import { hasUniqueMeetingProject } from '../../../utils/meetingScope.js'
import { findUniqueRecord } from '../../../utils/uniqueRecord.js'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Edit, Delete, FolderAdd, DocumentAdd } from '@element-plus/icons-vue'
import { drugDictionary } from '../../../data/drugManagement.js'
import {
  packagingSpecs, unitOptions, specsOfDrug, specText, flattenLayers, hasInner,
  canEditSpec, lockReason, addRootLayer, addInnerLayer, removeLayer, setLayer,
  saveSpec, submitSpec, createSpecDraft, commitSpecDraft
} from '../../../data/drugPackaging.js'
import { useWorkspaceProject } from '../../../composables/useWorkspaceProject.js'
// 备案与提交都要写模块级审计留痕
import { logDrugAudit } from '../../../data/drugAudit.js'

const { projectId, projectNo } = useWorkspaceProject()
const { role } = useRoleManagement()
const allowed = computed(() => hasUniqueMeetingProject(projectRows, projectId.value, projectNo.value) && keepItem(role.value, 'drug', { key: 'packaging' }))
const route = useRoute(), router = useRouter()

const drugId = ref('DD-001')
const editing = ref(null)
const editorOpen = computed(() => route.query.detail === 'drug-packaging-edit')
const recordKey = computed(() => String(route.query.record || ''))
const source = computed(() => recordKey.value === 'new' ? null : findUniqueRecord(packagingSpecs, recordKey.value))
const editorAvailable = computed(() => allowed.value && (recordKey.value === 'new' ? !!createSpecDraft(String(route.query.packDrug || '')) : !!source.value))
const openedProject = ref(''), openedRole = ref(''), originalSnapshot = ref('')
const newUnit = ref('')
const { markBaseline } = useFormLeaveGuard(() => ({ spec: editing.value, newUnit: newUnit.value }), () => editorOpen.value, () => {})
function closeEditor() { const { detail, record, mode, tab, packDrug, ...query } = route.query; router.replace({ query }) }

const drugOptions = computed(() => drugDictionary
  .filter(d => d.status === '启用')
  .map(d => ({ value: d.id, label: `${d.genericName} · ${d.spec} · ${d.drugType}` })))

const rows = computed(() => allowed.value ? specsOfDrug(drugId.value) : [])

const kpis = computed(() => {
  const list = allowed.value ? packagingSpecs : []
  return [
    { label: '包装规格', value: list.length, unit: '条' },
    { label: '已备案', value: list.filter(s => s.status === '已备案').length, unit: '条' },
    { label: '待审核', value: list.filter(s => s.status === '待审核').length, unit: '条', warn: true },
    { label: '已入库（锁定）', value: list.filter(s => s.inStock).length, unit: '条' }
  ]
})

const statusTag = s => (s === '已备案' ? 'success' : s === '待审核' ? 'warning' : s === '已驳回' ? 'danger' : 'info')

/** 当前编辑对象的层级行（带缩进深度） */
const layers = computed(() => (editing.value ? flattenLayers(editing.value) : []))
const editable = computed(() => canEditSpec(editing.value))
const locked = computed(() => lockReason(editing.value))

function openEditor(spec) {
  if (!allowed.value || !packagingSpecs.includes(spec)) return
  router.push({ query: { ...route.query, detail: 'drug-packaging-edit', record: String(spec.id) } })
}
function openCreate() {
  if (!allowed.value || !createSpecDraft(drugId.value)) return ElMessage.warning('当前项目不可用或请选择启用的药品')
  router.push({ query: { ...route.query, detail: 'drug-packaging-edit', record: 'new', packDrug: drugId.value } })
}
const loadedEditor = ref('')
const openedSource = shallowRef(null)
const editorCurrent = computed(() => editorAvailable.value && !!loadedEditor.value && openedProject.value === projectNo.value && openedRole.value === role.value && (recordKey.value === 'new' ? editing.value?.drugId === String(route.query.packDrug || '') : source.value === openedSource.value && JSON.stringify(source.value) === originalSnapshot.value))
watch([editorOpen, recordKey, projectId, editorAvailable], ([open, record, id]) => {
  if (!open) { loadedEditor.value = ''; return }
  const key = JSON.stringify([id, record])
  if (!editorAvailable.value || loadedEditor.value === key) return
  loadedEditor.value = key
  openedProject.value = projectNo.value
  openedRole.value = role.value
  openedSource.value = source.value
  originalSnapshot.value = source.value ? JSON.stringify(source.value) : ''
  editing.value = source.value ? JSON.parse(JSON.stringify(source.value)) : createSpecDraft(String(route.query.packDrug || ''))
  newUnit.value = ''
  markBaseline()
}, { immediate: true })

function onAddRoot() {
  if (!addRootLayer(editing.value)) return ElMessage.warning(locked.value)
}

function onAddInner(layer) {
  if (!addInnerLayer(editing.value, layer.id)) return ElMessage.warning(locked.value)
}

/** 删除：有内包装时按手册让用户二选一 */
async function onRemove(layer) {
  const draft = editing.value, context = openedProject.value
  if (!editable.value) return ElMessage.warning(locked.value)
  if (!hasInner(editing.value, layer.id)) {
    removeLayer(editing.value, layer.id, 'cascade')
    return
  }
  try {
    const action = await ElMessageBox({
      title: '该包装还有内包装',
      message: '请选择删除方式：\n「仅删除该条」——内包装不删，直接挂靠被删包装的上一级；\n「删除该条及后续内包装」——连同下游全部删除。',
      showCancelButton: true,
      distinguishCancelAndClose: true,
      confirmButtonText: '删除该条及后续内包装',
      cancelButtonText: '仅删除该条',
      type: 'warning'
    })
    if (action === 'confirm' && editorOpen.value && editorCurrent.value && projectNo.value === context && editing.value === draft) removeLayer(draft, layer.id, 'cascade')
  } catch (action) {
    // 点「仅删除该条」走 cancel 分支；点右上角关闭（close）则不删
    if (action === 'cancel' && editorOpen.value && editorCurrent.value && projectNo.value === context && editing.value === draft) removeLayer(draft, layer.id, 'only')
  }
}

function commit(mode) {
  if (!editorCurrent.value || !editing.value) return ElMessage.warning('项目、角色或规格已变化，草稿已保留')
  const draft = editing.value
  if (!(mode === 'save' ? saveSpec(draft) : submitSpec(draft))) return ElMessage.warning('请先设置包装层级或检查规格是否锁定')
  const saved = commitSpecDraft(draft, recordKey.value === 'new' ? '' : recordKey.value, originalSnapshot.value)
  if (!saved) return ElMessage.warning('药品或共享规格已变化，请返回后重新打开')
  logDrugAudit({ projectNo: projectNo.value, action: '包装规格备案', target: `${saved.drugName} ${saved.drugSpec} / ${saved.id}`, detail: `${mode === 'save' ? '保存' : '提交审核'}共享包装规格「${specText(saved)}」`, operator: '药品管理员', role: '药品管理员' })
  markBaseline()
  ElMessage.success(mode === 'save' ? '已保存并备案' : '已提交审核')
  closeEditor()
}
function onSave() { commit('save') }
function onSubmit() { commit('submit') }

function addUnit() {
  if (!editorOpen.value || !editorCurrent.value) return ElMessage.warning('项目、角色或规格已变化，草稿已保留')
  const u = newUnit.value.trim()
  if (!u) return
  if (unitOptions.includes(u)) return ElMessage.warning(`单位「${u}」已存在`)
  unitOptions.push(u)
  newUnit.value = ''
  ElMessage.success(`已添加单位「${u}」`)
}
</script>

<template>
  <div class="packaging-root">
  <div v-show="!editorOpen" class="startup-page">
    <el-alert :type="allowed ? 'info' : 'warning'" :title="allowed ? '包装规格和单位为共享字典配置，保存后会影响使用该规格的项目。' : '当前项目无法确认或无权访问。'" :closable="false" show-icon />
    <div class="page-header">
      <div class="page-title">
        <span class="breadcrumb"><span>药品管理</span><span class="sep">/</span><span class="current">包装规格备案</span></span>
        <h2>包装规格备案</h2>
        <p class="page-desc">按「外包装 → 内包装」逐层定义药品包装规格，系统自动生成规格描述；已入库的规格不可修改或删除</p>
      </div>
      <div class="page-actions">
        <el-button type="primary" @click="openCreate"><el-icon><Plus /></el-icon>新增包装规格</el-button>
      </div>
    </div>

    <div class="st-kpis">
      <div v-for="k in kpis" :key="k.label" class="st-kpi" :class="{ warn: k.warn }">
        <span>{{ k.label }}</span><b>{{ k.value }}<em>{{ k.unit }}</em></b>
      </div>
    </div>

    <div class="file-section">
      <div class="section-header">
        <span class="section-title">包装规格</span>
        <el-select v-model="drugId" filterable style="width:300px" placeholder="选择药品">
          <el-option v-for="d in drugOptions" :key="d.value" :label="d.label" :value="d.value" />
        </el-select>
      </div>
      <TableScrollRegion label="包装规格">
      <el-table data-ctms-table-id="27184bab-1" :data="rows" border stripe size="small" class="project-display-table">
        <el-table-column prop="id" label="规格编号" width="130" />
        <el-table-column prop="drugName" label="药品" width="110" />
        <el-table-column prop="drugSpec" label="药品规格" width="110" />
        <el-table-column label="包装规格描述" min-width="240">
          <template #default="scope"><b class="pk-spec">{{ specText(scope.row) }}</b></template>
        </el-table-column>
        <el-table-column label="层级数" width="90" align="center">
          <template #default="scope">{{ scope.row.layers.length }}</template>
        </el-table-column>
        <el-table-column label="备案状态" width="100" align="center">
          <template #default="scope">
            <el-tag :type="statusTag(scope.row.status)" effect="plain" size="small">{{ scope.row.status }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="入库" width="80" align="center">
          <template #default="scope">
            <el-tag :type="scope.row.inStock ? 'warning' : 'info'" effect="plain" size="small">{{ scope.row.inStock ? '已入库' : '未入库' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="submittedAt" label="提交日期" width="110" align="center">
          <template #default="scope">{{ scope.row.submittedAt || '—' }}</template>
        </el-table-column>
        <el-table-column label="操作" width="100" align="center" fixed="right">
          <template #default="scope">
            <el-button type="primary" text   size="small" @click="openEditor(scope.row)">编辑</el-button>
          </template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>
    </div>

    </div>
    <section v-if="editorOpen" class="packaging-editor">
      <header><el-button link type="primary" @click="closeEditor">← 返回包装规格</el-button><h1>包装规格</h1></header>
      <template v-if="editorCurrent && editing">
        <div class="pk-head">
          <div>
            <strong>{{ editing.drugName }} <em>{{ editing.drugSpec }}</em></strong>
            <span>规格编号 {{ editing.id || '保存后生成' }}</span>
          </div>
          <el-tag :type="statusTag(editing.status)" effect="plain" size="small">{{ editing.status }}</el-tag>
        </div>

        <div v-if="locked" class="pk-lock">{{ locked }}</div>

        <div class="pk-block-title">共享单位（添加后立即生效）</div>
        <div class="pk-units">
          <el-tag v-for="u in unitOptions" :key="u" effect="plain" size="small" class="pk-unit">{{ u }}</el-tag>
          <el-input v-model="newUnit" size="small" placeholder="新单位" style="width:110px" @keyup.enter="addUnit" />
          <el-button size="small" :icon="Plus" @click="addUnit">添加</el-button>
        </div>

        <div class="pk-block-title">
          包装层级
          <el-button v-if="editable" size="small" type="primary" plain :icon="FolderAdd" class="pk-addroot" @click="onAddRoot">新增外包装</el-button>
        </div>

        <div v-if="!layers.length" class="pk-empty">尚未设置包装层级。点击「新增外包装」开始，最外层是贴有药品编号的那层。</div>

        <div v-for="(l, i) in layers" :key="l.id" class="pk-layer" :style="{ paddingLeft: Math.min(l.depth * 22, 88) + 'px' }">
          <span class="pk-depth">{{ l.depth === 0 ? '外包装' : '内包装 ' + l.depth }}</span>
          <el-select :model-value="l.unit" :aria-label="`第 ${i + 1} 项包装单位`" size="small" style="width:100px" :disabled="!editable"
                     @update:model-value="v => setLayer(editing, l.id, { unit: v })">
            <el-option v-for="u in unitOptions" :key="u" :label="u" :value="u" />
          </el-select>
          <span class="pk-x">×</span>
          <el-input-number :model-value="l.qty" :aria-label="`第 ${i + 1} 项包装数量`" size="small" :min="1" :max="9999" controls-position="right"
                           style="width:110px" :disabled="!editable"
                           @update:model-value="v => setLayer(editing, l.id, { qty: v })" />
          <el-button v-if="editable" link type="primary" size="small" :icon="DocumentAdd" :aria-label="`为第 ${i + 1} 项包装添加内包装`" @click="onAddInner(l)">加内包装</el-button>
          <el-button v-if="editable" link type="danger" size="small" :icon="Delete" :aria-label="`删除第 ${i + 1} 项包装`" @click="onRemove(l)">删除</el-button>
        </div>

        <div class="pk-block-title">规格描述（自动生成）</div>
        <div class="pk-desc">{{ specText(editing) }}</div>
        <div class="pk-note">请留意单位顺序是否正确 —— 描述按「外 → 内」逐层拼接。</div>
      </template>
      <div class="packaging-actions">
        <el-button @click="closeEditor">返回</el-button>
        <el-button v-if="editorCurrent && editable" @click="onSave">保存（即备案）</el-button>
        <el-button v-if="editorCurrent && editable" type="primary" @click="onSubmit">提交审核</el-button>
      </div>
      <el-empty v-if="!editorCurrent" :description="loadedEditor ? '项目、角色或规格已变化，草稿已保留；恢复原上下文后可继续。' : '规格不存在或编号不唯一，或当前项目无法确认或无权访问'" />
    </section>
  </div>
</template>

<style scoped>
.packaging-root { height: 100%; min-height: 0; }
.packaging-editor { height: 100%; overflow: auto; padding: 20px 24px; background: var(--ctms-page-bg); }
.packaging-editor h1 { margin: 8px 0 18px; font-size: 24px; color: var(--ctms-text-1); }
.packaging-actions { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 8px; margin-top: 16px; }
@media (max-width: 767px) { .packaging-editor { padding: 12px; } .pk-layer { flex-wrap: wrap; } .st-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.startup-page { display: flex; flex-direction: column; gap: 16px; padding: 16px; min-height: 100%; }
.page-header { display: flex; align-items: flex-start; justify-content: space-between; background: #fff; border-radius: 8px; padding: 20px 24px; box-shadow: 0 1px 4px rgba(0,0,0,0.06); }
.breadcrumb { display: flex; align-items: center; gap: 6px; font-size: 13px; color: #898C95; margin-bottom: 6px; }
.breadcrumb .sep { color: #b4b7be; }
.breadcrumb .current { color: #0066f2; }
.page-title h2 { font-size: var(--ctms-fs-page-title); font-weight: 600; margin: 0 0 4px; color: var(--ctms-text-1); }
.page-desc { font-size: 13px; color: #898C95; margin: 0; }
.page-actions { display: flex; gap: 10px; }
.file-section { background: #fff; border-radius: 8px; padding: 16px 20px; box-shadow: 0 1px 4px rgba(0,0,0,0.06); }
.section-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
.section-title { font-size: var(--ctms-fs-section-title); font-weight: 600; color: var(--ctms-text-1); }

.st-kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
.st-kpi { background: #fff; border-radius: 8px; padding: 14px 18px; box-shadow: 0 1px 4px rgba(0,0,0,0.06); }
.st-kpi.warn b { color: var(--ctms-warning); }
.st-kpi span { font-size: 12px; color: #898C95; }
.st-kpi b { display: block; margin-top: 6px; font-size: 22px; color: #24242d; }
.st-kpi b em { font-style: normal; font-size: 12px; color: #898C95; margin-left: 3px; font-weight: 400; }

.pk-spec { color: #0066f2; font-weight: 600; }
.pk-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding-bottom: 14px; border-bottom: 1px solid #e6e6e7; }
.pk-head strong { font-size: 15px; color: #24242d; }
.pk-head strong em { font-style: normal; font-size: 12px; color: #898C95; margin-left: 6px; }
.pk-head span { display: block; font-size: 12px; color: #898C95; margin-top: 3px; }
.pk-lock { margin-top: 12px; padding: 10px 12px; border-radius: 6px; background: #fbf4e2; color: #8a6a00; font-size: 12px; }
.pk-block-title { display: flex; align-items: center; gap: 10px; font-size: 13px; font-weight: 600; color: #24242d; margin: 18px 0 10px; }
.pk-addroot { margin-left: auto; }
.pk-units { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.pk-unit { margin: 0; }
.pk-empty { padding: 18px; text-align: center; color: #898C95; font-size: 12.5px; background: #f7f7f8; border-radius: 6px; }
.pk-layer { display: flex; align-items: center; gap: 8px; padding: 7px 0; border-bottom: 1px dashed #f0f2f5; }
.pk-depth { width: 78px; font-size: 12px; color: #8a929c; flex-shrink: 0; }
.pk-x { color: #b3bac2; }
.pk-desc { padding: 12px 14px; border-radius: 6px; background: #e8f1fe; color: #002a9e; font-size: 14px; font-weight: 600; }
.pk-note { margin-top: 8px; font-size: 12px; color: #898C95; }

@media (max-width: 1280px) { .st-kpis { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 767px) { .st-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
