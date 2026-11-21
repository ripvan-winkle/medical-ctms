<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { computed, ref, watch, onBeforeUnmount } from 'vue'
import { nowText } from '../../../utils/datetime.js'
import { ElMessage } from 'element-plus'
import { UploadFilled, Download, CircleCheck, Warning } from '@element-plus/icons-vue'
import { useWorkspaceProject } from '../../../composables/useWorkspaceProject.js'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import TableScrollRegion from '../../common/TableScrollRegion.vue'

const props = defineProps({ modelValue: Boolean, available: { type: Boolean, default: false }, sites: { type: Array, default: () => [] }, subjectOptions: { type: Array, default: () => [] }, existingIds: { type: Array, default: () => [] } })
const emit = defineEmits(['update:modelValue', 'submit'])

const { projectNo } = useWorkspaceProject()
const { role } = useRoleManagement()

const openedProjectNo = ref('')
const openedRole = ref('')
const file = ref(null)
const parsing = ref(false)
const progress = ref(0)
const stage = ref('')
const parsed = ref(null)
const { markBaseline } = useFormLeaveGuard(() => ({ file: file.value?.name || '', parsed: parsed.value }), () => props.modelValue, () => {})
const canImport = computed(() => props.available && !!openedProjectNo.value && openedProjectNo.value === projectNo.value && openedRole.value === role.value)
defineExpose({ markSaved: markBaseline })
let parseTimer = null
function stopParsing() { if (parseTimer !== null) window.clearInterval(parseTimer); parseTimer = null }
onBeforeUnmount(stopParsing)

const STAGES = ['生成模拟数据…', '校验模拟必填字段…', '校验样本类型字典…', '校验模拟日期…', '生成模拟预览…']

watch(() => props.modelValue, v => {
  stopParsing()
  if (!v) { parsing.value = false; return }
  openedProjectNo.value = projectNo.value
  openedRole.value = role.value
  file.value = null
  parsing.value = false
  progress.value = 0
  stage.value = ''
  parsed.value = null
  markBaseline()
}, { immediate: true })

/** 模拟解析结果：多数成功、少数因字段/字典/格式问题失败 */
const MOCK_ROWS = [
  { row: 2, id: 'SP-2026-0101', subjectNo: 'S-10570', maskedName: '徐**', visit: '筛选期 V1', type: '血清', volume: '3 mL', collectedAt: '2026-09-17 08:20', site: '广州**一院', ok: true },
  { row: 3, id: 'SP-2026-0102', subjectNo: 'S-10578', maskedName: '何**', visit: 'C1D1', type: '血浆', volume: '2 mL', collectedAt: '2026-09-17 09:05', site: '广州**一院', ok: true },
  { row: 4, id: 'SP-2026-0103', subjectNo: '', maskedName: '', visit: '筛选期 V1', type: '全血', volume: '4 mL', collectedAt: '2026-09-17 09:30', site: '江**临床中心', ok: false, error: '试验参与者编号为空（必填）' },
  { row: 5, id: 'SP-2026-0104', subjectNo: 'S-10583', maskedName: '李**', visit: 'C1D1', type: '脑脊液', volume: '1 mL', collectedAt: '2026-09-17 10:10', site: '江**临床中心', ok: false, error: '样本类型「脑脊液」不在字典范围' },
  { row: 6, id: 'SP-2026-0105', subjectNo: 'S-10588', maskedName: '周**', visit: '筛选期 V1', type: '尿液', volume: '10 mL', collectedAt: '2026-09-17 10:40', site: '长安临床中心', ok: true },
  { row: 7, id: 'SP-2026-0106', subjectNo: 'S-10591', maskedName: '吴**', visit: 'C2D1', type: 'DNA', volume: '2 μg', collectedAt: '2026/13/45', site: '长安临床中心', ok: false, error: '采集时间格式错误（2026/13/45）' },
  { row: 8, id: 'SP-2026-0107', subjectNo: 'S-10595', maskedName: '郑**', visit: '筛选期 V1', type: '组织(FFPE)', volume: '1 块', collectedAt: '2026-09-17 11:20', site: '金陵临床中心', ok: true },
  { row: 9, id: 'SP-2026-0108', subjectNo: 'S-10598', maskedName: '孙**', visit: '筛选期 V1', type: '全血', volume: '4 mL', collectedAt: '2026-09-17 13:15', site: '金陵临床中心', ok: true }
]

const okRows = computed(() => (parsed.value ? parsed.value.filter(r => r.ok) : []))
const badRows = computed(() => (parsed.value ? parsed.value.filter(r => !r.ok) : []))

/** 下载导入模板（CSV，含表头与示例行；Excel 可直接打开） */
function downloadTemplate() {
  const header = ['样本编号', '试验参与者筛选号', '样本类型', '采集时间', '采集人', '存储位置', '状态', '备注']
  const demo = [
    ['SMP-DEMO-001', 'S001-018', '全血', '2026-09-18 08:30', '金某', '冰箱A-1-01', '已入库', '示例行，导入前请删除'],
    ['SMP-DEMO-002', 'S001-019', '血清', '2026-09-18 09:10', '金某', '冰箱A-2-03', '已入库', '示例行，导入前请删除']
  ]
  const csv = '\ufeff' + [header, ...demo]
    .map(row => row.map(v => `"${String(v ?? '').replaceAll('"', '""')}"`).join(','))
    .join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = '生物样本批量导入模板.csv'
  a.click()
  URL.revokeObjectURL(a.href)
  ElMessage.success('已下载《生物样本批量导入模板.csv》（含表头与示例行，可用 Excel 打开）')
}

function handleFile(uploadFile) {
  if (!canImport.value) return ElMessage.warning('项目或角色已变化，请重新打开导入页面')
  const raw = uploadFile?.raw || uploadFile
  if (!raw) return
  file.value = { name: raw.name, size: raw.size || 0 }
  parsed.value = null
  parsing.value = true
  progress.value = 0
  const subjectsAtSelection = [...props.subjectOptions]
  const idsAtSelection = [...props.existingIds]
  let i = 0
  stage.value = STAGES[0]
  stopParsing()
  parseTimer = window.setInterval(() => {
    progress.value = Math.min(100, progress.value + 18)
    i = Math.min(STAGES.length - 1, Math.floor(progress.value / 21))
    stage.value = STAGES[i]
    if (progress.value >= 100) {
      stopParsing()
      parsing.value = false
      const seen = new Set(idsAtSelection)
      parsed.value = MOCK_ROWS.map(row => {
        if (!row.ok) return { ...row }
        if (!subjectsAtSelection.includes(row.subjectNo)) return { ...row, ok: false, error: '试验参与者不属于当前项目或无法唯一确认' }
        if (seen.has(row.id)) return { ...row, ok: false, error: '样本编号重复' }
        seen.add(row.id)
        return { ...row }
      })
      ElMessage.success(`模拟校验完成：共 ${parsed.value.length} 行，可导入 ${parsed.value.filter(r => r.ok).length} 行，失败 ${parsed.value.filter(r => !r.ok).length} 行`)
    }
  }, 220)
}


function confirmImport() {
  if (parsing.value || !canImport.value) return ElMessage.warning('文件仍在处理或项目、角色已变化，请重新选择')
  if (!okRows.value.length) return ElMessage.warning('没有可导入的有效行')
  if (okRows.value.some(row => !props.subjectOptions.includes(row.subjectNo) || props.existingIds.includes(row.id))) return ElMessage.warning('项目参与者或样本编号已变化，请重新解析')
  const records = okRows.value.map(r => ({
    id: r.id, subjectNo: r.subjectNo, maskedName: r.maskedName, visit: r.visit, type: r.type, volume: r.volume,
    collectedAt: r.collectedAt, collectedBy: '（导入）', site: r.site,
    status: '在库', condition: '-80℃', location: '-80℃冰箱 A-01', box: 'BOX-099', position: '—',
    processed: false, processedAt: '', processNote: '模拟导入，未读取文件内容',
    purpose: '待指定', expiry: '—', hgrc: '临床试验豁免采集许可', dataSource: 'Excel 导入',
    custody: [{ time: nowText(), action: '入库', operator: '批量导入', place: '-80℃冰箱 A-01 / BOX-099', note: '[模拟导入] 未读取文件内容；所选文件名：' + (file.value?.name || '未命名') }]
  }))
  emit('submit', { records, projectNo: openedProjectNo.value, filename: file.value?.name || '导入文件', failedCount: badRows.value.length })
}
</script>

<template>
  <PageFrame kind="workspace" class="sample-import-page">
    <PageHeader title="Excel 批量导入样本"><template #back><PageBackButton @click="emit('update:modelValue', false)">返回样本台账</PageBackButton></template></PageHeader>
    <el-alert v-if="!canImport" title="当前项目或角色无法导入，草稿已保留" type="warning" :closable="false" />
    <div v-show="canImport">
    <el-alert type="info" :closable="false" show-icon class="imp-note">
      <template #title>模拟导入</template>
      <span>不会上传或读取所选文件内容，仅展示固定模拟数据；模拟数据需通过当前项目参与者和样本编号校验，失败行不会入库。默认合规状态仅为示例，未经实际核验；会话变更刷新后重置。</span>
    </el-alert>

    <div class="imp-step">
      <div class="imp-step-head"><span class="imp-step-no">1</span><strong>下载模板</strong>
        <el-button size="small" :icon="Download" @click="downloadTemplate">下载导入模板</el-button>
      </div>
    </div>

    <div class="imp-step">
      <div class="imp-step-head"><span class="imp-step-no">2</span><strong>选择本地文件</strong>
        <span class="imp-step-hint">支持 .xlsx / .xls / .csv</span>
      </div>
      <el-upload :auto-upload="false" :show-file-list="false" accept=".xlsx,.xls,.csv" :on-change="handleFile" class="imp-upload">
        <el-button :icon="UploadFilled" plain>{{ file ? '重新选择文件' : '选择文件' }}</el-button>
      </el-upload>
      <div v-if="file" class="imp-file">{{ file.name }}<span v-if="parsing"> · {{ stage }}（{{ progress }}%）</span></div>
      <el-progress v-if="parsing" :percentage="progress" :stroke-width="5" :show-text="false" class="imp-progress" />
    </div>

    <div v-if="parsed" class="imp-step">
      <div class="imp-step-head">
        <span class="imp-step-no">3</span><strong>校验结果</strong>
        <el-tag type="success" effect="plain" size="small">可导入 {{ okRows.length }} 行</el-tag>
        <el-tag v-if="badRows.length" type="danger" effect="plain" size="small">失败 {{ badRows.length }} 行</el-tag>
      </div>

      <div class="imp-summary">
        <el-icon class="imp-ok"><CircleCheck /></el-icon>
        <span>共展示 {{ parsed.length }} 行模拟数据，其中 <b>{{ okRows.length }}</b> 行可导入、<b>{{ badRows.length }}</b> 行未通过校验。</span>
      </div>

      <TableScrollRegion v-if="badRows.length" label="样本导入失败记录表">
      <el-table data-ctms-table-id="8460f690-1" :data="badRows" border stripe size="small" class="project-display-table imp-table">
        <el-table-column prop="row" label="模拟行号" width="110" align="center" />
        <el-table-column prop="id" label="样本编号" width="140" />
        <el-table-column prop="subjectNo" label="试验参与者编号" width="120" />
        <el-table-column prop="type" label="样本类型" width="130" />
        <el-table-column prop="collectedAt" label="采集时间" width="150" />
        <el-table-column label="校验失败原因" min-width="240">
          <template #default="scope">
            <span class="imp-error-object">第 {{ scope.row.row }} 行 · {{ scope.row.id }}</span>
            <span class="imp-error"><el-icon><Warning /></el-icon>{{ scope.row.error }}</span>
          </template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>

      <TableScrollRegion v-if="okRows.length" label="样本导入有效记录表">
      <el-table data-ctms-table-id="8460f690-2" :data="okRows" border stripe size="small" class="project-display-table imp-table" max-height="220">
        <el-table-column prop="row" label="模拟行号" width="110" align="center" />
        <el-table-column prop="id" label="样本编号" width="140" />
        <el-table-column prop="subjectNo" label="试验参与者编号" width="120" />
        <el-table-column prop="maskedName" label="姓名" width="90" align="center" />
        <el-table-column prop="visit" label="访视" width="120" />
        <el-table-column prop="type" label="类型" width="130" />
        <el-table-column prop="volume" label="采集量" width="100" />
        <el-table-column prop="site" label="采集机构" min-width="150" show-overflow-tooltip />
        <el-table-column label="校验" width="80" align="center">
          <template #default><el-tag type="success" effect="plain" size="small">通过</el-tag></template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>
    </div>

    <footer>
      <div class="imp-footer">
        <span>确认后仅向本会话台账写入通过校验的模拟行，并生成模拟留痕；失败行不会导入。</span>
        <div>
          <el-button @click="emit('update:modelValue', false)">取消</el-button>
          <el-button type="primary" :disabled="parsing || !okRows.length" @click="confirmImport">模拟导入 {{ okRows.length }} 行</el-button>
        </div>
      </div>
    </footer>
    </div>
  </PageFrame>
</template>

<style scoped>
.sample-import-page { min-width: 0; height: 100%; overflow: auto; background: var(--ctms-page-bg); }
@media (max-width: 767px) { .imp-step-head, .imp-footer { flex-wrap: wrap; } }
.imp-note { margin-bottom: 14px; }
.imp-note span { font-size: 12px; line-height: 1.6; }
.imp-step { margin-bottom: 16px; }
.imp-step-head { display: flex; align-items: center; gap: 9px; margin-bottom: 9px; }
.imp-step-head strong { font-size: 13px; color: #24242d; }
.imp-step-no {
  width: 20px; height: 20px; border-radius: 50%; background: #f0f6ff; color: #0066f2;
  font-size: var(--ctms-fs-aux);
  line-height: var(--ctms-lh-aux); font-weight: 700; display: inline-flex; align-items: center; justify-content: center;
}
.imp-step-hint { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); margin-left: auto; }
.imp-upload { display: inline-block; }
.imp-file { margin-top: 8px; font-size: 12px; color: #50505b; }
.imp-progress { margin-top: 8px; }
.imp-summary { display: flex; align-items: center; gap: 8px; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); color: #50505b; margin-bottom: 10px; }
.imp-ok { color: var(--el-color-success); }
.imp-table { margin-bottom: 10px; }
.imp-error { display: inline-flex; align-items: center; gap: 5px; color: #a01838; font-size: 12px; }
.imp-error-object { display: none; }
.imp-footer { width: 100%; display: flex; align-items: center; justify-content: space-between; }
.imp-footer > span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.imp-footer > div { display: flex; gap: 8px; }
@media (max-width: 767px) { .imp-error-object { display: block; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); } }
</style>
