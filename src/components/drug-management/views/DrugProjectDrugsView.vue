<script setup>
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { computed, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { keepItem } from '../../../composables/useMenuAccess.js'
import { projectRows } from '../../../data/projectManagement.js'
import { hasUniqueMeetingProject } from '../../../utils/meetingScope.js'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
import { findProjectDrug, projectDrugDraftError, updateProjectDrug, toggleProjectDrugStatus } from '../../../utils/projectDrugScope.js'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Delete, Edit, Goods } from '@element-plus/icons-vue'
import {
  projectDrugRows, drugMasterList, nextProjectDrugId, drugInventoryRows
} from '../../../data/drugManagement.js'
import { useWorkspaceProject } from '../../../composables/useWorkspaceProject.js'
import { logDrugAudit } from '../../../data/drugAudit.js'

const { currentProject, projectId, projectNo } = useWorkspaceProject()
const { role } = useRoleManagement()
const allowed = computed(() => hasUniqueMeetingProject(projectRows, projectId.value, projectNo.value) && keepItem(role.value, 'drug', { key: 'trialdrugs' }))
const route = useRoute(), router = useRouter()

const masters = computed(() => drugMasterList())

/** 当前项目的试验用药品（联表字典基础信息） */
const rows = computed(() => projectDrugRows
  .filter(p => allowed.value && p.projectNo === projectNo.value)
  .map(p => {
    const m = masters.value.find(x => x.masterId === p.masterId)
    return {
      ...p,
      genericName: m?.base.genericName || p.masterId,
      englishName: m?.base.englishName || '',
      brandName: m?.base.brandName || '',
      drugType: m?.base.drugType || '',
      dosageForm: m?.base.dosageForm || '',
      storageTemp: m?.base.storageTemp || '',
      manufacturer: m?.base.manufacturer || '',
      specCount: m?.specs.length || 0
    }
  })
)

const kpis = computed(() => {
  const list = rows.value
  return [
    { label: '已配置药品', value: list.length, unit: '种' },
    { label: '启用', value: list.filter(r => r.status === '启用').length, unit: '种' },
    { label: '停用', value: list.filter(r => r.status === '停用').length, unit: '种' },
    { label: '涉及规格', value: list.reduce((s, r) => s + (r.useSpecs?.length || 0), 0), unit: '个' }
  ]
})

const roleOptions = ['试验药', '对照药', '安慰剂', '联合用药', '救助用药', '其他']
const blindOptions = ['是', '否']

const roleTag = r => (r === '试验药' ? 'danger' : r === '对照药' ? 'warning' : r === '安慰剂' ? 'info' : 'success')
const statusTag = s => (s === '启用' ? 'success' : 'info')

// ---- 新增 / 编辑 弹窗 ----
const editorOpen = computed(() => route.query.detail === 'project-drug-edit')
const recordKey = computed(() => String(route.query.record || ''))
const editing = computed(() => recordKey.value === 'new' ? null : findProjectDrug(projectDrugRows, projectNo.value, recordKey.value, allowed.value))
const editorAvailable = computed(() => allowed.value && (recordKey.value === 'new' || !!editing.value))
const openedProject = ref(''), openedRole = ref(''), originalSnapshot = ref('')
const form = ref({ masterId: '', role: '试验药', isBlinded: '否', useSpecs: [], usageNote: '' })
const { markBaseline } = useFormLeaveGuard(() => form.value, () => editorOpen.value, () => {})
function closeEditor() { const { detail, record, mode, tab, ...query } = route.query; router.replace({ query }) }

/** 尚未分配给本项目的字典药品 */
const availableMasters = computed(() => {
  const used = new Set(projectDrugRows.filter(p => p.projectNo === projectNo.value).map(p => p.masterId))
  return masters.value.filter(m => !used.has(m.masterId))
})

/** 当前所选药品的规格（用于「使用规格」多选） */
const specOptions = computed(() => {
  const m = masters.value.find(x => x.masterId === form.value.masterId)
  return m ? m.specs.map(s => s.spec) : []
})

/** 当前所选药品的基础信息预览 */
const selectedBase = computed(() => masters.value.find(x => x.masterId === form.value.masterId)?.base || null)

function openCreate() {
  if (!allowed.value) return ElMessage.warning('当前项目无法确认或无权访问')
  if (!availableMasters.value.length) return ElMessage.warning('药品字典中的药品已全部分配到本项目')
  router.push({ query: { ...route.query, detail: 'project-drug-edit', record: 'new' } })
}
function openEdit(row) {
  if (!findProjectDrug(projectDrugRows, projectNo.value, row.id, allowed.value)) return
  router.push({ query: { ...route.query, detail: 'project-drug-edit', record: String(row.id) } })
}
const loadedEditor = ref('')
const openedSource = shallowRef(null)
const editorCurrent = computed(() => editorAvailable.value && !!loadedEditor.value && openedProject.value === projectNo.value && openedRole.value === role.value && (recordKey.value === 'new' || (editing.value === openedSource.value && JSON.stringify(editing.value) === originalSnapshot.value)))
watch([editorOpen, recordKey, projectId, editorAvailable], ([open, record, id]) => {
  if (!open) { loadedEditor.value = ''; return }
  const key = JSON.stringify([id, record])
  if (!editorAvailable.value || loadedEditor.value === key) return
  loadedEditor.value = key
  const row = editing.value
  openedProject.value = projectNo.value
  openedRole.value = role.value
  openedSource.value = row
  originalSnapshot.value = JSON.stringify(row)
  if (row) form.value = { masterId: row.masterId, role: row.role, isBlinded: row.isBlinded, useSpecs: [...(row.useSpecs || [])], usageNote: row.usageNote || '' }
  else { form.value = { masterId: availableMasters.value[0]?.masterId || '', role: '试验药', isBlinded: '否', useSpecs: [], usageNote: '' }; onMasterChange() }
  markBaseline()
}, { immediate: true })

/** 切换药品：带出字典的角色/设盲，默认全选规格 */
function onMasterChange() {
  const m = masters.value.find(x => x.masterId === form.value.masterId)
  if (m) {
    form.value.useSpecs = m.specs.map(s => s.spec)
    form.value.role = m.base.drugType
    form.value.isBlinded = m.base.isBlinded
  }
}

function onSave() {
  if (!editorCurrent.value) return ElMessage.warning('项目、角色或药品记录已变化，草稿已保留')
  const m = masters.value.find(x => x.masterId === form.value.masterId)
  const source = editing.value
  if (recordKey.value !== 'new' && !source) return ElMessage.warning('药品记录不存在')
  const error = projectDrugDraftError({ allowed: allowed.value, openedProject: openedProject.value, projectNo: projectNo.value, source, originalSnapshot: originalSnapshot.value, draft: form.value, master: m, rows: projectDrugRows })
  if (error) return ElMessage.warning(error)
  const projName = currentProject.value?.projectName || currentProject.value?.name || projectNo.value
  if (source) {
    if (!updateProjectDrug(projectDrugRows, projectNo.value, source.id, allowed.value, form.value, originalSnapshot.value)) return ElMessage.warning('药品记录已变化，请重新打开')
    logDrugAudit({
      projectNo: projectNo.value, action: '试验用药维护',
      target: `${m.base.genericName} / ${editing.value.id}`,
      detail: `更新角色「${form.value.role}」、使用规格 ${form.value.useSpecs.length} 个`,
      operator: '药品管理员', role: '药品管理员'
    })
    ElMessage.success('已更新试验用药品')
  } else {
    const id = nextProjectDrugId()
    projectDrugRows.push({
      id, projectNo: projectNo.value, projectName: projName, masterId: form.value.masterId,
      role: form.value.role, isBlinded: form.value.isBlinded,
      useSpecs: [...form.value.useSpecs], usageNote: form.value.usageNote, status: '启用'
    })
    logDrugAudit({
      projectNo: projectNo.value, action: '试验用药维护',
      target: `${m.base.genericName} / ${id}`,
      detail: `新增试验用药品，角色「${form.value.role}」，使用规格 ${form.value.useSpecs.length} 个`,
      operator: '药品管理员', role: '药品管理员'
    })
    ElMessage.success('已添加到本项目试验用药目录')
  }
  markBaseline()
  closeEditor()
}

/** 停用 / 启用 */
function toggleStatus(row) {
  const source = toggleProjectDrugStatus(projectDrugRows, projectNo.value, row, allowed.value)
  if (!source) return ElMessage.warning('药品记录或状态已变化')
  const next = source.status
  logDrugAudit({
    projectNo: projectNo.value, action: '试验用药维护',
    target: `${row.genericName} / ${row.id}`, detail: `状态置为「${next}」`,
    operator: '药品管理员', role: '药品管理员'
  })
  ElMessage.success(`已${next}`)
}

/** 是否已有库存 / 流转记录（用于移除占用保护） */
function usedInInventory(row) {
  return drugInventoryRows.some(r => r.projectNo === projectNo.value && r.drug === row.genericName)
}

async function onRemove(row) {
  const openedProject = projectNo.value, openedRole = role.value
  const source = findProjectDrug(projectDrugRows, openedProject, row.id, allowed.value)
  if (!source) return ElMessage.warning('当前项目中没有该药品')
  const sourceSnapshot = JSON.stringify(source), rowSnapshot = JSON.stringify(row)
  if (usedInInventory(row)) {
    return ElMessage.warning(`${row.genericName} 已有库存 / 流转记录，不可移除；如需停用请点「停用」`)
  }
  try {
    await ElMessageBox.confirm(
      `确认将「${row.genericName}」从本项目试验用药目录移除？`,
      '移除确认', { type: 'warning' }
    )
    const currentRow = rows.value.find(item => String(item.id) === String(row.id))
    if (!allowed.value || projectNo.value !== openedProject || role.value !== openedRole || findProjectDrug(projectDrugRows, openedProject, row.id, true) !== source || JSON.stringify(source) !== sourceSnapshot || JSON.stringify(currentRow) !== rowSnapshot || usedInInventory(currentRow)) return ElMessage.warning('项目、角色、药品或库存状态已变化')
    const idx = projectDrugRows.indexOf(source)
    if (idx < 0) return ElMessage.warning('药品记录已不存在')
    projectDrugRows.splice(idx, 1)
    logDrugAudit({
      projectNo: projectNo.value, action: '试验用药维护',
      target: `${row.genericName} / ${row.id}`, detail: '从本项目试验用药目录移除',
      operator: '药品管理员', role: '药品管理员'
    })
    ElMessage.success('已移除')
  } catch { /* 取消 */ }
}
</script>

<template>
  <div class="project-drug-root">
  <div v-show="!editorOpen" class="startup-page">
    <el-alert v-if="!allowed" title="当前项目无法唯一确认或无权访问试验用药。" type="warning" :closable="false" show-icon />
    <div class="page-header">
      <div class="page-title">
        <span class="breadcrumb">
          <span>药品管理</span><span class="sep">/</span><span class="current">试验用药</span>
        </span>
        <h2>试验用药品目录</h2>
        <p class="page-desc">
          定义「本次临床试验用到药品字典里的哪些药」——记录其在研究中的角色/用途、是否设盲、使用哪些规格与方案用法。
          平台【药品字典】描述药物本身，本目录描述「本项目如何用药」。
        </p>
      </div>
      <div class="page-actions">
        <span class="proj-chip" v-if="currentProject">
          {{ currentProject.projectName || currentProject.name }}（{{ projectNo }}）
        </span>
        <el-button type="primary" :icon="Plus" @click="openCreate">新增试验用药品</el-button>
      </div>
    </div>

    <div class="st-kpis">
      <div v-for="k in kpis" :key="k.label" class="st-kpi">
        <span>{{ k.label }}</span><b>{{ k.value }}<em>{{ k.unit }}</em></b>
      </div>
    </div>

    <div class="file-section">
      <div class="section-header">
        <span class="section-title">本项目试验用药品</span>
        <span class="count-tip">共 {{ rows.length }} 种</span>
      </div>

      <el-empty v-if="!rows.length" description="本项目尚未配置试验用药品" :image-size="80">
        <el-button type="primary" :icon="Plus" @click="openCreate">从药品字典添加</el-button>
      </el-empty>

      <TableScrollRegion v-else label="项目试验用药品">
      <el-table data-ctms-table-id="0c344509-1" :data="rows" border stripe size="small" class="project-display-table">
        <el-table-column label="药品" min-width="150">
          <template #default="scope">
            <b class="pk-spec">{{ scope.row.genericName }}</b>
            <div class="sub-text">{{ scope.row.englishName }} · {{ scope.row.brandName }}</div>
          </template>
        </el-table-column>
        <el-table-column prop="drugType" label="药品类型" width="90" align="center" />
        <el-table-column label="本研究角色" width="100" align="center">
          <template #default="scope">
            <el-tag :type="roleTag(scope.row.role)" effect="plain" size="small">{{ scope.row.role }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="设盲" width="80" align="center">
          <template #default="scope">
            <el-tag :type="scope.row.isBlinded === '是' ? 'warning' : 'info'" effect="plain" size="small">{{ scope.row.isBlinded }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="使用规格" min-width="200">
          <template #default="scope">
            <el-tag v-for="s in scope.row.useSpecs" :key="s" effect="plain" size="small" class="spec-tag">{{ s }}</el-tag>
            <span v-if="!scope.row.useSpecs.length" class="sub-text">—</span>
          </template>
        </el-table-column>
        <el-table-column prop="usageNote" label="方案用法备注" min-width="220" show-overflow-tooltip />
        <el-table-column label="状态" width="80" align="center" fixed="right">
          <template #default="scope">
            <el-tag :type="statusTag(scope.row.status)" effect="plain" size="small">{{ scope.row.status }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="190" align="center" fixed="right">
          <template #default="scope">
            <el-button type="primary" text   size="small" :icon="Edit" :aria-label="`编辑试验用药 ${scope.row.genericName} ${scope.row.id}`" @click="openEdit(scope.row)">编辑</el-button>
            <el-button type="primary" text   size="small" :aria-label="`${scope.row.status === '启用' ? '停用' : '启用'}试验用药 ${scope.row.genericName} ${scope.row.id}`" @click="toggleStatus(scope.row)">
              {{ scope.row.status === '启用' ? '停用' : '启用' }}
            </el-button>
            <el-button type="primary" text   size="small" :icon="Delete" :aria-label="`移除试验用药 ${scope.row.genericName} ${scope.row.id}`" @click="onRemove(scope.row)">移除</el-button>
          </template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>
    </div>

    </div>
    <section v-if="editorOpen" class="project-drug-editor">
      <header><el-button link type="primary" @click="closeEditor">← 返回试验用药</el-button><h1>{{ recordKey !== 'new' ? `编辑试验用药品 · ${selectedBase?.genericName || ''}` : '新增试验用药品' }}</h1></header>
      <template v-if="editorCurrent">
      <div class="pd-form">
        <div class="pd-row">
          <label class="pd-label">选择药品（来自药品字典）</label>
          <el-select v-model="form.masterId" filterable style="width:100%" :disabled="!!editing" @change="onMasterChange">
            <el-option v-for="m in (editing ? [masters.find(x=>x.masterId===form.masterId)] : availableMasters)" :key="m.masterId"
                       :label="`${m.base.genericName} · ${m.base.drugType} · ${m.specs.map(s=>s.spec).join('/')}`" :value="m.masterId" />
          </el-select>
        </div>

        <div v-if="selectedBase" class="pd-base">
          <span>剂型：{{ selectedBase.dosageForm }}</span>
          <span>储存：{{ selectedBase.storageTemp }}</span>
          <span>厂商：{{ selectedBase.manufacturer }}</span>
          <span>共 {{ selectedBase && masters.find(x=>x.masterId===form.masterId)?.specs.length }} 个规格可选</span>
        </div>

        <div class="pd-row">
          <label class="pd-label">本研究角色 / 用途</label>
          <el-select v-model="form.role" style="width:100%">
            <el-option v-for="r in roleOptions" :key="r" :label="r" :value="r" />
          </el-select>
        </div>

        <div class="pd-row">
          <label class="pd-label">是否设盲</label>
          <el-radio-group v-model="form.isBlinded">
            <el-radio-button v-for="b in blindOptions" :key="b" :value="b">{{ b }}</el-radio-button>
          </el-radio-group>
        </div>

        <div class="pd-row">
          <label class="pd-label">使用规格（多规格药可按需勾选本项目实际使用的规格）</label>
          <el-select v-model="form.useSpecs" multiple style="width:100%" placeholder="选择本项目使用的规格">
            <el-option v-for="s in specOptions" :key="s" :label="s" :value="s" />
          </el-select>
        </div>

        <div class="pd-row">
          <label class="pd-label">方案用法备注</label>
          <el-input v-model="form.usageNote" type="textarea" :rows="2" placeholder="如：静脉输注，每 21 天一周期，C1D1 / C1D8 给药" />
        </div>
      </div>
      <div class="project-drug-actions">
        <el-button @click="closeEditor">取消</el-button>
        <el-button type="primary" @click="onSave">保存</el-button>
      </div>
      </template>
      <el-empty v-else :description="loadedEditor ? '项目、角色或药品记录已变化，草稿已保留；恢复原上下文后可继续。' : '药品不存在、编号不唯一、所属项目不匹配或无权访问'" />
    </section>
  </div>
</template>

<style scoped>
.project-drug-root { height: 100%; min-height: 0; }
.project-drug-editor { height: 100%; overflow: auto; padding: 20px 24px; background: var(--ctms-page-bg); }
.project-drug-editor h1 { margin: 8px 0 18px; font-size: 24px; color: var(--ctms-text-1); }
.project-drug-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 16px; }
@media (max-width: 767px) { .project-drug-editor { padding: 12px; } .st-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.startup-page { display: flex; flex-direction: column; gap: 16px; padding: 16px; min-height: 100%; }
.page-header { display: flex; align-items: flex-start; justify-content: space-between; background: #fff; border-radius: 8px; padding: 20px 24px; box-shadow: 0 1px 4px rgba(0,0,0,0.06); }
.breadcrumb { display: flex; align-items: center; gap: 6px; font-size: 13px; color: #898C95; margin-bottom: 6px; }
.breadcrumb .sep { color: #b4b7be; }
.breadcrumb .current { color: #0066f2; }
.page-title h2 { font-size: var(--ctms-fs-page-title); font-weight: 600; margin: 0 0 4px; color: var(--ctms-text-1); }
.page-desc { font-size: 13px; color: #898C95; margin: 0; max-width: 760px; }
.page-actions { display: flex; align-items: center; gap: 10px; }
.proj-chip { font-size: 12px; color: #0066f2; background: #e8f1fe; padding: 4px 10px; border-radius: 14px; white-space: nowrap; }

.file-section { background: #fff; border-radius: 8px; padding: 16px 20px; box-shadow: 0 1px 4px rgba(0,0,0,0.06); }
.section-header { display: flex; align-items: center; gap: 12px; margin-bottom: 12px; }
.section-title { font-size: var(--ctms-fs-section-title); font-weight: 600; color: var(--ctms-text-1); }
.count-tip { font-size: 12px; color: #898C95; }

.st-kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
.st-kpi { background: #fff; border-radius: 8px; padding: 14px 18px; box-shadow: 0 1px 4px rgba(0,0,0,0.06); }
.st-kpi span { font-size: 12px; color: #898C95; }
.st-kpi b { display: block; margin-top: 6px; font-size: 22px; color: #24242d; }
.st-kpi b em { font-style: normal; font-size: 12px; color: #898C95; margin-left: 3px; font-weight: 400; }

.pk-spec { color: #0066f2; font-weight: 600; }
.sub-text { font-size: 12px; color: #898C95; margin-top: 2px; }
.spec-tag { margin: 0 4px 4px 0; }

.pd-form { display: flex; flex-direction: column; gap: 16px; }
.pd-row { display: flex; flex-direction: column; gap: 6px; }
.pd-label { font-size: 13px; color: #51565d; font-weight: 500; }
.pd-base { display: flex; flex-wrap: wrap; gap: 10px 18px; padding: 10px 14px; background: #f7f8fa; border-radius: 6px; font-size: 12.5px; color: #6b7280; }

@media (max-width: 1280px) { .st-kpis { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 767px) { .st-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
