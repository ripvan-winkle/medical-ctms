<script setup>
import PageBackButton from './PageBackButton.vue'
import PageFrame from './PageFrame.vue'
import PageHeader from './PageHeader.vue'
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { InfoFilled, UploadFilled } from '@element-plus/icons-vue'
import { useFormLeaveGuard } from '../../composables/useFormLeaveGuard.js'

/**
 * 通用「新增」表单弹窗
 *
 * 用字段 schema 描述表单，避免各业务页重复实现同构弹窗。
 * 字段定义：
 *   { key, label, type, options?, required?, placeholder?, tip?, span?, rows?, min?, max?, onChange? }
 *   type: text | number | date | select | multiselect | textarea | files
 *   files —— 拖拽上传框（支持 multiple 批量选择）；表单值为 [{ name, size }]
 *   onChange(form, value) —— 字段联动（如「选账号后带出该账号绑定的邮箱」）
 */
const props = defineProps({
  modelValue: { type: Boolean, default: false },
  available: { type: Boolean, default: false },
  title: { type: String, default: '新增' },
  /** 表单字段定义 */
  fields: { type: Array, default: () => [] },
  /** 字段默认值（按 key 覆盖） */
  defaults: { type: Object, default: () => ({}) },
  /** 弹窗宽度 */
  width: { type: String, default: '620px' },
  /** 顶部提示（业务说明） */
  intro: { type: String, default: '' },
  /** 保存按钮文案 */
  confirmText: { type: String, default: '保存' },
  /** 两列布局 */
  columns: { type: Number, default: 2 },
  unavailableText: { type: String, default: '当前项目不存在、编号不唯一或无权操作' },
  protectDraft: { type: Boolean, default: false }
})
const emit = defineEmits(['update:modelValue', 'save'])

const formRef = ref(null)
const form = reactive({})
const saving = ref(false)
const { markBaseline } = useFormLeaveGuard(form, () => props.modelValue, () => {})
defineExpose({ markBaseline })

function buildForm() {
  Object.keys(form).forEach(k => delete form[k])
  props.fields.forEach(f => {
    form[f.key] = props.defaults[f.key] !== undefined
      ? props.defaults[f.key]
      : (f.type === 'multiselect' || f.type === 'files' ? [] : '')
  })
}

/** 文件选择/移除：把 el-upload 的文件列表同步到表单值（只留名称与大小） */
function syncFiles(f, uploadFiles) {
  form[f.key] = (uploadFiles || []).map(u => ({ name: u.name, size: u.size || 0 }))
  notifyChange(f, form[f.key])
}

watch(() => props.modelValue, v => { if (v) { buildForm(); markBaseline() } }, { immediate: true })

const rules = computed(() => {
  const r = {}
  props.fields.forEach(f => {
    if (f.type === 'files') {
      // 文件字段是数组：required 用自定义校验判 length（async-validator 的 required 对空数组不可靠 ✗）
      r[f.key] = f.required
        ? [{ validator: (rule, value, cb) => (Array.isArray(value) && value.length ? cb() : cb(new Error(`请上传${f.label}`))), trigger: 'change' }]
        : []
    } else if (f.required) {
      r[f.key] = [{ required: true, message: `请填写${f.label}`, trigger: f.type === 'select' || f.type === 'date' || f.type === 'multiselect' ? 'change' : 'blur' }]
    }
  })
  return r
})

/** 宽度：整行字段占满，其余按 columns 分列 */
function itemSpan(f) {
  if (f.span === 24) return 24
  return Math.floor(24 / props.columns)
}

/** 字段值变化回调 —— 用于字段联动（如选账号后带出绑定邮箱） */
function notifyChange(f, value) {
  if (typeof f.onChange === 'function') f.onChange(form, value)
}

async function submit() {
  if (!formRef.value || !props.available) return
  try {
    await formRef.value.validate()
  } catch (e) {
    return
  }
  saving.value = true
  emit('save', { ...form })
  saving.value = false
}
</script>

<template>
  <PageFrame kind="workspace" class="create-record-page">
    <PageHeader :title="title">
      <template #back><PageBackButton @click="emit('update:modelValue', false)">返回列表</PageBackButton></template>
    </PageHeader>
    <template v-if="available">
    <div v-if="intro" class="crd-intro">
      <el-icon><InfoFilled /></el-icon>
      <span>{{ intro }}</span>
    </div>

    <el-form class="ctms-surface" ref="formRef" :model="form" :rules="rules" label-position="top">
      <el-row :gutter="14">
        <el-col v-for="f in fields" :key="f.key" :span="itemSpan(f)" :xs="24">
          <el-form-item :label="f.label" :prop="f.key">
            <el-input
              v-if="!f.type || f.type === 'text'"
              v-model="form[f.key]"
              :placeholder="f.placeholder || `请输入${f.label}`"
              clearable
            />
            <el-input
              v-else-if="f.type === 'number'"
              v-model="form[f.key]"
              type="number"
              :placeholder="f.placeholder || `请输入${f.label}`"
            />
            <el-date-picker
              v-else-if="f.type === 'date'"
              v-model="form[f.key]"
              type="date"
              value-format="YYYY-MM-DD"
              style="width: 100%"
              :placeholder="f.placeholder || '选择日期'"
              @change="v => notifyChange(f, v)"
            />
            <el-select
              v-else-if="f.type === 'select'"
              v-model="form[f.key]"
              filterable
              clearable
              style="width: 100%"
              :placeholder="f.placeholder || `请选择${f.label}`"
              @change="v => notifyChange(f, v)"
            >
              <el-option
                v-for="o in f.options"
                :key="typeof o === 'string' ? o : o.value"
                :label="typeof o === 'string' ? o : o.label"
                :value="typeof o === 'string' ? o : o.value"
              />
            </el-select>
            <el-select
              v-else-if="f.type === 'multiselect'"
              v-model="form[f.key]"
              multiple
              filterable
              collapse-tags
              collapse-tags-tooltip
              style="width: 100%"
              :placeholder="f.placeholder || `请选择${f.label}`"
              @change="v => notifyChange(f, v)"
            >
              <el-option
                v-for="o in f.options"
                :key="typeof o === 'string' ? o : o.value"
                :label="typeof o === 'string' ? o : o.label"
                :value="typeof o === 'string' ? o : o.value"
              />
            </el-select>
            <el-input
              v-else-if="f.type === 'textarea'"
              v-model="form[f.key]"
              type="textarea"
              :rows="f.rows || 3"
              :placeholder="f.placeholder || `请输入${f.label}`"
            />
            <el-upload
              v-else-if="f.type === 'files'"
              drag
              multiple
              :auto-upload="false"
              :on-change="(file, list) => syncFiles(f, list)"
              :on-remove="(file, list) => syncFiles(f, list)"
              class="crd-upload"
            >
              <el-icon class="el-icon--upload"><UploadFilled /></el-icon>
              <div class="el-upload__text">将文件拖到此处，或 <em>点击选择</em></div>
              <template #tip>
                <div class="el-upload__tip">{{ f.tip || '支持一次选择多份文件（批量上传）' }}</div>
              </template>
            </el-upload>
            <div v-if="f.tip && f.type !== 'files'" class="crd-tip">{{ f.tip }}</div>
          </el-form-item>
        </el-col>
      </el-row>
    </el-form>

    <div class="crd-actions"><el-button @click="emit('update:modelValue', false)">取消</el-button><el-button type="primary" :loading="saving" @click="submit">{{ confirmText }}</el-button></div>
    </template>
    <el-empty v-else :description="unavailableText" />
  </PageFrame>
</template>

<style scoped>
.create-record-page { height: 100%; min-height: 0; overflow: auto; }
.create-record-page > .el-form { max-width: 960px; padding: 20px; background: #fff; }
.crd-actions { max-width: 960px; display: flex; justify-content: flex-end; gap: 8px; padding: 16px 0; }
.crd-intro {
  display: flex; gap: 8px; padding: 10px 12px; margin-bottom: 14px;
  border-radius: 6px; background: #f0f6ff; color: #0066f2; font-size: 12px; line-height: 1.7;
}
.crd-intro .el-icon { margin-top: 3px; flex: 0 0 auto; }
.crd-tip { margin-top: 5px; font-size: var(--ctms-fs-aux); color: var(--ctms-text-2); line-height: var(--ctms-lh-aux); }
.crd-upload { width: 100%; }
.crd-upload .el-upload__tip { color: var(--ctms-text-2); line-height: 1.6; }
@media (max-width: 767px) { .create-record-page > .el-form { padding: 12px; } }
</style>
