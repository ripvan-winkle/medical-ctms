<script setup>
/**
 * 试验参与者源文件：上传 / 上传新版本
 *
 * 源文件是核查第一现场，所以这里比 TMF 侧多两条硬约束：
 *  · **知情同意书必须填签署日期**，且不得晚于试验参与者档案的「知情同意日期」
 *    （GCP 2020 第二十三条：ICF 须在任何试验相关操作之前签署）
 *  · 上传即**受控**（不可删除，只能作废）—— 文案里写清楚，避免用户以为能删
 */
import { computed, reactive, ref, watch } from 'vue'
import { SUBJECT_FILE_CATEGORIES, ICF_CATEGORY, checkIcfSignedDate } from '../../../data/subjectFiles.js'
import SignatureDialog from '../../common/SignatureDialog.vue'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'

const props = defineProps({
  modelValue: Boolean,
  preflight: { type: Function, default: null },
  /** 'new' 上传新文件 | 'version' 上传新版本 */
  mode: { type: String, default: 'new' },
  /** mode='version' 时的目标文件 */
  file: { type: Object, default: null },
  /** 目标目录名（new 时展示） */
  folderName: { type: String, default: '' },
  /** 试验参与者行（取 screenNo / icfDate 做校验） */
  subject: { type: Object, default: null }
})
const emit = defineEmits(['update:modelValue', 'save'])

const form = reactive({ name: '', category: '', signedDate: '', version: 'V1.0', versionDate: '', remark: '' })
const error = ref('')
const { markBaseline } = useFormLeaveGuard(form, () => props.modelValue, () => {})
defineExpose({ markBaseline })

const isVersion = computed(() => props.mode === 'version')
const title = computed(() => (isVersion.value ? '上传新版本' : '上传试验参与者文件'))
const needSignDate = computed(() => form.category === ICF_CATEGORY)

/** 版本号自增：V2.1 → V2.2（取不到就退回 V1.0） */
function nextVersion(v) {
  const m = String(v || '').match(/^V?(\d+)\.(\d+)$/i)
  if (!m) return 'V1.0'
  return `V${m[1]}.${Number(m[2]) + 1}`
}

watch(() => props.modelValue, (v) => {
  if (!v) return
  error.value = ''
  const today = new Date().toISOString().slice(0, 10)
  if (isVersion.value && props.file) {
    Object.assign(form, {
      name: props.file.name,
      category: props.file.category || '',
      signedDate: props.file.signedDate || '',
      version: nextVersion(props.file.version),
      versionDate: today,
      remark: ''
    })
  } else {
    Object.assign(form, { name: '', category: '', signedDate: '', version: 'V1.0', versionDate: today, remark: '' })
  }
  markBaseline()
}, { immediate: true })

/** 实时提示 ICF 校验结果（不阻断填写，只提前告知） */
const icfHint = computed(() => {
  if (!needSignDate.value) return { type: 'ok', text: '' }
  if (!form.signedDate) return { type: 'warn', text: `知情同意书必须填写签署日期；台账登记的知情同意日期为 ${props.subject?.icfDate || '未登记'}` }
  const r = checkIcfSignedDate(form.category, form.signedDate, props.subject?.icfDate)
  return r.ok
    ? { type: 'ok', text: `签署日期不晚于台账登记的 ${props.subject?.icfDate}，符合 GCP 第二十三条` }
    : { type: 'error', text: r.why }
})

/** 知情同意是 GCP 关键动作：上传 ICF 前必须电子签名（2026-10-27） */
const sigVisible = ref(false)
let signedSnapshot = ''
watch(() => props.modelValue, value => { if (!value) sigVisible.value = false })
watch(() => props.preflight?.(), value => { if (value) sigVisible.value = false })
function currentError() {
  const contextError = props.preflight?.() || ''
  if (contextError) return contextError
  if (!form.name.trim() || !form.category) return '请填写文件名并选择文件类别'
  const check = checkIcfSignedDate(form.category, form.signedDate, props.subject?.icfDate)
  return check.ok ? '' : check.why
}
function validateSignature() {
  return currentError() || (JSON.stringify(form) === signedSnapshot ? true : '签署内容已变化，请重新确认')
}
function save() {
  error.value = ''
  const message = currentError()
  if (message) { error.value = message; return }
  // 知情同意书才需要签名；其他类别文件直接保存
  if (needSignDate.value) { signedSnapshot = JSON.stringify(form); sigVisible.value = true; return }
  doSave()
}
function doSave() {
  const message = currentError()
  if (message) { error.value = message; return }
  emit('save', {
    mode: props.mode,
    name: form.name.trim(),
    category: form.category,
    signedDate: form.signedDate,
    version: form.version,
    versionDate: form.versionDate,
    remark: form.remark
  })
}
function onSigned() {
  sigVisible.value = false
  const result = validateSignature()
  if (result !== true) { error.value = result; return }
  doSave()
}
</script>

<template>
  <section class="subject-file-form">
    <header><el-button link type="primary" @click="emit('update:modelValue', false)">← 返回试验参与者文件</el-button><h1>{{ title }}</h1></header>
    <el-alert v-if="preflight?.()" :title="preflight()" type="warning" :closable="false" />
    <div v-show="!preflight?.()">
    <el-form label-width="100px">
      <el-form-item v-if="!isVersion" label="上传到"><el-input :model-value="folderName || '未选择目录'" disabled /></el-form-item>
      <el-form-item v-else label="目标文件"><el-input :model-value="file?.name || ''" disabled /></el-form-item>
      <el-form-item v-if="!isVersion" label="文件名" required>
        <el-input v-model="form.name" placeholder="如 ICF_V3.0_签署页.pdf" />
      </el-form-item>
      <el-form-item v-if="!isVersion" label="文件类别" required>
        <el-select v-model="form.category" style="width:100%" placeholder="选择类别">
          <el-option v-for="c in SUBJECT_FILE_CATEGORIES" :key="c" :label="c" :value="c" />
        </el-select>
      </el-form-item>
      <el-form-item v-if="needSignDate" label="签署日期" required>
        <el-date-picker v-model="form.signedDate" value-format="YYYY-MM-DD" type="date" style="width:100%" placeholder="ICF 实际签署日期" />
      </el-form-item>
      <div class="sf-form-grid">
        <el-form-item label="版本号"><el-input v-model="form.version" /></el-form-item>
        <el-form-item label="版本日期"><el-date-picker v-model="form.versionDate" value-format="YYYY-MM-DD" type="date" style="width:100%" /></el-form-item>
      </div>
      <el-form-item label="版本说明"><el-input v-model="form.remark" type="textarea" :rows="3" placeholder="填写本版本内容或变更说明" /></el-form-item>
    </el-form>

    <div v-if="needSignDate && icfHint.text" class="sf-icf-hint" :class="icfHint.type">{{ icfHint.text }}</div>
    <div v-if="error" class="sf-error">{{ error }}</div>
    <div class="sf-control-tip">
      上传即置为<b>受控</b>状态：源文件<b>不可删除</b>，只能「作废」（记录与版本全部保留）；每次操作写入文件历史。
    </div>

    <footer class="subject-file-actions">
      <el-button @click="emit('update:modelValue', false)">取消</el-button>
      <el-button type="primary" :disabled="isVersion ? false : !form.name.trim()" @click="save">{{ isVersion ? '保存新版本' : '上传' }}</el-button>
    </footer>
        <!-- 知情同意电子签名 -->
    <SignatureDialog
      v-model="sigVisible"
      target="知情同意"
      :target-id="props.subject?.screenNo || ''"
      meaning="确认知情同意书签署"
      :content="{ screenNo: props.subject?.screenNo, name: form.name, signedDate: form.signedDate, version: form.version }"
      :validate="validateSignature"
      :signer="props.subject?.name || '当前用户'"
      signer-role="受试者/研究者"
      @signed="onSigned"
    />
    </div>
  </section>
</template>

<style scoped>
.subject-file-form { min-height: 0; padding: 8px 0 20px; }
.subject-file-form h1 { margin: 8px 0 20px; font-size: 24px; }
.subject-file-actions { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 8px; margin-top: 20px; }
@media (max-width: 767px) { .sf-form-grid { grid-template-columns: 1fr !important; } .subject-file-form :deep(.el-form-item) { display: block; } .subject-file-form :deep(.el-form-item__label) { width: auto !important; justify-content: flex-start; } .subject-file-form :deep(.el-form-item__content) { margin-left: 0 !important; } }
.sf-form-grid { display: grid; grid-template-columns: 1fr 1fr; column-gap: 12px; }
.sf-icf-hint { margin: 0 0 8px; padding: 8px 10px; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); border: 1px solid #e6e6e7; background: #f7f7f8; color: #50505b; }
.sf-icf-hint.ok { border-color: #cfe6d8; background: #f2faf5; color: #2f7d52; }
.sf-icf-hint.warn { border-color: #e6d5a8; background: #fdf8ec; color: #8a6d1f; }
.sf-icf-hint.error { border-color: #f0c4c4; background: #fdf1f1; color: #a01838; }
.sf-error { margin-bottom: 8px; padding: 8px 10px; border: 1px solid #f0c4c4; background: #fdf1f1; color: #a01838; font-size: 12px; }
.sf-control-tip { padding: 8px 10px; border: 1px solid #d9e6f5; background: #f0f6ff; color: #50505b; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.sf-control-tip b { color: #1a5fb4; }
</style>
