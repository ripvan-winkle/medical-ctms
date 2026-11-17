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
import { Plus, CopyDocument, Delete, Printer, Edit } from '@element-plus/icons-vue'
import {
  blindingPackages, repackRules, BLINDING_UNITS, drugOptions, drugById, drugItemMatchesDictionary,
  packageInUse, packageQty, createPackageDraft, commitPackageDraft, copyPackage, removePackage,
  addPackageItem, addRepackRule, removeRepackRules
} from '../../../data/drugBlinding.js'
import { useWorkspaceProject } from '../../../composables/useWorkspaceProject.js'
// 设盲包装的新增/复制/删除都要写模块级审计留痕（盲法操作是稽查重点）
import { logDrugAudit } from '../../../data/drugAudit.js'

const { projectId, projectNo } = useWorkspaceProject()
const { role } = useRoleManagement()
const route = useRoute(), router = useRouter()
const allowed = computed(() => hasUniqueMeetingProject(projectRows, projectId.value, projectNo.value) && keepItem(role.value, 'drug', { key: 'blinding' }))
const editorOpen = computed(() => route.query.detail === 'drug-blinding-edit')
const recordKey = computed(() => String(route.query.record || ''))
const source = computed(() => recordKey.value === 'new' ? null : findUniqueRecord(blindingPackages, recordKey.value))
const editorAvailable = computed(() => allowed.value && (recordKey.value === 'new' || !!source.value))
const openedProject = ref(''), openedRole = ref(''), originalSnapshot = ref('')
function closeEditor() { const { detail, record, mode, tab, ...query } = route.query; router.replace({ query }) }

const editingPkg = ref(null)
const selectedRules = ref([])
watch([projectNo, role, allowed], () => { selectedRules.value = [] })
const { markBaseline } = useFormLeaveGuard(() => editingPkg.value, () => editorOpen.value, () => {})
const loadedEditor = ref('')
const openedSource = shallowRef(null)
const editorCurrent = computed(() => editorAvailable.value && !!loadedEditor.value && openedProject.value === projectNo.value && openedRole.value === role.value && (recordKey.value === 'new' || (source.value === openedSource.value && JSON.stringify(source.value) === originalSnapshot.value)))
watch([editorOpen, recordKey, projectId, editorAvailable], ([open, record, id]) => {
  if (!open) { loadedEditor.value = ''; return }
  const key = JSON.stringify([id, record])
  if (!editorAvailable.value || loadedEditor.value === key) return
  loadedEditor.value = key
  openedProject.value = projectNo.value
  openedRole.value = role.value
  openedSource.value = source.value
  originalSnapshot.value = source.value ? JSON.stringify(source.value) : ''
  editingPkg.value = source.value ? JSON.parse(JSON.stringify(source.value)) : createPackageDraft()
  markBaseline()
}, { immediate: true })

const kpis = computed(() => [
  { label: '盲态包装', value: allowed.value ? blindingPackages.length : 0, unit: '种' },
  { label: '已使用', value: allowed.value ? blindingPackages.filter(p => p.used).length : 0, unit: '种' },
  { label: '未使用', value: allowed.value ? blindingPackages.filter(p => !p.used).length : 0, unit: '种' },
  { label: '分装规则', value: allowed.value ? repackRules.length : 0, unit: '条', warn: allowed.value && repackRules.some(r => !r.blindingId) }
])

const pkgNameById = id => blindingPackages.find(p => p.id === id)?.name || ''

function onCreate() {
  if (!allowed.value) return ElMessage.warning('当前项目无法确认或无权访问')
  router.push({ query: { ...route.query, detail: 'drug-blinding-edit', record: 'new' } })
}

/** 保存包装（含新增与编辑） */
function savePkg() {
  const p = editingPkg.value
  if (!p) return
  if (!String(p.name || '').trim()) return ElMessage.warning('请填写包装名称')
  if (!editorCurrent.value) return ElMessage.warning('项目、角色或包装已变化，草稿已保留')
  if (p.items.some(item => !drugItemMatchesDictionary(item))) return ElMessage.warning('药品编号与名称或规格不一致，请重新选择药品后保存')
  const saved = commitPackageDraft(p, recordKey.value === 'new' ? '' : recordKey.value, originalSnapshot.value)
  if (!saved) return ElMessage.warning('包装已变化或药品明细无效，请检查后重试')
  logDrugAudit({
    projectNo: projectNo.value,
    action: '设盲包装维护',
    target: `${saved.id} / ${saved.name}`,
    detail: `保存盲态包装，含 ${p.items.length} 条药品明细`
      + `${p.items.length ? `（${p.items.map(i => `${i.drugName} ${i.qty}${i.unit}`).join('、')}）` : ''}`,
    operator: '药品管理员', role: '药品管理员'
  })
  markBaseline()
  closeEditor()
  ElMessage.success('包装已保存')
}

function onEdit(row) {
  if (!allowed.value || findUniqueRecord(blindingPackages, row.id) !== row) return ElMessage.warning('包装不存在或编号不唯一')
  router.push({ query: { ...route.query, detail: 'drug-blinding-edit', record: String(row.id) } })
}

function onCopy(row) {
  if (!allowed.value || findUniqueRecord(blindingPackages, row.id) !== row) return ElMessage.warning('包装不存在或编号不唯一')
  const p = copyPackage(row.id)
  if (p) {
    logDrugAudit({ projectNo: projectNo.value, action: '设盲包装维护', target: `${p.id} / ${p.name}`,
      detail: `由「${row.name}」复制生成新包装（含 ${p.items.length} 条药品明细），可再编辑修改`,
      operator: '药品管理员', role: '药品管理员' })
    ElMessage.success(`已复制为「${p.name}」，可再编辑修改`)
  }
}

async function onRemovePkg(row) {
  if (!allowed.value || findUniqueRecord(blindingPackages, row.id) !== row) return ElMessage.warning('包装不存在或编号不唯一')
  const context = projectNo.value, openedRole = role.value, snapshot = JSON.stringify(row)
  if (packageInUse(row)) return ElMessage.warning('该包装已被使用（或已被分装规则引用），不可删除')
  try {
    await ElMessageBox.confirm(`确认删除包装「${row.name}」？`, '删除确认', { type: 'warning' })
  } catch { return }
  if (!allowed.value || context !== projectNo.value || openedRole !== role.value || findUniqueRecord(blindingPackages, row.id) !== row || JSON.stringify(row) !== snapshot || packageInUse(row)) return ElMessage.warning('项目、角色或包装状态已变化，请重试')
  if (removePackage(row.id)) {
    logDrugAudit({ projectNo: projectNo.value, action: '设盲包装维护', target: `${row.id} / ${row.name}`,
      detail: `删除未被使用的盲态包装（原含 ${row.items.length} 条药品明细）`,
      operator: '药品管理员', role: '药品管理员' })
    ElMessage.success('已删除')
  }
}

function onAddItem() {
  if (!editingPkg.value) return
  addPackageItem(editingPkg.value, 'DD-001')
}

function onRemoveItem(idx) {
  editingPkg.value.items.splice(idx, 1)
}

/** 明细里换药品时同步规格 / 名称 */
function onDrugChange(item, drugId) {
  const d = drugById(drugId)
  if (!d) return
  item.drugName = d.genericName
  item.spec = d.spec
}

function onAddRule() {
  if (!allowed.value) return
  addRepackRule()
  ElMessage.success('已新增一条分装规则，请填写分装后的药品编号')
}

function onPrintRandom() {
  ElMessage.success('已生成随机表（原型以提示代替下载）')
}

async function onBatchDelete() {
  if (!allowed.value) return
  if (!selectedRules.value.length) return ElMessage.warning('请先勾选要删除的规则')
  const selected = [...selectedRules.value]
  const context = { projectNo: projectNo.value, role: role.value, path: route.fullPath }
  const snapshots = selected.map(row => JSON.stringify(row))
  const valid = () => allowed.value && context.projectNo === projectNo.value && context.role === role.value && context.path === route.fullPath && selected.length === selectedRules.value.length && selected.every((row, index) => selectedRules.value.includes(row) && !row.used && findUniqueRecord(repackRules, row.id) === row && JSON.stringify(row) === snapshots[index])
  if (!valid()) return ElMessage.warning('规则已变化、编号不唯一或已被使用，请重新选择')
  try {
    await ElMessageBox.confirm(`将删除 ${selected.length} 条未使用的模拟规则：${selected.map(row => row.id).join('、')}。确认继续？`, '删除分装规则', { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' })
  } catch { return }
  if (!valid()) return ElMessage.warning('项目、角色或规则已变化，请重新选择')
  const n = removeRepackRules(selected.map(row => row.id))
  selectedRules.value = []
  ElMessage.success(`已删除 ${n} 条规则（仅当前模拟会话）`)
}
</script>

<template>
  <div class="blinding-root">
  <div v-show="!editorOpen" class="startup-page">
    <el-alert :type="allowed ? 'info' : 'warning'" :title="allowed ? '设盲包装与分装规则为当前共享模拟数据。' : '当前项目无法确认或无权访问。'" :closable="false" show-icon />
    <div class="page-header">
      <div class="page-title">
        <span class="breadcrumb"><span>药品管理</span><span class="sep">/</span><span class="current">设盲包装</span></span>
        <h2>设盲包装</h2>
        <p class="page-desc">定义盲态包装中实际放置的药品、规格与数量；包装被使用后不可删除。分装规则用于定义医院重新包装后的新药品编号</p>
      </div>
      <div class="page-actions">
        <el-button type="primary" @click="onCreate"><el-icon><Plus /></el-icon>新增包装</el-button>
      </div>
    </div>

    <div class="st-kpis">
      <div v-for="k in kpis" :key="k.label" class="st-kpi" :class="{ warn: k.warn }">
        <span>{{ k.label }}</span><b>{{ k.value }}<em>{{ k.unit }}</em></b>
      </div>
    </div>

    <div class="file-section">
      <div class="section-header"><span class="section-title">盲态包装</span></div>
      <TableScrollRegion label="盲态包装">
      <el-table data-ctms-table-id="dc6639f1-1" :data="allowed ? blindingPackages : []" border stripe size="small" class="project-display-table">
        <el-table-column prop="id" label="包装编号" width="130" />
        <el-table-column prop="name" label="包装名称" min-width="180" show-overflow-tooltip />
        <el-table-column label="含药品" min-width="200">
          <template #default="scope">
            <el-tag v-for="(it, index) in scope.row.items" :key="index" effect="plain" size="small" class="bp-tag">
              {{ it.drugName }} {{ it.spec }}
            </el-tag>
            <span v-if="!scope.row.items.length" class="bp-none">未配置药品</span>
            <el-tag v-if="scope.row.items.some(item => !drugItemMatchesDictionary(item))" type="warning" effect="plain" size="small">药品信息待核对</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="药品总数" width="100" align="center">
          <template #default="scope">{{ packageQty(scope.row) }}</template>
        </el-table-column>
        <el-table-column label="状态" width="100" align="center">
          <template #default="scope">
            <el-tag :type="scope.row.used ? 'warning' : 'success'" effect="plain" size="small">{{ scope.row.used ? '已使用' : '未使用' }}</el-tag>
            <el-tag v-if="!scope.row.used && packageInUse(scope.row)" type="warning" effect="plain" size="small">规则引用中</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="createdAt" label="创建日期" width="110" align="center" />
        <el-table-column label="操作" width="176" align="center" fixed="right">
          <template #default="scope">
            <el-button type="primary" text   size="small" :aria-label="`编辑包装 ${scope.row.id}`" @click="onEdit(scope.row)">编辑</el-button>
            <el-button type="primary" text   size="small" :aria-label="`复制包装 ${scope.row.id}`" @click="onCopy(scope.row)">复制</el-button>
            <el-button type="primary" text   size="small" :disabled="packageInUse(scope.row)" :title="packageInUse(scope.row) ? '已使用或被分装规则引用，不能删除' : ''" :aria-label="`删除包装 ${scope.row.id}${packageInUse(scope.row) ? '，已使用或被分装规则引用，不能删除' : ''}`" @click="onRemovePkg(scope.row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>
    </div>

    <div class="file-section">
      <div class="section-header">
        <span class="section-title">分装规则备案</span>
        <div class="bp-actions">
          <el-button size="small" @click="onPrintRandom"><el-icon><Printer /></el-icon>打印随机表</el-button>
          <el-button size="small" @click="onBatchDelete">批量删除</el-button>
          <el-button size="small" type="primary" @click="onAddRule"><el-icon><Plus /></el-icon>新增规则</el-button>
        </div>
      </div>
      <div class="bp-note">
        定义在<b>医院重新包装后</b>新的药品编号信息（手册注明「慎用，现几乎无此操作」）。
        ⚠️ 若药品到机构时是<b>未分配编号的大包装</b>、发放前才拆成小包装，这种属于<b>不设盲</b>的分装，
        <b>无需选择盲态包装</b> —— 对应列留空即可。已被使用的规则不可删除。
      </div>
      <TableScrollRegion label="分装规则">
      <el-table data-ctms-table-id="dc6639f1-2" :data="allowed ? repackRules : []" border stripe size="small" class="project-display-table" @selection-change="v => selectedRules = v">
        <el-table-column type="selection" width="46" :selectable="row => !row.used" />
        <el-table-column label="分装后药品编号" width="150">
          <template #default="scope">
            <el-input v-model="scope.row.newDrugNo" :aria-label="`分装规则 ${scope.row.id} 药品编号`" size="small" placeholder="如 CT-101-R003" />
          </template>
        </el-table-column>
        <el-table-column label="药品" min-width="130">
          <template #default="scope">
            <el-select v-model="scope.row.drugId" :aria-label="`分装规则 ${scope.row.id} 药品`" size="small" filterable style="width:100%" @change="v => onDrugChange(scope.row, v)">
              <el-option v-for="d in drugOptions()" :key="d.value" :label="d.label" :value="d.value" />
            </el-select>
          </template>
        </el-table-column>
        <el-table-column label="药品规格" width="110">
          <template #default="scope">{{ scope.row.spec || '—' }}<el-tag v-if="scope.row.drugId && !drugItemMatchesDictionary(scope.row)" type="warning" effect="plain" size="small">药品信息待核对</el-tag></template>
        </el-table-column>
        <el-table-column label="入库单位" width="110">
          <template #default="scope">
            <el-select v-model="scope.row.unit" :aria-label="`分装规则 ${scope.row.id} 入库单位`" size="small" style="width:100%">
              <el-option v-for="u in BLINDING_UNITS" :key="u" :label="u" :value="u" />
            </el-select>
          </template>
        </el-table-column>
        <el-table-column label="对应盲态包装" min-width="170">
          <template #default="scope">
            <el-select v-model="scope.row.blindingId" :aria-label="`分装规则 ${scope.row.id} 对应盲态包装`" size="small" clearable placeholder="不设盲可留空" style="width:100%">
              <el-option v-for="p in blindingPackages" :key="p.id" :label="p.name" :value="p.id" />
            </el-select>
          </template>
        </el-table-column>
        <el-table-column label="使用状态" width="100" align="center">
          <template #default="scope">
            <el-tag :type="scope.row.used ? 'warning' : 'success'" effect="plain" size="small">{{ scope.row.used ? '已使用' : '未使用' }}</el-tag>
          </template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>
    </div>

  </div>
    <section v-if="editorOpen" class="blinding-editor">
      <header><el-button link type="primary" @click="closeEditor">← 返回设盲包装</el-button><h1>设盲包装维护</h1></header>
      <template v-if="editorCurrent && editingPkg">
        <el-form label-position="top">
          <el-form-item label="包装名称" required>
            <el-input v-model="editingPkg.name" placeholder="如 试验药 A 组包装" />
          </el-form-item>
        </el-form>

        <div class="bp-block-title">
          本盲态包装中实际放置的药品
          <el-button size="small" type="primary" plain :icon="Plus" class="bp-additem" @click="onAddItem">添加药品</el-button>
        </div>
        <div v-if="!editingPkg.items.length" class="bp-empty">尚未配置药品。点击「添加药品」选择本包装中<b>真实放置</b>的药品与数量。</div>
        <div v-for="(it, idx) in editingPkg.items" :key="idx" class="bp-item">
          <el-select :model-value="it.drugId" :aria-label="`第 ${idx + 1} 项药品`" size="small" filterable clearable style="width:230px" @update:model-value="v => { it.drugId = v; onDrugChange(it, v) }">
            <el-option v-for="d in drugOptions()" :key="d.value" :label="d.label" :value="d.value" />
          </el-select>
          <span class="bp-spec">{{ it.spec || '—' }}</span>
          <el-select v-model="it.unit" :aria-label="`第 ${idx + 1} 项单位`" size="small" style="width:96px">
            <el-option v-for="u in BLINDING_UNITS" :key="u" :label="u" :value="u" />
          </el-select>
          <el-input-number v-model="it.qty" :aria-label="`第 ${idx + 1} 项数量`" size="small" :min="1" :max="9999" controls-position="right" style="width:120px" />
          <el-button link type="danger" size="small" :icon="Delete" :aria-label="`移除第 ${idx + 1} 项 ${it.drugName || '药品'}`" @click="onRemoveItem(idx)">移除</el-button>
          <span v-if="!drugItemMatchesDictionary(it)" class="bp-mismatch">原记录：{{ it.drugName || '未填名称' }} · {{ it.spec || '未填规格' }}；与药品字典不一致，请重新选择</span>
        </div>
      </template>
      <div class="blinding-actions">
        <el-button @click="closeEditor">返回</el-button>
        <el-button v-if="editorCurrent && editingPkg" type="primary" @click="savePkg">保存</el-button>
      </div>
      <el-empty v-if="!editorCurrent" :description="loadedEditor ? '项目、角色或包装已变化，草稿已保留；恢复原上下文后可继续。' : '包装不存在或编号不唯一，或当前项目无法确认或无权访问'" />
    </section>
  </div>
</template>

<style scoped>
.blinding-root { height: 100%; min-height: 0; }
.blinding-editor { height: 100%; overflow: auto; padding: 20px 24px; background: var(--ctms-page-bg); }
.blinding-editor h1 { margin: 8px 0 18px; font-size: 24px; color: var(--ctms-text-1); }
.blinding-actions { display: flex; gap: 8px; margin-top: 24px; }
.bp-mismatch { flex-basis: 100%; color: var(--ctms-warning, #a96800); font-size: 12px; }
@media (max-width: 767px) { .blinding-editor { padding: 12px; } .bp-item, .section-header, .bp-actions { flex-wrap: wrap; } .st-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } }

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

.bp-tag { margin: 0 4px 0 0; }
.bp-none { font-size: 12px; color: #b4b7be; }
.bp-actions { display: flex; gap: 8px; }
.bp-note { margin-bottom: 12px; padding: 10px 12px; border-radius: 6px; background: #f4f8ff; color: #33475b; font-size: 12px; line-height: 1.7; }
.bp-block-title { display: flex; align-items: center; font-size: 13px; font-weight: 600; color: #24242d; margin: 18px 0 10px; }
.bp-additem { margin-left: auto; }
.bp-empty { padding: 18px; text-align: center; color: #898C95; font-size: 12.5px; background: #f7f7f8; border-radius: 6px; }
.bp-item { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; padding: 7px 0; border-bottom: 1px dashed #f0f2f5; }
.bp-spec { width: 100px; font-size: 12px; color: #50505b; }

@media (max-width: 1280px) { .st-kpis { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 767px) { .st-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
