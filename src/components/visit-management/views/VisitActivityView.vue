<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { useFilterDraft } from '../../../composables/useFilterDraft.js'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Search, Download, Upload } from '@element-plus/icons-vue'
import { useVisitManagement } from '../../../composables/useVisitManagement.js'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { useRoleListState } from '../../../composables/useRoleListState.js'
import { currentAccount, defaultRolePermissionKeys } from '../../../data/platformManagement.js'
import { keepItem } from '../../../composables/useMenuAccess.js'
import { visitMenuRoles } from '../../../data/sidebarMenus.js'
import { parseActivityCsv, parseActivityRequired, validateActivityCsvHeader, validateActivityCsvRow, visitActivityImportKey } from '../../../utils/visitActivityImport.js'

const {
  projectActivities, projectVisits, currentVersion,
  activities, exportCsv, workspaceProjectNo, validScope
} = useVisitManagement()

const keyword = ref('')
const groupFilter = ref('')

const currentActivities = computed(() => projectActivities.value.filter(a => currentVersion.value && a.version === currentVersion.value))
const groupOptions = computed(() => [...new Set(currentActivities.value.map(a => a.group).filter(Boolean))])
const visitOptions = computed(() => [...new Set(currentActivities.value.map(a => a.visit).filter(Boolean))])

/** 按访视分组展示活动项：同一访视的检查/评估项聚在一起 */
const byVisit = computed(() => {
  const key = keyword.value.trim().toLowerCase()
  const map = new Map()
  currentActivities.value.forEach(a => {
    if (groupFilter.value && a.group !== groupFilter.value) return
    if (key && ![a.visit, a.name, a.code].some(v => String(v || '').toLowerCase().includes(key))) return
    const k = JSON.stringify([a.group, a.visit])
    if (!map.has(k)) map.set(k, { visit: a.visit, group: a.group, items: [] })
    map.get(k).items.push(a)
  })
  return [...map.values()]
})

/** 每个访视的实际访视次数，用于判断活动项是否被真正使用 */
const visitCountOf = (group, name) => projectVisits.value.filter(v => v.visitGroup === group && v.visitName === name).length

/* ==========================================================================
 * 导出模板 / 导入模板
 * 模板列固定为「访视组, 访视名称, 活动名称, 代码, 是否必做」——与导入解析一一对应。
 * ========================================================================== */
const TEMPLATE_HEADER = ['访视组', '访视名称', '活动名称', '代码', '是否必做']

function exportTemplate() {
  exportCsv(
    `访视活动项模板_${workspaceProjectNo.value || '项目'}_${currentVersion.value || ''}.csv`,
    TEMPLATE_HEADER,
    currentActivities.value.map(a => [a.group, a.visit, a.name, a.code, a.required ? '必做' : '选做'])
  )
  ElMessage.success(`已导出模板（含 ${currentActivities.value.length} 条现有活动项；导入只新增，不更新已有项）`)
}

const route = useRoute(), router = useRouter()
const { role } = useRoleManagement()
useRoleListState(role, computed(() => JSON.stringify([currentAccount, workspaceProjectNo.value, currentVersion.value, 'visit-activity'])), { keyword, groupFilter })
const allowed = computed(() => validScope.value && keepItem(role.value, 'visit', { key: 'activity' }, visitMenuRoles))
const canEdit = computed(() => allowed.value && (defaultRolePermissionKeys[role.value] || []).includes('visit.activity.edit'))
const importVisible = computed(() => route.query.detail === 'visit-activity-import')
const importFileName = ref('')
const importRows = ref([])
const importErrors = ref([])
const importReading = ref(false)
const importContext = ref(null)
let fileReadToken = 0
const { markBaseline: markImportBaseline } = useFormLeaveGuard(
  () => ({ name: importFileName.value, rows: importRows.value, errors: importErrors.value }),
  () => importVisible.value,
  () => {}
)
const contextMatches = context => !!context && canEdit.value && context.projectNo === workspaceProjectNo.value && !!context.version && context.version === currentVersion.value && context.role === role.value
const importAllowed = computed(() => contextMatches(importContext.value))

watch([importVisible, canEdit, currentVersion], ([open]) => {
  if (!open) { fileReadToken++; importReading.value = false; importContext.value = null; return }
  if (importContext.value || !canEdit.value || !currentVersion.value) return
  fileReadToken++; importReading.value = false
  importContext.value = { projectNo: workspaceProjectNo.value, version: currentVersion.value, role: role.value }
  importFileName.value = ''
  importRows.value = []
  importErrors.value = []
  markImportBaseline()
}, { immediate: true, flush: 'sync' })

function closeImport() {
  const { detail, record, tab, mode, ...query } = route.query
  router.replace({ query })
}

function openImport() {
  if (!canEdit.value || !currentVersion.value) return ElMessage.warning('当前项目、版本或角色无权导入')
  router.push({ query: { ...route.query, detail: 'visit-activity-import' } })
}

function buildImportPreview(rawRows) {
  importRows.value = []
  importErrors.value = []
  if (!rawRows.length) { importErrors.value.push('文件为空'); return }
  const header = rawRows[0].cells.map(h => String(h ?? '').replace(/^\uFEFF/, '').trim())
  const headerError = validateActivityCsvHeader(header)
  if (headerError) { importErrors.value.push(headerError); return }
  const idx = {
    group: header.indexOf('访视组'),
    visit: header.indexOf('访视名称'),
    name: header.indexOf('活动名称'),
    code: header.indexOf('代码'),
    required: header.indexOf('是否必做')
  }
  if (idx.group < 0 || idx.visit < 0 || idx.name < 0) {
    importErrors.value.push('表头缺少「访视组 / 访视名称 / 活动名称」，请使用「导出模板」生成的文件')
    return
  }
  rawRows.slice(1).forEach(({ cells: r, line }) => {
    const rowError = validateActivityCsvRow(r, header, line)
    if (rowError) { importErrors.value.push(rowError); return }
    const group = String(r[idx.group] ?? '').trim()
    const visit = String(r[idx.visit] ?? '').trim()
    const name = String(r[idx.name] ?? '').trim()
    if (!group || !visit || !name) {
      importErrors.value.push(`第 ${line} 行：访视组 / 访视名称 / 活动名称 不能为空`)
      return
    }
    const code = idx.code >= 0 ? String(r[idx.code] ?? '').trim() : ''
    const reqText = idx.required >= 0 ? String(r[idx.required] ?? '').trim() : ''
    const requirement = parseActivityRequired(reqText)
    if (!requirement.valid) {
      importErrors.value.push(`第 ${line} 行：是否必做只能填写“必做”或“选做”`)
      return
    }
    importRows.value.push({ group, visit, name, code: code || 'ACT', required: requirement.required })
  })
}

function onImportFile(file) {
  if (!importAllowed.value) return ElMessage.warning('项目、版本或角色已变化，请重新打开')
  const raw = file?.raw
  if (!raw) return
  importFileName.value = raw.name
  importRows.value = []
  importErrors.value = []
  importReading.value = true
  const token = ++fileReadToken
  const reader = new FileReader()
  reader.onload = () => {
    if (token !== fileReadToken || !importVisible.value) return
    importReading.value = false
    if (!contextMatches(importContext.value)) { importErrors.value = ['项目或访视版本已变化，请重新导入']; return }
    try { buildImportPreview(parseActivityCsv(reader.result)) }
    catch (error) { importRows.value = []; importErrors.value = [error.message || 'CSV 格式无效'] }
  }
  reader.onerror = () => { if (token === fileReadToken && importVisible.value) { importReading.value = false; importErrors.value = ['文件读取失败，请重试'] } }
  reader.readAsText(raw, 'utf-8')
}
function clearImportFile() {
  fileReadToken++
  importReading.value = false
  importFileName.value = ''
  importRows.value = []
  importErrors.value = []
}

function confirmImport() {
  if (importReading.value || !importRows.value.length) return
  if (!contextMatches(importContext.value)) return ElMessage.warning('项目、访视版本或角色已变化，请重新导入')
  const projectNo = workspaceProjectNo.value
  const version = currentVersion.value
  const existing = new Set(
    activities.value
      .filter(a => a.projectNo === projectNo && a.version === version)
      .map(visitActivityImportKey)
  )
  let added = 0
  let skipped = 0
  importRows.value.forEach((r, i) => {
    const key = visitActivityImportKey(r)
    if (existing.has(key)) { skipped += 1; return }
    existing.add(key)
    let id = Date.now() + i
    while (activities.value.some(item => item.id === id)) id++
    activities.value.push({ id, projectNo, version, ...r })
    added += 1
  })
  const errText = importErrors.value.length ? `，${importErrors.value.length} 行有误` : ''
  ElMessage.success(`导入完成：新增 ${added} 条${skipped ? `，跳过 ${skipped} 条重复` : ''}${errText}`)
  markImportBaseline()
  closeImport()
}

/* ==========================================================================
 * 编辑活动项
 * ========================================================================== */
const editVisible = ref(false)
const editForm = ref({})
const editContext = ref(null)
let editSnapshot = ''
const { markBaseline: markEditBaseline, close: closeEdit } = useFormLeaveGuard(() => editForm.value, () => editVisible.value, () => { editVisible.value = false })
const editCurrent = computed(() => {
  const context = editContext.value
  const matches = activities.value.filter(x => x.id === editForm.value.id && x.projectNo === context?.projectNo && x.version === context?.version)
  return contextMatches(context) && matches.length === 1 && JSON.stringify(matches[0]) === editSnapshot
})

function openEdit(a) {
  if (!canEdit.value || editVisible.value || !currentVersion.value || !currentActivities.value.includes(a)) return
  editContext.value = { projectNo: workspaceProjectNo.value, version: currentVersion.value, role: role.value }
  editSnapshot = JSON.stringify(a)
  editForm.value = {
    id: a.id,
    group: a.group,
    visit: a.visit,
    name: a.name,
    code: a.code,
    required: !!a.required
  }
  editVisible.value = true
  markEditBaseline()
}

function saveEdit() {
  const f = editForm.value
  if (!String(f.group || '').trim() || !String(f.visit || '').trim()) {
    return ElMessage.warning('请填写访视组与访视名称')
  }
  if (!String(f.name || '').trim()) return ElMessage.warning('请填写活动名称')
  if (!editCurrent.value) return ElMessage.warning('项目、版本或活动项已变化，请重新打开')
  const t = activities.value.find(x => x.id === f.id && x.projectNo === editContext.value.projectNo && x.version === editContext.value.version)
  Object.assign(t, {
    group: String(f.group).trim(),
    visit: String(f.visit).trim(),
    name: String(f.name).trim(),
    code: String(f.code || '').trim() || 'ACT',
    required: !!f.required
  })
  ElMessage.success('活动项已更新')
  editVisible.value = false
}

const { draft: tableFilterDraft, apply: confirmTableFilters } = useFilterDraft({ keyword, groupFilter })
</script>

<template>
  <div class="management-table-wrap visit-activity-view">
    <PageFrame v-show="!importVisible" class="visit-activity-list">
    <PageHeader title="访视活动项" />
    <div class="project-table-toolbar visit-toolbar">
      <div class="project-table-toolbar-left">
        <span>版本 {{ currentVersion || '—' }} · 筛选结果 {{ byVisit.length }} 个访视 / {{ byVisit.reduce((total, visit) => total + visit.items.length, 0) }} 项活动 · 当前版本共 {{ currentActivities.length }} 项活动</span>
        <span v-if="allowed" class="va-hint">{{ canEdit ? '已有活动项可逐项编辑；导入模板仅追加新项，不更新已有项' : '当前角色可查看并导出活动项' }}</span>
      </div>
      <div class="project-table-toolbar-right wrap-actions ctms-filter-strip">
        <el-input v-model="tableFilterDraft.keyword" clearable placeholder="访视 / 活动名称 / 代码" class="management-search" :prefix-icon="Search" />
        <el-select v-model="tableFilterDraft.groupFilter" clearable placeholder="访视组" class="management-select">
          <el-option v-for="g in groupOptions" :key="g" :label="g" :value="g" />
        </el-select>
        <el-button type="primary" @click="confirmTableFilters">确定</el-button>
        <el-button :icon="Download" @click="exportTemplate">导出模板</el-button>
        <el-button v-if="canEdit" :icon="Upload" @click="openImport">导入模板</el-button>
      </div>
    </div>

    <div class="va-scroll">
      <div v-for="v in byVisit" :key="`${v.group}:${v.visit}`" class="va-card">
        <div class="va-card-head">
          <b>{{ v.visit }}</b>
          <el-tag effect="plain" size="small" type="info">{{ v.group }}</el-tag>
          <span class="va-count">关联 {{ visitCountOf(v.group, v.visit) }} 次访视 · {{ v.items.length }} 项活动</span>
        </div>
        <div class="va-items">
          <div v-for="a in v.items" :key="a.id" class="va-item" :class="{ optional: !a.required }">
            <span class="va-code">{{ a.code }}</span>
            <span class="va-name">{{ a.name }}</span>
            <el-tag :type="a.required ? 'danger' : 'info'" effect="plain" size="small">
              {{ a.required ? '必做' : '选做' }}
            </el-tag>
            <el-button v-if="canEdit" link type="primary" size="small" class="va-edit-btn" @click.stop="openEdit(a)">编辑</el-button>
          </div>
        </div>
      </div>
      <div v-if="!byVisit.length" class="va-empty" role="status">
        <template v-if="!validScope">当前项目不可用，无法查看访视活动项</template>
        <template v-else-if="!currentVersion">当前项目没有可用的访视版本</template>
        <template v-else-if="currentActivities.length">
          没有符合筛选条件的访视活动项
          <el-button link type="primary" @click="keyword = ''; groupFilter = ''">清除筛选</el-button>
        </template>
        <template v-else>当前版本暂无访视活动项</template>
      </div>
    </div>

    </PageFrame>

    <!-- 编辑活动项 -->
    <el-dialog v-model="editVisible" :before-close="closeEdit" title="编辑活动项" width="520px" destroy-on-close>
      <el-form v-if="editCurrent" label-width="96px">
        <el-form-item label="访视组">
          <el-select v-model="editForm.group" filterable allow-create default-first-option style="width:100%">
            <el-option v-for="g in groupOptions" :key="g" :label="g" :value="g" />
          </el-select>
        </el-form-item>
        <el-form-item label="访视名称">
          <el-select v-model="editForm.visit" filterable allow-create default-first-option style="width:100%">
            <el-option v-for="v in visitOptions" :key="v" :label="v" :value="v" />
          </el-select>
        </el-form-item>
        <el-form-item label="活动名称" required>
          <el-input v-model="editForm.name" placeholder="如：生命体征、实验室检查" />
        </el-form-item>
        <el-form-item label="代码">
          <el-input v-model="editForm.code" placeholder="如：VS、LB、PK" />
        </el-form-item>
        <el-form-item label="是否必做">
          <el-switch v-model="editForm.required" active-text="必做" inactive-text="选做" />
        </el-form-item>
      </el-form>
      <el-empty v-else description="项目、角色或活动项已变化，草稿已保留；恢复原上下文后可继续，或取消并重新打开。" />
      <template #footer>
        <el-button @click="closeEdit">取消</el-button>
        <el-button v-if="editCurrent" type="primary" @click="saveEdit">保存</el-button>
      </template>
    </el-dialog>

    <!-- 导入模板 -->
    <PageFrame kind="workspace" v-if="importVisible" class="va-import-page">
      <PageHeader title="导入访视活动项"><template #back><PageBackButton @click="closeImport">返回访视活动项</PageBackButton></template></PageHeader>
      <el-alert v-if="!importAllowed" :title="importContext ? '项目、版本或角色不可用，导入草稿已保留' : '当前项目或角色无权导入访视活动项'" type="warning" :closable="false" />
      <div v-show="importAllowed">
      <el-alert
        title="使用「导出模板」生成的 CSV（列：访视组 / 访视名称 / 活动名称 / 代码 / 是否必做）"
        type="info" :closable="false" show-icon
      />
      <div class="va-upload-box">
        <el-upload drag :auto-upload="false" :limit="1" accept=".csv" :on-change="onImportFile" :on-remove="clearImportFile">
          <div class="va-upload-main">拖拽 CSV 到此处，或点击选择文件</div>
          <template #tip><div class="el-upload__tip">支持 .csv（UTF-8 / 带 BOM）；只追加新活动项，重复的「访视组 + 访视 + 活动名称 + 代码」会跳过，不更新已有项。“是否必做”填写“必做”或“选做”，留空按选做处理。</div></template>
        </el-upload>
        <div v-if="importFileName" class="va-import-file">已选择：{{ importFileName }}</div>
      </div>

      <div v-if="importRows.length || importErrors.length" class="va-import-preview">
        <div class="va-import-stat">
          解析 {{ importRows.length }} 行<span v-if="importErrors.length"> · 错误 {{ importErrors.length }} 行</span>
        </div>
        <TableScrollRegion v-if="importRows.length" class="va-import-table-region" label="活动项导入预览表">
        <el-table data-ctms-table-id="c789acc0-1" :data="importRows.slice(0, 5)" size="small" border class="va-import-table">
          <el-table-column prop="group" label="访视组" min-width="120" show-overflow-tooltip />
          <el-table-column prop="visit" label="访视名称" min-width="120" show-overflow-tooltip />
          <el-table-column prop="name" label="活动名称" min-width="120" show-overflow-tooltip />
          <el-table-column prop="code" label="代码" width="70" />
          <el-table-column label="必做" width="60" align="center">
            <template #default="{ row }">{{ row.required ? '是' : '否' }}</template>
          </el-table-column>
        </el-table>
        </TableScrollRegion>
        <div v-if="importRows.length > 5" class="va-import-more">仅预览前 5 行，共 {{ importRows.length }} 行</div>
        <div v-if="importErrors.length" class="va-import-errors">
          <div v-for="(e, i) in importErrors.slice(0, 5)" :key="i">· {{ e }}</div>
          <div v-if="importErrors.length > 5">… 还有 {{ importErrors.length - 5 }} 行</div>
        </div>
      </div>

      <footer class="va-import-actions">
        <el-button @click="closeImport">取消</el-button>
        <el-button type="primary" :loading="importReading" :disabled="importReading || !importRows.length" @click="confirmImport">开始导入</el-button>
      </footer>
      </div>
    </PageFrame>
  </div>
</template>

<style scoped>
.visit-activity-view .visit-toolbar { height: auto; flex: 0 0 auto; flex-wrap: wrap; align-items: flex-start; }
.visit-activity-view .project-table-toolbar-left { min-width: 0; height: auto; flex: 1 1 560px; flex-wrap: wrap; white-space: normal; }
.visit-activity-view .project-table-toolbar-right { flex: 1 1 480px; flex-wrap: wrap; }
.va-hint { flex-basis: 100%; margin-left: 0; color: var(--ctms-text-2); }
.visit-activity-view { display: flex; flex-direction: column; gap: 10px; height: 100%; min-height: 0; }
.visit-activity-list { display: flex; flex-direction: column; gap: 10px; height: 100%; min-height: 0; }
.va-import-page { height: 100%; min-height: 0; overflow: auto; background: var(--ctms-page-bg); }
.va-import-actions { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 8px; margin-top: 20px; }
@media (max-width: 767px) { .va-import-preview { overflow-x: auto; } }
.va-scroll { flex: 1; min-height: 0; overflow: auto; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); grid-auto-rows: max-content; gap: 12px; align-content: start; }
.va-card { background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; overflow: hidden; }
.va-card-head {
  display: flex; align-items: center; gap: 8px;
  padding: 9px 12px; border-bottom: 1px solid #e6e6e7; background: #f7f7f8;
}
.va-card-head b { font-size: 13px; color: #24242d; }
.va-count { margin-left: auto; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.va-items { padding: 8px 12px 11px; display: flex; flex-direction: column; gap: 6px; }
.va-item {
  display: flex; align-items: center; gap: 9px;
  padding: 5px 8px; border-radius: 4px; background: #f7fafd; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body);
}
.va-item.optional { background: #f7f7f8; }
.va-code {
  flex: none; min-width: 56px; padding: 1px 6px; border-radius: 3px;
  background: #e8f1fb; color: #3a6fa8; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); font-weight: 600; text-align: center;
}
.va-name { flex: 1; color: #3c4450; }
.va-edit-btn { opacity: .5; }
.va-item:hover .va-edit-btn { opacity: 1; }
.va-empty { grid-column: 1 / -1; padding: 40px; text-align: center; color: var(--ctms-text-2); font-size: 13px; }

.va-upload-box { margin-top: 10px; }
.va-upload-main { padding: 10px 0; color: #6b7785; font-size: 13px; }
.va-import-file { margin-top: 6px; font-size: 12px; color: #45607d; }
.va-import-preview { margin-top: 12px; }
.va-import-stat { font-size: 12px; color: #6b7785; margin-bottom: 6px; }
.va-import-table { margin-bottom: 6px; }
.va-import-more { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.va-import-errors { margin-top: 6px; padding: 7px 10px; border-radius: 4px; background: #fef6f6; color: #a01838; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
@media (max-width: 768px) {
  .va-scroll { grid-template-columns: minmax(0, 1fr); }
  .va-card-head, .va-item { flex-wrap: wrap; }
  .va-name { min-width: 100px; overflow-wrap: anywhere; }
}
</style>
