<script setup>
import TableScrollRegion from '../../common/TableScrollRegion.vue'
/**
 * 版本历史（全站复用）— 2026-10-21 增强：版本对比 + 回滚
 *
 * 需求：同一资料多次上传后版本号变化，并可查看历史版本的文件；
 *      现新增「勾选两版本对比」与「回滚到此版本」（与设计/文档版本能力对齐）。
 * 版本对象字段：version / fileName / size / uploader / uploadedAt / note
 */
import { computed, ref, watch, resolveComponent } from 'vue'
import { useRoute } from 'vue-router'
import { UploadFilled, Clock } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import DocumentPreviewDialog from '../../common/DocumentPreviewDialog.vue'
import VersionDiffDialog from '../../common/VersionDiffDialog.vue'
import { versionsOf, currentVersionOf, nextVersion, pushVersion, rollbackVersion, diffVersions, versionNumber } from '../../../data/versioning.js'
import { exportVersionDiffCsv } from '../../../utils/exportVersionDiff.js'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  page: { type: Boolean, default: false },
  /** 资料 / 材料条目 */
  item: { type: Object, default: null },
  /** 条目名称（标题用） */
  title: { type: String, default: '' },
  /** 是否允许上传新版本 */
  allowUpload: { type: Boolean, default: true },
  /** 是否允许回滚 */
  allowRollback: { type: Boolean, default: true },
  /** 是否允许勾选对比 */
  allowCompare: { type: Boolean, default: true },
  validateAction: { type: Function, default: null }
})
const route = useRoute()
const emit = defineEmits(['update:modelValue', 'uploaded', 'changed'])
const dialogComponent = resolveComponent('el-dialog')
const visible = computed({ get: () => props.modelValue, set: v => emit('update:modelValue', v) })

/** 版本列表：新的在前（数组本身旧→新，反转展示） */
const versions = computed(() => [...versionsOf(props.item)].reverse())
/** 🔴 当前版本按「版本号 + 上传时间」匹配，否则回滚后"当前"会错挂到数组末条 ✗ */
const current = computed(() => {
  const vs = versions.value
  return vs.find(v => v.version === props.item?.version && v.uploadedAt === props.item?.updatedAt) || vs[0] || null
})
function isCurrent(v) {
  return !!(v && props.item && v.version === props.item.version && v.uploadedAt === props.item.updatedAt)
}

const previewVisible = ref(false)
const previewRow = ref(null)
function openPreview(row) { previewRow.value = row; previewVisible.value = true }

function sizeText(bytes) {
  const b = Number(bytes) || 0
  if (!b) return '—'
  if (b < 1024) return `${b} B`
  if (b < 1024 * 1024) return `${Math.round(b / 1024)} KB`
  return `${(b / 1024 / 1024).toFixed(1)} MB`
}

/** 上传新版本 */
function onPick(uploadFile) {
  if (!props.modelValue || !props.allowUpload || !props.item || (props.validateAction && !props.validateAction(props.item))) return ElMessage.warning('资料或权限已变化，请重新打开')
  const raw = uploadFile?.raw || {}
  const fileName = uploadFile?.name || raw.name || ''
  if (!fileName) return
  const version = pushVersion(props.item, {
    fileName,
    size: sizeText(uploadFile?.size || raw.size),
    uploader: '葛某',
    note: '通过版本历史上传新版本'
  })
  ElMessage.success(`已上传新版本 ${version}，历史版本仍可查看`)
  emit('uploaded', { version, fileName })
  emit('changed', { action: 'upload', version, fileName })
}

/* ---------- 勾选两版本对比 ---------- */
const picked = ref([])
function isPicked(v) { return picked.value.includes(v) }
function togglePick(v, val) {
  if (val) {
    if (picked.value.length >= 2) picked.value.shift()
    picked.value.push(v)
  } else {
    picked.value = picked.value.filter(x => x !== v)
  }
}
const diffVisible = ref(false)
const diffRows = ref([])
const diffOldLabel = ref('')
const diffNewLabel = ref('')
const diffTitle = ref('版本对比')
watch([() => props.modelValue, () => props.item], () => {
  picked.value = []
  previewVisible.value = false
  previewRow.value = null
  diffVisible.value = false
  diffRows.value = []
})
function doCompare() {
  if (picked.value.length !== 2) return ElMessage.warning('请勾选两个版本进行对比')
  // 旧→新排序，保证"旧值/新值"方向正确
  const [a, b] = [...picked.value].sort((x, y) => versionNumber(x.version) - versionNumber(y.version))
  diffRows.value = diffVersions(a, b)
  diffOldLabel.value = `${a.version}（${a.uploadedAt}）`
  diffNewLabel.value = `${b.version}（${b.uploadedAt}）`
  diffTitle.value = `版本对比 · ${props.title || props.item?.name || ''}`
  diffVisible.value = true
}
/** 导出对比结果（CSV，与全站口径一致） */
function onExport() {
  exportVersionDiffCsv({ title: props.title || props.item?.name || '', rows: diffRows.value })
}

/* ---------- 版本回滚 ---------- */
function rollback(v) {
  if (!props.modelValue || !props.allowRollback || !v || isCurrent(v) || (props.validateAction && !props.validateAction(props.item))) return
  const item = props.item
  const snapshot = JSON.stringify(item)
  ElMessageBox.confirm(
    `确认回滚到 ${v.version}（${v.uploadedAt}）？\n\n回滚前版本仍保留在历史中，可随时再回滚回来。`,
    '版本回滚',
    { type: 'warning', confirmButtonText: '确认回滚', cancelButtonText: '取消' }
  ).then(() => {
    if (!props.modelValue || props.item !== item || !props.allowRollback || JSON.stringify(item) !== snapshot || !versionsOf(item).includes(v) || (props.validateAction && !props.validateAction(item))) return ElMessage.warning('资料或权限已变化，请重新打开')
    rollbackVersion(item, v)
    emit('changed', { action: 'rollback', version: v.version })
    ElMessage.success(`已回滚到 ${v.version}；回滚前版本仍保留在历史中`)
  }).catch(() => {})
}
</script>

<template>
  <component :is="page ? 'section' : dialogComponent" :model-value="page ? undefined : visible" :title="page ? undefined : `版本历史 · ${title || item?.name || ''}`" :width="page ? undefined : '760px'" :destroy-on-close="page ? undefined : true" @update:model-value="visible = $event">
    <div v-if="item" class="vh-head">
      <el-icon><Clock /></el-icon>
      <span>共 <b>{{ versions.length }}</b> 个版本</span>
      <span v-if="current" class="vh-cur">当前版本 <b>{{ current.version }}</b></span>
      <span class="vh-tip">每次上传都会新增一个版本并留痕，历史版本不会被覆盖</span>
    </div>

    <TableScrollRegion v-if="versions.length" label="资料版本历史">
    <el-table data-ctms-table-id="9cefc265-1" :data-ctms-table-variant="String(route.query.fileTarget || '')" :data="versions" border size="small" class="project-display-table">
      <el-table-column v-if="allowCompare" label="对比" width="60" align="center">
        <template #default="s">
          <el-checkbox
            :model-value="isPicked(s.row)"
            :disabled="!isPicked(s.row) && picked.length >= 2"
            @change="togglePick(s.row, $event)"
          />
        </template>
      </el-table-column>
      <el-table-column label="版本" width="120" align="center">
        <template #default="s">
          <el-tag :type="isCurrent(s.row) ? 'success' : 'info'" effect="plain" size="small">{{ s.row.version }}</el-tag>
          <el-tag v-if="s.row.rollbackTo" type="warning" effect="plain" size="small" style="margin-left:4px">已回滚至此</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="fileName" label="文件名" min-width="200" show-overflow-tooltip />
      <el-table-column prop="size" label="大小" width="90" align="center" />
      <el-table-column prop="uploader" label="上传人" width="90" align="center" />
      <el-table-column prop="uploadedAt" label="上传时间" width="160" align="center" />
      <el-table-column label="操作" width="170" align="center" fixed="right">
        <template #default="s">
          <el-button type="primary" text   size="small" @click="openPreview(s.row)">在线查看</el-button>
          <el-button type="primary" text v-if="allowRollback && !isCurrent(s.row)"   size="small" @click="rollback(s.row)">回滚到此版本</el-button>
        </template>
      </el-table-column>
    </el-table>
    </TableScrollRegion>
    <el-empty v-else description="尚无版本记录" :image-size="60" />

    <div v-if="allowCompare && picked.length" class="vh-compare-bar">
      <span>已选 {{ picked.length }}/2 个版本</span>
      <el-button size="small" type="primary" :disabled="picked.length !== 2" @click="doCompare">对比所选</el-button>
      <el-button size="small" @click="picked = []">清空</el-button>
    </div>

    <div v-if="allowUpload" class="vh-upload">
      <el-upload action="#" :auto-upload="false" :show-file-list="false" :on-change="onPick">
        <el-button size="small" type="primary" :icon="UploadFilled">上传新版本</el-button>
      </el-upload>
      <span>仅登记文件元数据，版本号自动递增（当前 <b>{{ current ? current.version : '—' }}</b> → 下一版 <b>{{ nextVersion(currentVersionOf(item)) }}</b>）</span>
    </div>

    <template v-if="!page" #footer>
      <el-button @click="visible = false">关闭</el-button>
    </template>

    <DocumentPreviewDialog
      v-model="previewVisible"
      :file-name="previewRow ? previewRow.fileName : ''"
      :meta="previewRow ? {
        '资料': item?.name || '—',
        '版本': previewRow.version || '—',
        '文件大小': previewRow.size || '—',
        '上传人': previewRow.uploader || '—',
        '上传时间': previewRow.uploadedAt || '—',
        '说明': previewRow.note || '—'
      } : {}"
    />

    <VersionDiffDialog
      v-model="diffVisible"
      :title="diffTitle"
      mode="fields"
      :rows="diffRows"
      :old-label="diffOldLabel"
      :new-label="diffNewLabel"
      @export="onExport"
    />
  </component>
</template>

<style scoped>
.vh-head { display: flex; align-items: center; gap: 10px; margin-bottom: 12px; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); color: #50505b; flex-wrap: wrap; }
.vh-head .el-icon { color: #0066f2; }
.vh-head b { color: #24242d; }
.vh-cur { background: #f0faf3; color: #2f7d52; padding: 3px 9px; border-radius: 5px; }
.vh-tip { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #9aa1a8; }
.vh-compare-bar { display: flex; align-items: center; gap: 10px; margin-top: 12px; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); color: var(--el-text-color-regular); }
.vh-upload { display: flex; align-items: center; gap: 12px; margin-top: 14px; padding-top: 12px; border-top: 1px solid #f1f1f2; font-size: 12px; color: var(--ctms-text-2); }
.vh-upload b { color: #24242d; }
</style>
