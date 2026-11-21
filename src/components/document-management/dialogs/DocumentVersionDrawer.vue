<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import VersionDiffDialog from '../../common/VersionDiffDialog.vue'
import { exportVersionDiffCsv } from '../../../utils/exportVersionDiff.js'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'

const props = defineProps({ modelValue: Boolean, available: Boolean, editable: Boolean, file: { type: Object, default: null } })
const emit = defineEmits(['update:modelValue', 'new-version', 'rollback'])
const form = reactive({ version: '', date: '', remark: '' })
const versions = computed(() => props.file?.versions || [])
const { markBaseline } = useFormLeaveGuard(form, () => props.modelValue, () => {})
const picked = ref([])

watch(() => props.modelValue, (visible) => {
  if (!visible) return
  Object.assign(form, { version: '', date: new Date().toISOString().slice(0, 10), remark: '' })
  picked.value = []
  markBaseline()
}, { immediate: true })

function addVersion() {
  if (!props.editable || !form.version.trim()) return
  emit('new-version', { version: form.version.trim(), date: form.date, remark: form.remark.trim() }, success => {
    if (!success) return
    Object.assign(form, { version: '', date: new Date().toISOString().slice(0, 10), remark: '' })
    picked.value = []
    markBaseline()
  })
}

/* ---------- 勾选两版本对比（复用 VersionDiffDialog fields 模式）---------- */
function isPicked(v) { return picked.value.includes(v) }
function togglePick(v, val) {
  if (val) {
    if (picked.value.length >= 2) picked.value.shift()
    picked.value.push(v)
  } else {
    picked.value = picked.value.filter(x => x !== v)
  }
}
function versionRank(v) {
  const m = /^V?(\d+)\.(\d+)/.exec(String(v?.version || ''))
  return m ? Number(m[1]) * 100 + Number(m[2]) : 0
}
const diffVisible = ref(false)
const diffRows = ref([])
const diffOldLabel = ref('')
const diffNewLabel = ref('')
const diffTitle = ref('版本对比')
watch(() => props.available, value => { if (!value) { diffVisible.value = false; picked.value = [] } })
function doCompare() {
  if (picked.value.length !== 2) return ElMessage.warning('请勾选两个版本进行对比')
  const [a, b] = [...picked.value].sort((x, y) => versionRank(x) - versionRank(y))
  const keys = [['version', '版本'], ['date', '版本日期'], ['owner', '维护人'], ['remark', '版本说明']]
  diffRows.value = keys.map(([k, label]) => {
    const x = a?.[k] ?? '—'
    const y = b?.[k] ?? '—'
    return { key: k, label, old: String(x), next: String(y), dirty: String(x) !== String(y) }
  })
  diffOldLabel.value = `${a.version}（${a.date || ''}）`
  diffNewLabel.value = `${b.version}（${b.date || ''}）`
  diffTitle.value = `版本对比 · ${props.file?.name || ''}`
  diffVisible.value = true
}
/** 导出对比结果（CSV，与全站口径一致） */
function onExport() {
  exportVersionDiffCsv({ title: props.file?.name || '', rows: diffRows.value })
}

/* ---------- 版本回滚（交给父组件处理留痕）---------- */
function rollback(v) {
  if (!props.editable || !v || v.current) return
  ElMessageBox.confirm(
    `确认回滚到 ${v.version}（${v.date || ''}）？\n\n回滚前版本仍保留在历史中，可随时再回滚回来。`,
    '版本回滚',
    { type: 'warning', confirmButtonText: '确认回滚', cancelButtonText: '取消' }
  ).then(() => emit('rollback', v)).catch(() => {})
}
</script>

<template>
  <PageFrame kind="workspace" class="document-version-page">
    <PageHeader title="版本记录"><template #back><PageBackButton @click="emit('update:modelValue', false)">返回文档列表</PageBackButton></template></PageHeader>
    <el-empty v-if="!available" description="文件不存在、不唯一或项目、角色已变化" />
    <template v-if="available && file">
      <div class="version-file-head"><strong>{{ file.name }}</strong><span>当前版本 {{ file.version }}</span></div>
      <div v-if="editable" class="version-create-box">
        <el-input v-model="form.version" placeholder="新版本号，如 V2.0" />
        <el-date-picker v-model="form.date" value-format="YYYY-MM-DD" type="date" placeholder="版本日期" />
        <el-input v-model="form.remark" placeholder="版本说明" />
        <el-button type="primary" :disabled="!form.version.trim()" @click="addVersion">上传新版本</el-button>
      </div>
      <TableScrollRegion label="文档版本历史">
      <el-table data-ctms-table-id="979c31d3-1" :data="versions" border size="small" style="width:100%">
        <el-table-column label="对比" width="56" align="center">
          <template #default="s">
            <el-checkbox
              :model-value="isPicked(s.row)"
              :disabled="!isPicked(s.row) && picked.length >= 2"
              @change="togglePick(s.row, $event)"
            ><span class="version-sr-only">选择版本 {{ s.row.version }}（{{ s.row.date || '日期未知' }}）进行对比</span></el-checkbox>
          </template>
        </el-table-column>
        <el-table-column prop="version" label="版本" width="85" fixed="left" />
        <el-table-column prop="date" label="版本日期" width="110" />
        <el-table-column prop="owner" label="维护人" width="90" />
        <el-table-column prop="remark" label="版本说明" min-width="170" show-overflow-tooltip />
        <el-table-column label="状态" width="116" fixed="right">
          <template #default="s">
            <el-tag v-if="s.row.current" type="success" effect="plain" size="small">当前</el-tag>
            <span v-else>历史</span>
            <el-tag v-if="s.row.rolledBack" type="warning" effect="plain" size="small" style="margin-left:4px">已回滚至此</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="116" align="center" fixed="right">
          <template #default="s">
            <el-button type="primary" text v-if="editable && !s.row.current"   size="small" :aria-label="`回滚到版本 ${s.row.version}（${s.row.date || '日期未知'}）`" @click="rollback(s.row)">回滚到此版本</el-button>
          </template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>

      <div v-if="picked.length" class="vh-compare-bar">
        <span>已选 {{ picked.length }}/2 个版本</span>
        <el-button size="small" type="primary" :disabled="picked.length !== 2" @click="doCompare">对比所选</el-button>
        <el-button size="small" @click="picked = []">清空</el-button>
      </div>

      <div class="document-history-title">操作留痕</div>
      <el-timeline>
        <el-timeline-item v-for="item in file.history || []" :key="item.time + item.action" :timestamp="item.time" placement="top"><b>{{ item.user }}</b> {{ item.action }}</el-timeline-item>
      </el-timeline>
    </template>

    <VersionDiffDialog
      v-model="diffVisible"
      :title="diffTitle"
      mode="fields"
      :rows="diffRows"
      :old-label="diffOldLabel"
      :new-label="diffNewLabel"
      @export="onExport"
    />
  </PageFrame>
</template>

<style scoped>
.version-sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
.document-version-page { height: 100%; min-height: 0; overflow: auto; background: var(--ctms-page-bg); }
@media (max-width: 767px) { .document-version-page :deep(.version-create-box) { flex-wrap: wrap; } }
</style>
