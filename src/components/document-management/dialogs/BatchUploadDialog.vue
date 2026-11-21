<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageHeader from '../../common/PageHeader.vue'
import PageFrame from '../../common/PageFrame.vue'
/**
 * 文档批量上传
 *
 * 与「立项资料管理 → 批量上传立项资料」同思路，但目标不是固定清单，
 * 而是**文档库的目录树（支持任意层级、可跨项目）**：
 * 按文件名里的「项目_目录[_子目录…]_文件名」自动定位目标目录，
 * 解析不到的（或想改的）在列表里手动指定目录。
 *
 * 规则解析在 `utils/documentUploadRule.js`（纯函数，可单独校验）。
 */
import { computed, ref, shallowReactive, watch } from 'vue'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
import { Delete, UploadFilled, Warning } from '@element-plus/icons-vue'
import {
  parseUploadFileName,
  folderPathText,
  findLibraryFolder,
  inspectUploadTarget,
  validUploadProject,
  documentNameConflict,
  uploadTargetOptions,
  UPLOAD_RULE_EXAMPLE
} from '../../../utils/documentUploadRule.js'

const props = defineProps({
  modelValue: Boolean,
  available: Boolean,
  /** 当前工作区项目编号（用于标出「非本项目」并做默认定位） */
  projectNo: { type: String, default: '' },
  /** 当前所在目录 id —— 解析不到时作为默认目标 */
  fallbackFolderId: { type: String, default: '' }
})
const emit = defineEmits(['update:modelValue', 'submit'])


const files = ref([])
const options = ref([])
const targetBindings = shallowReactive(new Map())
const today = () => new Date().toISOString().slice(0, 10)
const form = ref({ version: 'V1.0', versionDate: today(), autoArchive: true })
const openedProject = ref('')
const { markBaseline } = useFormLeaveGuard(() => ({ form: form.value, files: files.value.map(f => ({ fileName: f.fileName, storedName: f.storedName, targetFolderId: f.targetFolderId })) }), () => props.modelValue, () => {})
defineExpose({ markBaseline, removeUploaded: names => { const done = new Set(names); names.forEach(name => targetBindings.delete(name)); files.value = files.value.filter(file => !done.has(file.fileName)); return files.value.length } })

const cascaderProps = {
  value: 'id',
  label: 'name',
  children: 'children',
  checkStrictly: true,
  emitPath: false
}

watch(() => props.modelValue, (v) => {
  if (!v) return
  openedProject.value = props.projectNo
  files.value = []
  targetBindings.clear()
  options.value = uploadTargetOptions()
  form.value = { version: 'V1.0', versionDate: today(), autoArchive: true }
  markBaseline()
}, { immediate: true })

/**
 * 解析不到时的默认目标目录
 * ⚠️ 只有当前停留在**项目下的子目录**时才预填（省得逐条选）；
 *    停在项目根 / 文档库根时不预填 —— 否则文件会落在项目根目录，属于"能传但位置不对"。
 */
function defaultTargetId() {
  const f = findLibraryFolder(props.fallbackFolderId)
  return f && !f.projectNo ? props.fallbackFolderId : ''
}

function onPick(file) {
  const arr = file ? [file] : []
  arr.forEach(f => {
    const raw = f.raw || {}
    const name = f.name || raw.name || '未命名文件'
    if (files.value.some(x => x.fileName === name)) return
    const parsed = parseUploadFileName(name)
    const targetId = parsed.matched ? parsed.folderNode.id : parsed.ambiguous ? '' : defaultTargetId()
    const entry = {
      fileName: name,
      storedName: parsed.storedName,
      matched: parsed.matched,
      reason: parsed.reason,
      projectNode: parsed.projectNode,
      folderPath: parsed.folderPath,
      targetFolderId: targetId || '',
      // 解析到的项目不是当前工作区项目时提醒（允许，但要显式看见）
      crossProject: Boolean(targetId && inspectUploadTarget(targetId)?.projectNo && inspectUploadTarget(targetId).projectNo !== props.projectNo)
    }
    files.value.push(entry)
    bindTarget(entry)
  })
}

function removeFile(i) { targetBindings.delete(files.value[i]?.fileName); files.value.splice(i, 1) }
function clearAll() { targetBindings.clear(); files.value = [] }

function bindTarget(row) {
  const target = inspectUploadTarget(row.targetFolderId)
  if (!target || target.locked || !validUploadProject(target.projectNo)) { targetBindings.delete(row.fileName); return }
  const path = folderPathText(row.targetFolderId)
  row.folderPath = path ? path.split(' / ') : []
  row.crossProject = target.projectNo !== props.projectNo
  targetBindings.set(row.fileName, { node: target.node, projectNo: target.projectNo, path })
}
function targetValid(row) {
  const binding = targetBindings.get(row.fileName)
  const target = inspectUploadTarget(row.targetFolderId)
  return !!(binding && target && !target.locked && validUploadProject(target.projectNo) && target.node === binding.node && target.projectNo === binding.projectNo && folderPathText(row.targetFolderId) === binding.path)
}

/** 手动改目标目录后，路径与「是否命中」都按新目标重算 */
function onTargetChange(row, id) {
  row.targetFolderId = id
  const path = folderPathText(id)
  row.folderPath = path ? path.split(' / ') : []
  const target = inspectUploadTarget(id)
  row.crossProject = Boolean(target?.projectNo && target.projectNo !== props.projectNo)
  bindTarget(row)
  if (!row.matched && id) { row.reason = '' }
}

function nameConflict(row) {
  const binding = targetBindings.get(row.fileName)
  const name = String(row.storedName || '').trim()
  if (!name || (binding && documentNameConflict(binding.node, name))) return true
  return files.value.some(other => other !== row && other.targetFolderId === row.targetFolderId && String(other.storedName || '').trim() === name)
}
const readyRows = computed(() => files.value.filter(f => targetValid(f) && !nameConflict(f)))
const unreadyCount = computed(() => files.value.length - readyRows.value.length)
const crossCount = computed(() => readyRows.value.filter(f => f.crossProject).length)
const autoCount = computed(() => files.value.filter(f => f.matched).length)

function confirm() {
  if (!props.available || !props.projectNo || openedProject.value !== props.projectNo || !readyRows.value.length) return
  emit('submit', {
    projectNo: openedProject.value,
    version: form.value.version,
    versionDate: form.value.versionDate,
    autoArchive: form.value.autoArchive,
    files: readyRows.value.map(f => ({ fileName: f.fileName, storedName: f.storedName, targetFolderId: f.targetFolderId, targetBinding: targetBindings.get(f.fileName) }))
  })
}
</script>

<template>
  <PageFrame kind="workspace" class="batch-upload-page">
    <PageHeader title="批量上传文档">
      <template #back><PageBackButton @click="emit('update:modelValue', false)">返回文档管理</PageBackButton></template>
    </PageHeader>
    <template v-if="available && openedProject === projectNo">
    <!-- 规则说明：上传界面必须把规则讲清楚，否则用户不知道该怎么命名 -->
    <div class="bu-rule">
      <div class="bu-rule-title">
        <b>命名规则</b>
        <span>文件名按 <code>项目_目录[_子目录…]_文件名</code> 命名即可自动归位</span>
      </div>
      <div class="bu-rule-sample">
        <span class="bu-seg" v-for="(p, i) in UPLOAD_RULE_EXAMPLE.parts" :key="i">
          {{ p.text }}<em>{{ p.label }}</em>
        </span>
      </div>
      <div class="bu-rule-note">
        · 项目可写<b>项目名或项目编号</b>（如 <code>CTMS-2026-001</code>）；目录可写<b>任意层级</b>，用 <code>_</code> 继续往下写。<br />
        · {{ UPLOAD_RULE_EXAMPLE.note }}<br />
        · <b>前缀会被去掉</b>：上例入库的文件名是「研究者手册.pdf」。<b>解析不到的文件请在下方手动指定目录</b>，不影响一起上传。
      </div>
    </div>

    <el-upload drag action="#" :auto-upload="false" multiple :show-file-list="false" :on-change="onPick" class="bu-upload" aria-label="选择要批量上传的文档">
      <el-icon class="el-icon--upload"><UploadFilled /></el-icon>
      <div class="el-upload__text">拖拽多个文件到此处，或 <em>点击选择</em></div>
      <template #tip>
        <div class="el-upload__tip" role="status">
          Mock 模式，不会真实上传 · 已选 {{ files.length }} 个，按规则命中 {{ autoCount }} 个<template v-if="unreadyCount">，待处理 {{ unreadyCount }} 个</template>
        </div>
      </template>
    </el-upload>

    <div class="bu-options">
      <el-form inline size="small" class="bu-form">
        <el-form-item label="版本号"><el-input v-model="form.version" style="width:110px" /></el-form-item>
        <el-form-item label="版本日期"><el-date-picker v-model="form.versionDate" value-format="YYYY-MM-DD" type="date" style="width:150px" /></el-form-item>
        <el-form-item label="自动归档">
          <el-switch v-model="form.autoArchive" inline-prompt active-text="是" inactive-text="否" />
        </el-form-item>
      </el-form>
      <span class="bu-opt-note">
        自动归档 = 上传即置为<b>受控归档</b>状态（不可删除；仍可上传新版本）。批量入库多为工作稿，按需开启。
      </span>
    </div>

    <div v-if="files.length" class="bu-list">
      <div class="bu-list-head">
        <span>文件</span><span>解析结果</span><span>目标目录（可改）</span><span>入库文件名</span><span></span>
      </div>
      <div v-for="(f, i) in files" :key="f.fileName" class="bu-row" :class="{ unmatched: !f.matched, unready: !targetValid(f) || nameConflict(f) }">
        <span class="bu-file" :title="f.fileName">{{ f.fileName }}</span>
        <span class="bu-parse">
          <template v-if="f.matched">
            <b>{{ f.projectNode.name }}</b>
            <em>{{ f.folderPath.join(' / ') }}</em>
          </template>
          <template v-else>
            <el-icon class="bu-warn-icon"><Warning /></el-icon>
            <em class="bu-reason">{{ f.reason }}</em>
          </template>
          <span v-if="f.crossProject" class="bu-cross">非当前项目</span>
          <span v-if="f.targetFolderId && !targetValid(f)" class="bu-reason">目标或所属项目不可确认，请重新选择或确认目录</span>
          <span v-if="f.targetFolderId && targetValid(f) && nameConflict(f)" class="bu-reason">入库名称为空或与同目录文件冲突，请更换目标或移除重复项</span>
          <el-button v-if="f.targetFolderId && !targetValid(f)" link type="primary" @click="bindTarget(f)">重新确认目录</el-button>
        </span>
        <el-form-item :label="`选择 ${f.fileName} 的目标目录`" class="bu-target-field">
        <el-cascader
          :model-value="f.targetFolderId"
          :options="options"
          :props="cascaderProps"
          size="small"
          filterable
          clearable
          placeholder="选择目标目录"
          style="width:100%"
          @update:model-value="id => onTargetChange(f, id)"
        />
        </el-form-item>
        <span class="bu-stored" :title="f.storedName">{{ f.storedName }}</span>
        <el-button link type="danger" size="small" :icon="Delete" :aria-label="`移除 ${f.fileName}`" @click="removeFile(i)" />
      </div>
    </div>

    <div v-if="files.length" class="bu-foot-stat">
      <span>可上传 <b>{{ readyRows.length }}</b> 个</span>
      <span v-if="unreadyCount" class="bu-foot-warn">待处理 {{ unreadyCount }} 个（目录或文件名需核对，不会上传）</span>
      <span v-if="crossCount" class="bu-foot-warn">将写入其他项目 {{ crossCount }} 个</span>
      <el-button link type="primary" size="small" @click="clearAll">清空列表</el-button>
    </div>

    </template>
    <div class="batch-upload-actions"><el-button @click="emit('update:modelValue', false)">返回</el-button><el-button v-if="available && openedProject === projectNo" type="primary" :disabled="!readyRows.length" @click="confirm">确认上传 {{ readyRows.length }} 个</el-button></div>
    <el-empty v-if="!available || openedProject !== projectNo" description="项目或权限已变化，请返回后重新打开" />
  </PageFrame>
</template>

<style scoped>
.bu-target-field { margin: 0; }
.bu-target-field :deep(.el-form-item__label) { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
.batch-upload-page { height: 100%; min-height: 0; overflow: auto; }
.batch-upload-actions { display: flex; gap: 8px; margin-top: 20px; }
@media (max-width: 767px) { .bu-list { overflow-x: auto; } .bu-list-head, .bu-row { min-width: 780px; } .bu-foot-stat { flex-wrap: wrap; } }

.bu-rule { padding: 10px 12px; border: 1px solid #d9e6f5; background: #f0f6ff; margin-bottom: 12px; }
.bu-rule-title { display: flex; align-items: baseline; gap: 10px; margin-bottom: 8px; }
.bu-rule-title b { color: #24242d; font-size: 13px; }
.bu-rule-title span { color: #50505b; font-size: 12px; }
.bu-rule-title code, .bu-rule-note code { padding: 1px 4px; background: #eaf2fd; color: #1a5fb4; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.bu-rule-sample { display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 8px; }
.bu-seg { display: inline-flex; flex-direction: column; padding: 5px 9px; border: 1px dashed #a8c6e8; background: #fff; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); color: #24242d; }
.bu-seg em { margin-top: 2px; font-style: normal; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #7d8894; }
.bu-rule-note { color: #50505b; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.bu-options { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 12px; flex-wrap: wrap; }
.bu-form { margin: 0; }
.bu-form :deep(.el-form-item) { margin-bottom: 0; margin-right: 14px; }
.bu-opt-note { flex: 1; min-width: 260px; color: #7d8894; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.bu-opt-note b { color: #50505b; }

.bu-list { margin-top: 12px; border: 1px solid #e6e6e7; max-height: 340px; overflow: auto; }
.bu-list-head, .bu-row { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr) 280px minmax(0, .95fr) 40px; gap: 8px; align-items: center; padding: 8px 10px; }
.bu-list-head { position: sticky; top: 0; z-index: 1; background: #f7f7f8; font-size: 12px; color: var(--ctms-text-2); }
.bu-row { border-top: 1px solid #f1f1f2; }
.bu-row.unmatched { background: #fffaf0; }
.bu-row.unready { background: #fef3f3; }
.bu-file, .bu-stored { font-size: 12px; color: #24242d; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.bu-parse { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.bu-parse b { font-size: 12px; color: #24242d; font-weight: 500; }
.bu-parse em { font-style: normal; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #7d8894; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.bu-warn-icon { color: #d79b22; font-size: 14px; }
.bu-reason { color: #8a6a00 !important; }
.bu-cross { align-self: flex-start; margin-top: 2px; padding: 0 5px; border: 1px solid #e6d5a8; background: #fdf8ec; color: #8a6d1f; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.bu-foot-stat { display: flex; align-items: center; gap: 16px; margin-top: 10px; font-size: 12px; color: #50505b; }
.bu-foot-stat b { color: #24242d; }
.bu-foot-warn { color: #8a6a00; }
</style>
