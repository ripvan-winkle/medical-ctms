<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { downloadCsv } from '../../../utils/csvExport.js'
import { computed, reactive, ref, toRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { nowText } from '../../../utils/datetime.js'
import { ElMessage } from 'element-plus'
import { Search, Download, Edit, UploadFilled } from '@element-plus/icons-vue'
import SampleManualEntryDialog from '../dialogs/SampleManualEntryDialog.vue'
import SampleImportDialog from '../dialogs/SampleImportDialog.vue'
import { SAMPLE_TYPES, SAMPLE_STATUS, STORAGE_CONDITIONS, FLOW_OPERATIONS, DATA_SOURCES } from '../../../data/sampleManagement.js'
import { logAudit } from '../../../data/recruitmentAudit.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import SearchPanel from '../../common/SearchPanel.vue'
import { useWorkspaceProject } from '../../../composables/useWorkspaceProject.js'
import { useSubjectManagement } from '../../../composables/useSubjectManagement.js'
import { sampleBelongsToProject, uniqueSubjectsForProject, sampleEntryError, sampleBatchEntryError, uniqueSampleById, sampleOperationContextValid } from '../../../utils/sampleScope.js'
import { sampleStore } from '../../../data/sampleStore.js'
import { projectRows } from '../../../data/projectManagement.js'
import { hasUniqueMeetingProject } from '../../../utils/meetingScope.js'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
import { useRoleListState } from '../../../composables/useRoleListState.js'
import { currentAccount, defaultRolePermissionKeys, userRows } from '../../../data/platformManagement.js'
import { formatSampleLocation } from '../../../utils/sampleLocation.js'
import TableScrollRegion from '../../common/TableScrollRegion.vue'

const { role } = useRoleManagement()
const props = defineProps({ allowed: { type: Boolean, default: true } })
const { projectId, projectNo, currentProject } = useWorkspaceProject()
const validScope = computed(() => props.allowed && hasUniqueMeetingProject(projectRows, projectId.value, projectNo.value))
const canEditInventory = computed(() => validScope.value && (defaultRolePermissionKeys[role.value] || []).includes('sample.inventory.edit'))
const { subjects } = useSubjectManagement()
const route = useRoute()
const router = useRouter()
const ownerPath = route.path
const inventoryActive = computed(() => route.path === ownerPath && route.query.view === 'inventory')

/**
 * 筛选两段式（对齐规范 p6 的显式提交）：面板改 draft，点「查询」才写进 applied
 */
const EMPTY_FILTER = { keyword: '', status: '', type: '', condition: '' }
const applied = reactive({ ...EMPTY_FILTER })
const draft = reactive({ ...EMPTY_FILTER })
const searchOpen = ref(true)
useRoleListState(role, JSON.stringify([currentAccount, String(projectId.value || ''), 'sample', 'inventory']), {
  ...Object.fromEntries(Object.keys(EMPTY_FILTER).map(key => [`applied.${key}`, toRef(applied, key)])),
  ...Object.fromEntries(Object.keys(EMPTY_FILTER).map(key => [`draft.${key}`, toRef(draft, key)])),
  searchOpen
})

function applyFilter() { Object.assign(applied, draft) }
function resetFilter() {
  Object.assign(draft, EMPTY_FILTER)
  Object.assign(applied, EMPTY_FILTER)
}

const drawerVisible = computed(() => inventoryActive.value && route.query.detail === 'sample')
const manualOpen = computed(() => inventoryActive.value && route.query.detail === 'sample-new')
const manualEditorMounted = ref(false)
watch([manualOpen, canEditInventory], ([open, allowed]) => {
  if (!open) manualEditorMounted.value = false
  else if (allowed) manualEditorMounted.value = true
}, { immediate: true, flush: 'sync' })
const importOpen = computed(() => inventoryActive.value && route.query.detail === 'sample-import')
const importEditor = ref(null)
const importEditorMounted = ref(false)
watch([importOpen, canEditInventory], ([open, allowed]) => {
  if (!open) importEditorMounted.value = false
  else if (allowed) importEditorMounted.value = true
}, { immediate: true, flush: 'sync' })
const manualEditor = ref(null)
function openManual() { if (canEditInventory.value) router.push({ query: { ...route.query, detail: 'sample-new' } }) }
function openImport() { if (canEditInventory.value) router.push({ query: { ...route.query, detail: 'sample-import' } }) }
const scoped = computed(() => validScope.value ? sampleStore.value.filter(sample => sampleBelongsToProject(sample, subjects.value, projectNo.value)) : [])
const active = computed(() => {
  const row = drawerVisible.value ? uniqueSampleById(sampleStore.value, route.query.record) : null
  return row && scoped.value.includes(row) ? row : null
})
const subjectOptions = computed(() => validScope.value ? uniqueSubjectsForProject(subjects.value, projectNo.value).map(subject => subject.screenNo) : [])
const existingIds = computed(() => sampleStore.value.map(sample => String(sample.id)))

/* ---------- 手工录入 / Excel 导入 ---------- */
const siteOptions = computed(() => [...new Set(scoped.value.map(s => s.site))])

function onManualSubmit({ record, projectNo: openedProjectNo }) {
  const error = sampleEntryError(record, subjects.value, sampleStore.value, projectNo.value, openedProjectNo, canEditInventory.value)
  if (error) return ElMessage.warning(error)
  sampleStore.value.unshift(record)
  logAudit({ operator: currentAccount || '未知账号', role: role.value || '当前角色', action: '样本录入', target: `${record.id} / ${record.subjectNo}`, detail: `手工录入 · ${record.type} · ${record.visit} · ${record.site} · 采集人 ${record.collectedBy || '未填写'}` }, projectNo.value)
  manualEditor.value?.markSaved()
  ElMessage.success(`已模拟录入样本 ${record.id} 并标记为在库`)
  closeDetail()
}
function onImportSubmit({ records, projectNo: openedProjectNo, filename, failedCount }) {
  const error = sampleBatchEntryError(records, subjects.value, sampleStore.value, projectNo.value, openedProjectNo, canEditInventory.value)
  if (error) return ElMessage.warning(error)
  sampleStore.value.unshift(...records)
  logAudit({ operator: currentAccount || '未知账号', role: role.value || '当前角色', action: '样本批量导入', target: filename, detail: `模拟数据，未读取文件内容；导入 ${records.length} 行 / 未通过 ${failedCount} 行` }, projectNo.value)
  importEditor.value?.markSaved()
  closeDetail()
  ElMessage.success(`已模拟导入 ${records.length} 条样本`)
}

/* ---------- 流转操作 ---------- */
const opVisible = computed(() => inventoryActive.value && route.query.detail === 'sample-operation')
const opSample = ref(null)
const opDef = ref(null)
let opContext = null
const opForm = reactive({ source: '扫码登记', operator: '', place: '', note: '', temp: '' })
const { markBaseline: markOpBaseline } = useFormLeaveGuard(opForm, () => opVisible.value, () => {})
const opAllowed = computed(() => opVisible.value && !!opDef.value && sampleOperationContextValid({ sample: opSample.value, samples: sampleStore.value, subjects: subjects.value, projectNo: projectNo.value, openedProjectNo: opContext?.projectNo, role: role.value, openedRole: opContext?.role, snapshot: opContext?.snapshot, allowed: canEditInventory.value }))

/** 当前样本可执行的操作 */
function opsFor(s) {
  return FLOW_OPERATIONS.filter(o => o.from.includes(s.status))
}
function openOp(sample, op) {
  if (!canEditInventory.value || uniqueSampleById(sampleStore.value, sample?.id) !== sample || !scoped.value.includes(sample) || !opsFor(sample).some(item => item.key === op.key)) return ElMessage.warning('样本不存在、编号不唯一或状态已变化')
  router.push({ query: { ...route.query, detail: 'sample-operation', record: String(sample.id), mode: op.key } })
}
let opIdentity = ''
watch([opVisible, () => route.fullPath, canEditInventory, scoped], ([open, path]) => {
  if (!open) { opIdentity = ''; opSample.value = null; opDef.value = null; opContext = null; return }
  if (opIdentity === path) return
  opIdentity = ''
  opSample.value = null
  opDef.value = null
  opContext = null
  const sample = uniqueSampleById(sampleStore.value, route.query.record)
  const op = FLOW_OPERATIONS.find(item => item.key === route.query.mode)
  if (!canEditInventory.value || !sample || !scoped.value.includes(sample) || !op || !opsFor(sample).includes(op)) return
  opIdentity = path
  opContext = { projectNo: projectNo.value, role: role.value, snapshot: JSON.stringify(sample) }
  opSample.value = sample
  opDef.value = op
  opForm.source = op.key === 'store' || op.key === 'out' ? '扫码登记' : '接口自动回传'
  opForm.operator = userRows.find(user => user.account === currentAccount)?.name || currentAccount || ''
  opForm.place = op.key === 'store' ? (sample.location || '-80℃冰箱 A-03') : (op.key === 'transfer' ? '杭州→上海' : '中心实验室')
  opForm.note = ''
  opForm.temp = ''
  markOpBaseline()
}, { immediate: true, flush: 'sync' })
function submitOp() {
  const s = opSample.value
  const op = opDef.value
  if (!op || !sampleOperationContextValid({ sample: s, samples: sampleStore.value, subjects: subjects.value, projectNo: projectNo.value, openedProjectNo: opContext?.projectNo, role: role.value, openedRole: opContext?.role, snapshot: opContext?.snapshot, allowed: canEditInventory.value }) || !opsFor(s).some(item => item.key === op.key)) return ElMessage.warning('项目、权限或样本已变化，请重新打开')
  if (!opForm.operator.trim()) return ElMessage.warning('请填写操作人')
  s.status = op.to
  if (!Array.isArray(s.custody)) s.custody = []
  s.custody.push({
    time: nowText(),
    action: op.label,
    operator: opForm.operator,
    place: opForm.place || '—',
    note: `[${opForm.source}]${opForm.temp ? ' 冷链记录 ' + opForm.temp + '；' : ' '}${opForm.note || '按标准流程执行'}`
  })
  s.dataSource = opForm.source
  logAudit({
    operator: currentAccount || '未知账号',
    role: role.value || '当前角色',
    action: op.key === 'store' ? '样本入库' : op.key === 'out' ? '样本出库' : op.key === 'transfer' ? '样本转运' : '样本接收',
    target: `${s.id} / ${s.subjectNo}`,
    detail: `${op.label} · 来源 ${opForm.source} · 操作人 ${opForm.operator}${opForm.place ? ' · ' + opForm.place : ''}`
  }, projectNo.value)
  markOpBaseline()
  closeDetail()
  ElMessage.success(`${s.id} 已记录模拟${op.label}，仅在当前会话有效`)
}

const rows = computed(() => scoped.value.filter(s => {
  if (applied.status && s.status !== applied.status) return false
  if (applied.type && s.type !== applied.type) return false
  if (applied.condition && s.condition !== applied.condition) return false
  const k = applied.keyword.trim().toLowerCase()
  if (k && ![s.id, s.subjectNo, s.maskedName, s.site, s.purpose].some(v => String(v || '').toLowerCase().includes(k))) return false
  return true
}))

function statusType(s) {
  if (s === '在库') return 'success'
  if (s === '已销毁') return 'info'
  if (s === '运输中') return 'warning'
  if (s === '已返还') return 'info'
  if (s === '已出库') return 'primary'
  return 'info'
}
function openDetail(row) {
  if (!validScope.value || uniqueSampleById(sampleStore.value, row?.id) !== row || !sampleBelongsToProject(row, subjects.value, projectNo.value)) return ElMessage.warning('样本不存在或编号不唯一')
  router.push({ query: { ...route.query, detail: 'sample', record: String(row.id) } })
}
function closeDetail() {
  const { detail, record, tab, mode, ...query } = route.query
  router.replace({ query })
}
watch(active, row => {
  if (row) logAudit({ operator: currentAccount || '未知账号', role: role.value || '当前角色', action: '查看样本详情', target: `${row.id} / ${row.subjectNo}`, detail: `${row.type} · ${row.visit} · ${row.status}` }, projectNo.value)
}, { immediate: true })
/** 导出台账（CSV，按当前筛选结果） */
function exportLedger() {
  if (!validScope.value || !rows.value.length) return ElMessage.warning('当前项目没有可导出的样本')
  const header = ['样本编号', '试验参与者', '访视', '样本类型', '采集时间', '采集机构', '用途', '状态', '存储位置']
  const body = rows.value.map(s => [s.id, s.subjectNo, s.visit, s.type, s.collectedAt, s.site, s.purpose, s.status, s.location])
  downloadCsv('生物样本台账.csv', header, body)
  const exportedCount = rows.value.length
  logAudit({ operator: currentAccount || '未知账号', action: '导出样本清单', target: '样本台账', detail: `导出 ${exportedCount} 条`, role: role.value || '当前角色' }, projectNo.value)
  ElMessage.success(`已导出 ${exportedCount} 条样本记录`)
}
</script>

<template>
  <PageFrame v-show="!drawerVisible && !manualOpen && !importOpen && !opVisible" class="si-view">
    <PageHeader title="样本库存" />
    <div class="si-card">
      <el-alert v-if="!validScope" title="当前项目不存在、编号不唯一或无权查看样本。" type="warning" :closable="false" show-icon />
      <template v-else>
      <div class="si-toolbar">
        <span class="si-count">共 {{ rows.length }} 管</span>
        <div class="si-spacer"></div>
        <el-button :disabled="!canEditInventory" :icon="Edit" @click="openManual">手工录入</el-button>
        <el-button :disabled="!canEditInventory" :icon="UploadFilled" @click="openImport">Excel 导入</el-button>
        <el-button type="primary" :icon="Download" @click="exportLedger">导出台账</el-button>
      </div>

      <el-alert title="当前为前端会话模拟，会话变更刷新后重置；仅展示可通过试验参与者编号唯一归属当前项目的样本，无法归属的历史样本不显示。" type="info" :closable="false" show-icon />
      <SearchPanel v-model:open="searchOpen" @query="applyFilter" @reset="resetFilter">
        <el-input v-model="draft.keyword" clearable placeholder="样本编号 / 试验参与者 / 中心" :prefix-icon="Search" style="width: 220px" />
        <el-select v-if="searchOpen" v-model="draft.status" clearable placeholder="状态" style="width: 130px">
          <el-option v-for="s in SAMPLE_STATUS" :key="s" :label="s" :value="s" />
        </el-select>
        <el-select v-if="searchOpen" v-model="draft.type" clearable placeholder="样本类型" style="width: 140px">
          <el-option v-for="t in SAMPLE_TYPES" :key="t" :label="t" :value="t" />
        </el-select>
        <el-select v-if="searchOpen" v-model="draft.condition" clearable placeholder="保存条件" style="width: 150px">
          <el-option v-for="c in STORAGE_CONDITIONS" :key="c" :label="c" :value="c" />
        </el-select>
      </SearchPanel>

      <TableScrollRegion class="si-table-region" label="样本台账表">
      <el-table data-ctms-table-id="9e02fe70-1" :data="rows" border stripe size="small" class="project-display-table si-table" @row-click="openDetail">
        <el-table-column type="index" label="序号" width="58" align="center" />
        <el-table-column prop="id" label="样本编号" width="140" fixed="left" />
        <el-table-column prop="subjectNo" label="试验参与者" width="110" />
        <el-table-column prop="visit" label="访视" width="120" />
        <el-table-column label="类型/量" width="120">
          <template #default="scope">{{ scope.row.type }} · {{ scope.row.volume }}</template>
        </el-table-column>
        <el-table-column prop="collectedAt" label="采集时间" width="150" />
        <el-table-column prop="site" label="采集机构" min-width="150" show-overflow-tooltip />
        <el-table-column label="保存条件" width="120" align="center">
          <template #default="scope"><el-tag effect="plain" size="small" type="info">{{ scope.row.condition }}</el-tag></template>
        </el-table-column>
        <el-table-column label="存储位置" min-width="180">
          <template #default="scope">
            {{ formatSampleLocation(scope.row) }}
          </template>
        </el-table-column>
        <el-table-column prop="purpose" label="用途" min-width="150" show-overflow-tooltip />
        <el-table-column label="数据来源" width="130" align="center" fixed="right">
          <template #default="scope">
            <el-tag size="small" effect="plain" :type="scope.row.dataSource === '手工录入' || scope.row.dataSource === 'Excel 导入' ? 'warning' : 'success'">
              {{ scope.row.dataSource || '接口自动回传' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="96" align="center" fixed="right">
          <template #default="scope"><el-tag :type="statusType(scope.row.status)" effect="plain" size="small">{{ scope.row.status }}</el-tag></template>
        </el-table-column>
        <el-table-column label="流转操作" width="210" align="center" fixed="right">
          <template #default="scope">
            <span class="si-action-object">{{ scope.row.id }}</span>
            <el-button link type="primary" size="small" :aria-label="`查看样本 ${scope.row.id}`" @click.stop="openDetail(scope.row)">详情</el-button>
            <el-button
              v-for="op in (canEditInventory ? opsFor(scope.row) : [])"
              :key="op.key"
              link
              type="primary"
              size="small"
              :aria-label="`${op.label}样本 ${scope.row.id}`"
              @click.stop="openOp(scope.row, op)"
            >{{ op.label }}</el-button>
          </template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>
      </template>
    </div>

  </PageFrame>
    <PageFrame kind="workspace" v-if="opVisible" class="sample-detail-page">
      <PageHeader :title="opAllowed ? `流转操作 · ${opDef.label} · ${opSample.id}` : '流转操作'"><template #back><PageBackButton @click="closeDetail">返回样本台账</PageBackButton></template></PageHeader>
      <el-empty v-if="!opSample" description="样本不存在、编号不唯一、操作不可用或当前角色无权操作" />
      <el-alert v-if="opSample && !opAllowed" title="项目、角色或样本已变化，草稿已保留" type="warning" :closable="false" />
      <div v-show="opAllowed" v-if="opSample && opDef" class="sample-detail-card">
        <div class="si-op-head">
          <span>{{ opSample.subjectNo }} {{ opSample.maskedName }} · {{ opSample.type }}</span>
          <span class="si-op-flow">{{ opSample.status }} → <b>{{ opDef.to }}</b></span>
        </div>
        <el-form label-position="top">
          <el-form-item label="数据来源（记录怎么进到 CTMS）">
            <el-radio-group v-model="opForm.source">
              <el-radio v-for="d in DATA_SOURCES" :key="d" :value="d">{{ d }}</el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item label="操作人" required>
            <el-input v-model="opForm.operator" placeholder="如：示例受试者020(CRC)" />
          </el-form-item>
          <el-form-item :label="opDef.key === 'store' ? '入库位置' : opDef.key === 'transfer' ? '转运路线' : '去向 / 接收方'">
            <el-input v-model="opForm.place" :placeholder="opDef.key === 'store' ? '如：-80℃冰箱 A-03 / BOX-012 / C5' : '如：杭州→上海 / 中心实验室'" />
          </el-form-item>
          <el-form-item label="冷链记录（温度 / 记录仪编号）">
            <el-input v-model="opForm.temp" placeholder="如：-79.2℃ · 记录仪 T-0021" />
          </el-form-item>
          <el-form-item label="备注">
            <el-input v-model="opForm.note" type="textarea" :rows="2" placeholder="如：干冰运输，样本无超温" />
          </el-form-item>
        </el-form>
        <el-alert type="info" :closable="false" show-icon>
          <template #title>模拟操作会写入本会话的流转追溯和审计留痕</template>
          <span>本页数据为前端模拟，刷新后重置；审计记录登记账号，操作人可按实际情况填写。</span>
        </el-alert>
      </div>
      <div v-if="opSample" class="sample-operation-actions">
        <el-button @click="closeDetail">取消</el-button>
        <el-button type="primary" :disabled="!opAllowed" @click="submitOp">确认{{ opAllowed ? opDef.label : '' }}</el-button>
      </div>
    </PageFrame>

    <PageFrame kind="workspace" v-if="drawerVisible" class="sample-detail-page">
      <PageHeader :title="active ? `样本详情 · ${active.id}` : '样本详情'"><template #back><PageBackButton @click="closeDetail">返回样本台账</PageBackButton></template></PageHeader>
      <div v-if="active" class="sample-detail-card">
        <div class="si-detail-head">
          <div>
            <strong>{{ active.subjectNo }} {{ active.maskedName }}</strong>
            <span>{{ active.visit }} · {{ active.site }}</span>
          </div>
          <el-tag :type="statusType(active.status)" effect="plain" size="small">{{ active.status }}</el-tag>
        </div>

        <div class="si-kv">
          <span class="k">样本编号</span><span class="v">{{ active.id }}</span>
          <span class="k">类型 / 采集量</span><span class="v">{{ active.type }} · {{ active.volume }}</span>
          <span class="k">采集时间</span><span class="v">{{ active.collectedAt }}</span>
          <span class="k">采集人</span><span class="v">{{ active.collectedBy || '未填写' }}</span>
          <span class="k">处理</span><span class="v">{{ active.processed ? active.processNote + '（' + active.processedAt + '）' : '未处理' }}</span>
          <span class="k">保存条件</span><span class="v">{{ active.condition }}</span>
          <span class="k">存储位置</span><span class="v">{{ formatSampleLocation(active) }}</span>
          <span class="k">有效期至</span><span class="v">{{ active.expiry }}</span>
          <span class="k">用途</span><span class="v">{{ active.purpose }}</span>
          <span class="k">遗传资源合规</span><span class="v">{{ active.hgrc }}</span>
        </div>

        <div class="si-block-title">流转追溯（Chain of Custody）</div>
        <div v-if="active.custody && active.custody.length" class="si-timeline">
          <div v-for="(c, i) in active.custody" :key="i" class="si-tl-item">
            <div class="si-tl-dot"></div>
            <div class="si-tl-body">
              <b>{{ c.action }}</b>
              <span class="si-tl-time">{{ c.time }} · {{ c.operator }}</span>
              <span class="si-tl-place">{{ c.place }}</span>
              <span class="si-tl-note">{{ c.note }}</span>
            </div>
          </div>
        </div>
        <el-empty v-else description="暂无流转记录" :image-size="60" />

        <el-alert type="info" :closable="false" show-icon class="si-note">
          <template #title>可追溯要求</template>
          <span>依据《人类遗传资源管理条例实施细则》第十五条，人类遗传资源管理信息应<b>可追溯、可查询</b>；本页记录仅为会话模拟，会话变更刷新后重置，不可作为真实稽查依据。</span>
        </el-alert>
      </div>
      <el-empty v-else description="样本不存在、所属项目不匹配或当前页面不可访问" />
    </PageFrame>

    <SampleManualEntryDialog v-if="manualOpen && manualEditorMounted" :key="route.path" ref="manualEditor" :available="canEditInventory" :project-no="projectNo" :sites="siteOptions" :subject-options="subjectOptions" :existing-ids="existingIds" @close="closeDetail" @submit="onManualSubmit" />
    <PageFrame kind="workspace" v-else-if="manualOpen" class="sample-detail-page">
    <PageHeader title="手工录入样本"><template #back><PageBackButton @click="closeDetail">返回样本台账</PageBackButton></template></PageHeader><el-empty description="当前项目无法确认或当前角色无权录入样本" /></PageFrame>
    <SampleImportDialog v-if="importOpen && importEditorMounted" :key="route.path" ref="importEditor" :model-value="true" :available="canEditInventory" :sites="siteOptions" :subject-options="subjectOptions" :existing-ids="existingIds" @update:model-value="closeDetail" @submit="onImportSubmit" />
    <PageFrame kind="workspace" v-else-if="importOpen" class="sample-detail-page">
    <PageHeader title="导入样本"><template #back><PageBackButton @click="closeDetail">返回样本台账</PageBackButton></template></PageHeader><el-empty description="当前项目无法确认或当前角色无权导入样本" /></PageFrame>
</template>

<style scoped>
.sample-detail-page { height: 100%; min-height: 0; overflow: auto; background: var(--ctms-page-bg); }
.sample-detail-card { padding: 20px; background: #fff; border: 1px solid var(--ctms-border); border-radius: var(--ctms-radius-card); }
.sample-operation-actions { display: flex; justify-content: flex-end; gap: 8px; padding: 16px 0; }
.sample-operation-actions :deep(.el-button + .el-button) { margin-left: 0; }
@media (max-width: 767px) { .sample-detail-card { padding: 12px; } .si-detail-head { flex-wrap: wrap; } }

.si-view { height: 100%; min-height: 0; overflow: hidden; }
.si-card { background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; overflow: hidden; height: 100%; display: flex; flex-direction: column; }
.si-card > .el-alert, .si-toolbar { flex-shrink: 0; }
.si-toolbar { display: flex; align-items: center; gap: 9px; padding: 10px 13px; border-bottom: 1px solid #e6e6e7; flex-wrap: wrap; }
.si-spacer { flex: 1; }
.si-count { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.si-table-region { flex: 1 1 0; min-height: 0; display: flex; }
.si-table-region > .si-table { height: 100%; }
.si-action-object { display: none; }
.si-table :deep(.el-table__row) { cursor: pointer; }
@media (max-width: 767px) { .si-action-object { display: block; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); overflow-wrap: anywhere; } }

.si-detail-head { display: flex; align-items: center; justify-content: space-between; padding-bottom: 12px; border-bottom: 1px solid #e6e6e7; }
.si-detail-head strong { font-size: var(--ctms-fs-section-title); line-height: 24px; color: #24242d; }
.si-detail-head span { display: block; font-size: 12px; color: var(--ctms-text-2); margin-top: 4px; }
.si-kv { display: grid; grid-template-columns: 100px 1fr; gap: 8px 12px; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); margin: 14px 0; }
.si-kv .k { color: var(--ctms-text-2); }
.si-kv .v { color: #24242d; }
.si-block-title { font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); font-weight: 600; color: #24242d; margin: 16px 0 10px; }
.si-timeline { position: relative; padding-left: 18px; }
.si-timeline:before { content: ''; position: absolute; left: 5px; top: 6px; bottom: 6px; width: 2px; background: #e6e6e7; }
.si-tl-item { position: relative; padding-bottom: 14px; }
.si-tl-dot { position: absolute; left: -17px; top: 5px; width: 10px; height: 10px; border-radius: 50%; background: #fff; border: 2px solid #0066f2; }
.si-tl-body b { font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); color: #24242d; }
.si-tl-time { display: block; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); margin-top: 2px; }
.si-tl-place { display: block; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.si-tl-note { display: block; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #50505b; margin-top: 3px; background: #f7f7f8; padding: 4px 8px; border-radius: 0 4px 4px 0; border-left: 2px solid #cacdd3; }
.si-note { margin-top: 16px; }
.si-note span { font-size: 12px; line-height: 1.6; }
.si-op-head { display: flex; align-items: center; justify-content: space-between; padding: 0 0 12px; border-bottom: 1px solid #e6e6e7; margin-bottom: 14px; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); color: #24242d; }
.si-op-flow { color: var(--ctms-text-2); }
.si-op-flow b { color: #0066f2; }
</style>
