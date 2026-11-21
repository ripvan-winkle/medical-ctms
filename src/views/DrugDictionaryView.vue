<script setup>
import PageBackButton from '../components/common/PageBackButton.vue'
import PageFrame from '../components/common/PageFrame.vue'
import PageHeader from '../components/common/PageHeader.vue'
import { useFilterDraft } from '../composables/useFilterDraft.js'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useFormLeaveGuard } from '../composables/useFormLeaveGuard.js'
import { useRoleManagement } from '../composables/useRoleManagement.js'
import { keepItem, useMenuAccessFlat } from '../composables/useMenuAccess.js'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Search, Edit, Delete, Box, DocumentAdd, ColdDrink, View } from '@element-plus/icons-vue'
import PlatformSecondaryMenu from '../components/platform-management/PlatformSecondaryMenu.vue'
import TableScrollRegion from '../components/common/TableScrollRegion.vue'
import { useRoleListState } from '../composables/useRoleListState.js'
import {
  drugDictionary, drugTypeOptions, DRUG_BASE_FIELDS,
  DRUG_DOSAGE_FORMS, DRUG_STORAGE_TEMPS, DRUG_SPONSORS, DRUG_UNIT_OPTIONS, DRUG_ROUTES, DRUG_SHELF_LIFE_UNITS,
  nextDrugId, nextMasterId, drugMasterList, baseFieldsOf
} from '../data/drugManagement.js'
// 占用保护：已被使用的规格（入库 / 包装备案 / 设盲 / 递送）不可删除
import { packagingSpecs } from '../data/drugPackaging.js'
import { blindingPackages, repackRules } from '../data/drugBlinding.js'
import { drugDeliveryRows } from '../data/drugManagement.js'
import { drugInventoryRows } from '../data/drugManagement.js'
// 生产厂商下拉：取自【公司管理】
import { companyRows, currentAccount } from '../data/platformManagement.js'

const manufacturerOptions = computed(() => companyRows.map(c => c.name))

const router = useRouter(), route = useRoute()
const { role } = useRoleManagement()
const allowed = computed(() => keepItem(role.value, 'platform', { key: 'drugDictionary' }))
const pageKind = computed(() => String(route.query.detail || ''))
const recordKey = computed(() => String(route.query.record || ''))
const detailOpen = computed(() => pageKind.value === 'dictionary-detail')
const editorOpen = computed(() => pageKind.value === 'dictionary-edit')
function closePage() { const { detail, record, mode, tab, ...query } = route.query; router.replace({ query }) }
function masterSnapshot(id) { return JSON.stringify(drugDictionary.filter(row => row.masterId === id)) }


const platformMenus = [
  { key: 'role', label: '角色管理' },
  { key: 'user', label: '用户管理' },
  { key: 'company', label: '公司管理' },
  { key: 'dictionary', label: '数据字典' },
  { key: 'drugDictionary', label: '药品字典' },
  { key: 'message', label: '消息提醒' },
  { key: 'log', label: '日志管理' }
]
const visiblePlatformMenus = useMenuAccessFlat(role, 'platform', platformMenus)

const keyword = ref('')
const filterType = ref('')
useRoleListState(role, JSON.stringify([currentAccount, 'platform-drug-dictionary']), { keyword, filterType })

/** 主数据索引：masterId -> master（基础信息 + 规格） */
const masterMap = computed(() => {
  const map = {}
  drugMasterList().forEach(m => { map[m.masterId] = m })
  return map
})

/** 扁平化：每个字典条目（DD-xxx，即一个规格）为表格一行，挂上所属药品基础信息 */
const tableRows = computed(() => {
  const key = keyword.value.trim().toLowerCase()
  const type = filterType.value
  return drugDictionary
    .map(d => ({ ...d, master: masterMap.value[d.masterId] }))
    .filter(r => {
      const b = r.master?.base || {}
      const matchKey = !key || [b.genericName, b.englishName, b.brandName, b.drugType, b.sponsor, b.manufacturer, b.usage, b.route, b.indication, r.spec, r.dose]
        .some(v => String(v || '').toLowerCase().includes(key))
      const matchType = !type || b.drugType === type
      return matchKey && matchType
    })
    .sort((a, b) => a.masterId.localeCompare(b.masterId) || a.id.localeCompare(b.id))
})

const kpis = computed(() => {
  const list = drugMasterList()
  const specs = list.reduce((n, m) => n + m.specs.length, 0)
  return [
    { label: '药品品种', value: list.length, unit: '种' },
    { label: '包装规格', value: specs, unit: '个' },
    { label: '启用', value: list.filter(m => m.base.status === '启用').length, unit: '种' },
    { label: '停用', value: list.filter(m => m.base.status === '停用').length, unit: '种', warn: true }
  ]
})

/** 同一药品的多规格行合并（行合并，减少重复、提升密度） */
const spanMap = computed(() => {
  const list = tableRows.value
  const res = {}
  let i = 0
  while (i < list.length) {
    const mid = list[i].masterId
    let j = i
    while (j < list.length && list[j].masterId === mid) j++
    const span = j - i
    for (let k = i; k < j; k++) res[k] = (k === i ? span : 0)
    i = j
  }
  return res
})
// 按药品维度合并的列（基础信息共享）
const MERGE_PROPS = new Set(['genericName', 'drugType', 'storageTemp', 'status', 'operation'])
function spanMethod({ rowIndex, column }) {
  if (MERGE_PROPS.has(column.property)) {
    const s = spanMap.value[rowIndex]
    if (s === 0) return { rowspan: 0, colspan: 0 }
    return { rowspan: s, colspan: 1 }
  }
  return { rowspan: 1, colspan: 1 }
}

function specCountTag(n) {
  return n === 1 ? { text: '单规格', type: 'info' } : { text: `多规格 · ${n}个`, type: 'primary' }
}
function typeTag(type) {
  if (type === '试验药') return ''
  if (type === '对照药') return 'warning'
  if (type === '安慰剂') return 'info'
  return 'success'
}
function tempTag(t) {
  return /冷藏|冷冻/.test(t || '') ? 'primary' : 'info'
}

/* ---------------- 详情弹窗（列放不下的字段集中展示） ---------------- */
const detailMaster = computed(() => allowed.value ? masterMap.value[recordKey.value] || null : null)
function openDetail(row) {
  if (!allowed.value || !row.master) return
  router.push({ query: { ...route.query, detail: 'dictionary-detail', record: row.master.masterId } })
}
const detailFields = computed(() => {
  const b = detailMaster.value?.base || {}
  return [
    { label: '通用名', value: b.genericName },
    { label: '英文名', value: b.englishName },
    { label: '商品名', value: b.brandName },
    { label: '药品类型', value: b.drugType },
    { label: '剂型', value: b.dosageForm },
    { label: '给药途径', value: b.route },
    { label: '储存条件', value: b.storageTemp },
    { label: '有效期', value: b.shelfLife ? `${b.shelfLife} ${b.shelfLifeUnit || '个月'}` : '' },
    { label: '用法用量', value: b.usage, span: 2 },
    { label: '适应症', value: b.indication, span: 2 },
    { label: '生产厂商', value: b.manufacturer },
    { label: '批准文号', value: b.approvalNo },
    { label: '申办方', value: b.sponsor },
    { label: '编码前缀', value: b.codePrefix },
    { label: '是否设盲', value: b.isBlinded },
    { label: '状态', value: b.status }
  ]
})

/* ---------------- 编辑弹窗（基础信息 + 规格） ---------------- */
const isEdit = ref(false)
const editingMasterId = ref('')
const form = ref({ base: {}, specs: [] })
const originalSnapshot = ref('')
const editorRole = ref('')
let initializedKey = ''
const editorAvailable = computed(() => allowed.value && !!editorRole.value && role.value === editorRole.value && (recordKey.value === 'new' || !!masterMap.value[recordKey.value]))
const { markBaseline } = useFormLeaveGuard(() => form.value, () => editorOpen.value, () => {})

function emptyBase() {
  const b = {}
  DRUG_BASE_FIELDS.forEach(f => { b[f] = '' })
  b.drugType = '试验药'
  b.storageTemp = '常温'
  b.isBlinded = '否'
  b.status = '启用'
  b.shelfLifeUnit = '个月'
  return b
}

function openCreate() {
  if (!allowed.value) return
  router.push({ query: { ...route.query, detail: 'dictionary-edit', record: 'new' } })
}

function openEdit(master) {
  if (!allowed.value || !master || !masterMap.value[master.masterId]) return
  router.push({ query: { ...route.query, detail: 'dictionary-edit', record: master.masterId } })
}

watch([editorOpen, recordKey, allowed], ([open]) => {
  if (!open) { initializedKey = ''; editorRole.value = ''; return }
  if (!open || !allowed.value) return
  if (initializedKey === recordKey.value) return
  const master = masterMap.value[recordKey.value]
  if (recordKey.value !== 'new' && !master) return
  initializedKey = recordKey.value
  editorRole.value = role.value
  isEdit.value = recordKey.value !== 'new'
  editingMasterId.value = isEdit.value ? recordKey.value : ''
  originalSnapshot.value = isEdit.value ? masterSnapshot(recordKey.value) : ''
  form.value = isEdit.value
    ? { base: { ...master.base }, specs: master.specs.map(s => ({ id: s.id, spec: s.spec, dose: s.dose, unit: s.unit })) }
    : { base: emptyBase(), specs: [{ id: '', spec: '', dose: '', unit: '瓶' }] }
  markBaseline()
}, { immediate: true })

function addSpecRow() {
  form.value.specs.push({ id: '', spec: '', dose: '', unit: '瓶' })
}
function removeSpecRow(idx) {
  form.value.specs.splice(idx, 1)
  if (!form.value.specs.length) form.value.specs.push({ id: '', spec: '', dose: '', unit: '瓶' })
}

/** 该规格编号是否已被下游使用（不可删除） */
function specInUse(id) {
  if (packagingSpecs.some(p => p.drugId === id && p.inStock)) return true
  if (blindingPackages.some(b => b.items.some(i => i.drugId === id))) return true
  if (repackRules.some(r => r.drugId === id)) return true
  if (drugDeliveryRows.some(d => d.items.some(i => i.drugId === id))) return true
  const e = drugDictionary.find(x => x.id === id)
  if (e && drugInventoryRows.some(r => r.drug === e.genericName && r.spec === e.spec)) return true
  return false
}

function saveMaster() {
  if (!editorOpen.value || !editorAvailable.value || (isEdit.value && (recordKey.value !== editingMasterId.value || masterSnapshot(editingMasterId.value) !== originalSnapshot.value))) return ElMessage.warning('药品记录已变化，请返回后重新打开')
  const base = form.value.base
  if (!String(base.genericName || '').trim()) return ElMessage.warning('请填写通用名')
  const specs = form.value.specs.filter(s => s.spec && s.spec.trim())
  if (!specs.length) return ElMessage.warning('请至少维护一个规格')

  if (isEdit.value) {
    const masterId = editingMasterId.value
    drugDictionary.filter(d => d.masterId === masterId).forEach(d => {
      DRUG_BASE_FIELDS.forEach(f => { d[f] = base[f] })
    })
    const existing = drugDictionary.filter(d => d.masterId === masterId)
    const keepIds = new Set(specs.map(s => s.id).filter(Boolean))
    for (const d of [...existing]) {
      if (!keepIds.has(d.id)) {
        if (specInUse(d.id)) {
          ElMessage.warning(`规格「${d.spec}」已被使用（入库/设盲/递送/备案），暂不删除`)
        } else {
          const i = drugDictionary.findIndex(x => x.id === d.id)
          if (i >= 0) drugDictionary.splice(i, 1)
        }
      }
    }
    specs.forEach(s => {
      if (s.id && existing.some(d => d.id === s.id)) {
        const d = drugDictionary.find(x => x.id === s.id)
        if (d) { d.spec = s.spec; d.dose = s.dose; d.unit = s.unit }
      } else {
        drugDictionary.push({ id: nextDrugId(), masterId, ...baseFieldsOf(base), spec: s.spec, dose: s.dose, unit: s.unit })
      }
    })
    ElMessage.success('药品基础信息已更新')
  } else {
    const masterId = nextMasterId()
    specs.forEach(s => {
      drugDictionary.push({ id: nextDrugId(), masterId, ...baseFieldsOf(base), spec: s.spec, dose: s.dose, unit: s.unit })
    })
    ElMessage.success('已新增药品（含规格）')
  }
  markBaseline()
  closePage()
}

async function deleteMaster(master) {
  if (!allowed.value) return
  const initiatingRole = role.value
  const snapshot = masterSnapshot(master.masterId)
  if (!masterMap.value[master.masterId]) return
  const used = master.specs.filter(s => specInUse(s.id))
  if (used.length) {
    return ElMessage.warning(`该药品含 ${used.length} 个已被使用的规格（入库/设盲/递送/备案），不可删除`)
  }
  try {
    await ElMessageBox.confirm(
      `确认删除药品「${master.base.genericName}」及其 ${master.specs.length} 个规格？`,
      '删除药品', { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' }
    )
  } catch { return }
  if (!allowed.value || role.value !== initiatingRole || masterSnapshot(master.masterId) !== snapshot || master.specs.some(s => specInUse(s.id))) return ElMessage.warning('角色、权限、药品或引用状态已变化，请重新检查')
  master.specs.forEach(s => {
    const i = drugDictionary.findIndex(x => x.id === s.id)
    if (i >= 0) drugDictionary.splice(i, 1)
  })
  ElMessage.success('已删除药品')
}

const { draft: tableFilterDraft, apply: confirmTableFilters } = useFilterDraft({ keyword, filterType })
</script>

<template>
  <div class="platform-settings-shell ctms-framed-route">
    <PlatformSecondaryMenu
      :items="visiblePlatformMenus"
      :active-key="'drugDictionary'"
      @change="router.push({ path: $event === 'drugDictionary' ? '/platform/drug-dictionary' : '/platform', query: { menu: $event } })"
    />
    <PageFrame v-show="allowed && !detailOpen && !editorOpen" class="platform-content-area">
    <PageHeader title="药品字典" />
      <div class="platform-content-header">
        <div class="platform-content-title">
          <strong>药品基础信息维护</strong>
          <span>共 {{ masterMap && Object.keys(masterMap).length }} 个药品品种 · {{ kpis[1].value }} 个包装规格 · 单中心原型（未区分多中心）</span>
        </div>
        <div class="platform-content-actions ctms-filter-strip">
          <el-input v-model="tableFilterDraft.keyword" clearable placeholder="搜索通用名 / 英文名 / 商品名 / 规格 / 适应症 / 申办方 / 厂商" class="management-search" :prefix-icon="Search" />
          <el-select v-model="tableFilterDraft.filterType" clearable placeholder="药品类型" class="management-select">
            <el-option v-for="t in drugTypeOptions" :key="t" :label="t" :value="t" />
          </el-select>
          <el-button type="primary" @click="confirmTableFilters">确定</el-button>
          <el-button type="primary" :icon="Plus" @click="openCreate">新增药品</el-button>
        </div>
      </div>

      <div class="dd-kpis">
        <div v-for="k in kpis" :key="k.label" class="dd-kpi" :class="{ warn: k.warn }">
          <span>{{ k.label }}</span><b>{{ k.value }}<em>{{ k.unit }}</em></b>
        </div>
      </div>

      <div class="platform-table-wrap">
        <TableScrollRegion label="药品字典表">
        <el-table data-ctms-table-id="dfb08466-1" :data="tableRows" border stripe size="small" :span-method="spanMethod" class="dd-table" row-key="id" empty-text="未找到匹配的药品">
          <el-table-column label="药品" min-width="200" prop="genericName">
            <template #default="scope">
              <div class="dd-name">
                <el-icon class="dd-ico"><Box /></el-icon>
                <div>
                  <strong>{{ scope.row.master?.base.genericName }}</strong>
                  <el-tag v-if="scope.row.master && scope.row.master.specs.length > 1" size="small" type="primary" effect="plain" class="dd-mt">{{ specCountTag(scope.row.master.specs.length).text }}</el-tag>
                  <div class="dd-sub">{{ scope.row.master?.base.englishName || '—' }} · {{ scope.row.master?.base.brandName || '—' }}</div>
                </div>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="类型" width="86" align="center" prop="drugType">
            <template #default="scope"><el-tag :type="typeTag(scope.row.master?.base.drugType)" effect="plain" size="small">{{ scope.row.master?.base.drugType }}</el-tag></template>
          </el-table-column>
          <el-table-column label="储存" width="110" align="center" prop="storageTemp">
            <template #default="scope"><el-tag :type="tempTag(scope.row.master?.base.storageTemp)" effect="plain" size="small"><el-icon><ColdDrink /></el-icon> {{ scope.row.master?.base.storageTemp }}</el-tag></template>
          </el-table-column>
          <el-table-column label="规格编号" width="104">
            <template #default="scope"><code class="dd-code">{{ scope.row.id }}</code></template>
          </el-table-column>
          <el-table-column prop="spec" label="包装规格" min-width="130" show-overflow-tooltip />
          <el-table-column prop="dose" label="剂量" width="86" align="center" />
          <el-table-column prop="unit" label="单位" width="72" align="center" />
          <el-table-column label="状态" width="76" align="center" prop="status" fixed="right">
            <template #default="scope"><el-tag :type="scope.row.master?.base.status === '启用' ? 'success' : 'info'" effect="plain" size="small">{{ scope.row.master?.base.status }}</el-tag></template>
          </el-table-column>
          <el-table-column label="操作" width="168" align="center" prop="operation" fixed="right">
            <template #default="scope">
              <span class="dd-action-object">{{ scope.row.master?.base.genericName }}</span>
              <el-button type="primary" text   size="small" :aria-label="`查看药品 ${scope.row.master?.base.genericName}`" :icon="View" @click="openDetail(scope.row)">详情</el-button>
              <el-button type="primary" text   size="small" :aria-label="`编辑药品 ${scope.row.master?.base.genericName}`" :icon="Edit" @click="openEdit(scope.row.master)">编辑</el-button>
              <el-button type="primary" text   size="small" :aria-label="`删除药品 ${scope.row.master?.base.genericName}`" :icon="Delete" @click="deleteMaster(scope.row.master)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>
        </TableScrollRegion>
      </div>
    </PageFrame>

    <PageFrame kind="workspace" v-if="detailOpen" class="dd-page">
      <PageHeader title="药品详情"><template #back><PageBackButton @click="closePage">返回药品字典</PageBackButton></template></PageHeader>
      <template v-if="detailMaster">
        <el-descriptions :column="2" border size="small" class="dd-detail">
          <el-descriptions-item v-for="f in detailFields" :key="f.label" :label="f.label" :span="f.span || 1">
            {{ f.value || '—' }}
          </el-descriptions-item>
        </el-descriptions>
        <div class="dd-detail-title">包装规格（{{ detailMaster.specs.length }}）</div>
        <TableScrollRegion label="药品规格表">
        <el-table data-ctms-table-id="dfb08466-2" :data="detailMaster.specs" border size="small">
          <el-table-column type="index" label="序号" width="56" align="center" />
          <el-table-column prop="id" label="规格编号" width="104">
            <template #default="scope"><code class="dd-code">{{ scope.row.id }}</code></template>
          </el-table-column>
          <el-table-column prop="spec" label="包装规格" min-width="130" />
          <el-table-column prop="dose" label="剂量" width="90" />
          <el-table-column prop="unit" label="最小单位" width="90" align="center" />
        </el-table>
        </TableScrollRegion>
      </template>
      <el-empty v-else description="药品不存在、已被移除或无权访问" />
    </PageFrame>

    <PageFrame kind="workspace" v-if="editorOpen" class="dd-page">
      <PageHeader :title="recordKey === 'new' ? '新增药品' : '编辑药品基础信息'"><template #back><PageBackButton @click="closePage">返回药品字典</PageBackButton></template></PageHeader>
      <el-form v-if="editorAvailable" :model="form.base" label-width="92px" class="dd-form">
        <div class="dd-form-title">基础信息（同药品各规格共享）</div>
        <el-row :gutter="14">
          <el-col :span="12">
            <el-form-item label="通用名" required><el-input v-model="form.base.genericName" placeholder="如：Rituximab" /></el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="英文名"><el-input v-model="form.base.englishName" placeholder="如：Rituximab Injection" /></el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="14">
          <el-col :span="12">
            <el-form-item label="商品名"><el-input v-model="form.base.brandName" placeholder="如：美罗华" /></el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="药品类型" required>
              <el-select v-model="form.base.drugType" style="width:100%">
                <el-option v-for="t in drugTypeOptions" :key="t" :label="t" :value="t" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="14">
          <el-col :span="8">
            <el-form-item label="剂型">
              <el-select v-model="form.base.dosageForm" filterable clearable allow-create default-first-option style="width:100%">
                <el-option v-for="f in DRUG_DOSAGE_FORMS" :key="f" :label="f" :value="f" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="储存条件">
              <el-select v-model="form.base.storageTemp" clearable style="width:100%">
                <el-option v-for="t in DRUG_STORAGE_TEMPS" :key="t" :label="t" :value="t" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="是否设盲">
              <el-radio-group v-model="form.base.isBlinded">
                <el-radio value="是">是</el-radio>
                <el-radio value="否">否</el-radio>
              </el-radio-group>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="14">
          <el-col :span="8">
            <el-form-item label="生产厂商">
              <el-select v-model="form.base.manufacturer" filterable clearable allow-create default-first-option style="width:100%" placeholder="从公司管理选择">
                <el-option v-for="m in manufacturerOptions" :key="m" :label="m" :value="m" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="批准文号"><el-input v-model="form.base.approvalNo" placeholder="国药准字H/S/J…" /></el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="有效期">
              <div class="dd-shelf">
                <el-input-number v-model="form.base.shelfLife" :min="0" :precision="0" :controls="false" placeholder="数值" class="dd-shelf-num" />
                <el-select v-model="form.base.shelfLifeUnit" class="dd-shelf-unit">
                  <el-option v-for="u in DRUG_SHELF_LIFE_UNITS" :key="u" :label="u" :value="u" />
                </el-select>
              </div>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="14">
          <el-col :span="24">
            <el-form-item label="用法用量"><el-input v-model="form.base.usage" type="textarea" :rows="2" placeholder="如：静脉输注，每次 200mg，每 3 周一次（Q3W）" /></el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="14">
          <el-col :span="8">
            <el-form-item label="给药途径">
              <el-select v-model="form.base.route" filterable clearable allow-create default-first-option style="width:100%" placeholder="如：静脉滴注">
                <el-option v-for="r in DRUG_ROUTES" :key="r" :label="r" :value="r" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="16">
            <el-form-item label="适应症"><el-input v-model="form.base.indication" placeholder="如：晚期实体瘤（I 期剂量递增）" /></el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="14">
          <el-col :span="12">
            <el-form-item label="申办方">
              <el-select v-model="form.base.sponsor" filterable clearable allow-create default-first-option style="width:100%" placeholder="可留空，或从申办方列表选择">
                <el-option v-for="s in DRUG_SPONSORS" :key="s" :label="s" :value="s" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="编码前缀"><el-input v-model="form.base.codePrefix" placeholder="如：KX（有编码药物随机码前缀）" /></el-form-item>
          </el-col>
          <el-col :span="4" class="dd-status-col">
            <el-form-item label="状态">
              <el-radio-group v-model="form.base.status">
                <el-radio value="启用">启用</el-radio>
                <el-radio value="停用">停用</el-radio>
              </el-radio-group>
            </el-form-item>
          </el-col>
        </el-row>

        <div class="dd-form-title dd-form-title2">
          包装规格
          <el-button size="small" type="primary" plain :icon="DocumentAdd" @click="addSpecRow">新增规格</el-button>
          <span class="dd-hint">同一药品维护多个规格即为「多规格」（如 25/50/100mg）</span>
        </div>
        <TableScrollRegion label="编辑药品规格表">
        <el-table data-ctms-table-id="dfb08466-3" :data="form.specs" border size="small" class="dd-spec-edit">
          <el-table-column type="index" label="序号" width="56" align="center" />
          <el-table-column label="包装规格" min-width="150">
            <template #default="scope"><el-input v-model="scope.row.spec" placeholder="如：50mg/瓶" /></template>
          </el-table-column>
          <el-table-column label="剂量" width="110">
            <template #default="scope"><el-input v-model="scope.row.dose" placeholder="如：50mg" /></template>
          </el-table-column>
          <el-table-column label="最小单位" width="120">
            <template #default="scope">
              <el-select v-model="scope.row.unit" filterable allow-create default-first-option style="width:100%">
                <el-option v-for="u in DRUG_UNIT_OPTIONS" :key="u" :label="u" :value="u" />
              </el-select>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="80" align="center">
            <template #default="scope">
              <span class="dd-spec-object">第 {{ scope.$index + 1 }} 条<br>{{ scope.row.spec || '未填写规格' }}</span>
              <el-button type="primary" text   size="small" :aria-label="`删除第 ${scope.$index + 1} 条规格`" :icon="Delete" @click="removeSpecRow(scope.$index)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>
        </TableScrollRegion>
      </el-form>
      <div class="dd-page-actions">
        <el-button @click="closePage">返回</el-button>
        <el-button v-if="editorAvailable" type="primary" @click="saveMaster">保存</el-button>
      </div>
      <el-empty v-if="!editorAvailable" :description="editorRole && role !== editorRole ? '角色已变化，请切回原角色继续编辑' : '药品不存在、已被移除或无权访问'" />
    </PageFrame>
    <el-empty v-if="!allowed && !detailOpen && !editorOpen" description="当前角色无权访问药品字典" />
  </div>
</template>

<style scoped>
.dd-page { min-height: 0; overflow: auto; background: var(--ctms-page-bg); }
.dd-page-actions { display: flex; gap: 8px; margin-top: 24px; }

.platform-content-area {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}
.platform-content-header {
  height: 54px;
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 0 20px;
  border-bottom: 1px solid #e4e8ed;
  background: #f8fafc;
  flex-shrink: 0;
}
.platform-content-title { display: flex; flex-direction: column; gap: 2px; }
.platform-content-title strong { font-size: 14px; color: #1a2332; }
.platform-content-title span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #8a9199; }
.platform-content-actions { display: flex; align-items: center; gap: 8px; margin-left: auto; }

.dd-kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; padding: 16px 16px 0; }
.dd-kpi { background: #fff; border-radius: 8px; padding: 12px 16px; box-shadow: 0 1px 4px rgba(0,0,0,0.06); }
.dd-kpi.warn b { color: var(--ctms-warning); }
.dd-kpi span { font-size: 12px; color: var(--ctms-text-2); }
.dd-kpi b { display: block; margin-top: 4px; font-size: 20px; color: #24242d; }
.dd-kpi b em { font-style: normal; font-size: 12px; color: var(--ctms-text-2); margin-left: 3px; font-weight: 400; }

.platform-table-wrap { flex: 1; min-height: 0; overflow: auto; padding: 16px; }
.dd-table { width: 100%; }
.dd-action-object { display: none; }
.dd-spec-object { display: none; }

.dd-name { display: flex; align-items: center; gap: 8px; }
.dd-ico { font-size: 18px; color: #0066f2; background: #e8f1fe; border-radius: 6px; padding: 5px; flex-shrink: 0; }
.dd-name strong { font-size: 14px; color: #1a2332; }
.dd-mt { margin-left: 6px; }
.dd-sub { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); margin-top: 2px; }
.dd-code { font-family: ui-monospace, Menlo, Consolas, monospace; color: #0066f2; font-size: 12px; }

.dd-detail { margin-bottom: 14px; }
.dd-detail-title { font-size: 13px; font-weight: 600; color: #24242d; margin: 16px 0 8px; padding-left: 8px; border-left: 3px solid #0066f2; }

.dd-form-title { font-size: 13px; font-weight: 600; color: #24242d; margin: 4px 0 10px; padding-left: 8px; border-left: 3px solid #0066f2; }
.dd-form-title2 { display: flex; align-items: center; gap: 10px; margin-top: 18px; }
.dd-hint { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); font-weight: 400; }
.dd-spec-edit { margin-top: 6px; }
.dd-shelf { display: flex; gap: 6px; width: 100%; }
.dd-shelf-num { flex: 1; min-width: 0; width: 100%; }
.dd-shelf-num :deep(.el-input) { width: 100%; }
.dd-shelf-unit { width: 84px; flex-shrink: 0; }
@media (max-width: 1280px) { .dd-page :deep(.dd-status-col) { max-width: 100%; flex: 0 0 100%; } }
@media (max-width: 767px) { .dd-page :deep(.el-col) { max-width: 100%; flex: 0 0 100%; } .platform-content-header { height: auto; flex-wrap: wrap; padding: 12px; } .platform-content-actions { flex-wrap: wrap; margin-left: 0; } .dd-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } .dd-action-object, .dd-spec-object { display: block; font-size: var(--ctms-fs-aux); color: var(--ctms-text-2); overflow-wrap: anywhere; line-height: var(--ctms-lh-aux); } }
</style>
