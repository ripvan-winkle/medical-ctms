<script setup>
import { reactive, watch } from 'vue'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'

/**
 * SOP 检查表模板 —— 新建 / 编辑
 * 只维护模板本身的基本信息；检查项在右侧明细区逐项维护。
 */
const props = defineProps({
  modelValue: { type: Boolean, default: false },
  available: Boolean,
  /** null = 新建 */
  template: { type: Object, default: null },
  /** 已有模板编号，用于查重 */
  existedCodes: { type: Array, default: () => [] }
})
const emit = defineEmits(['update:modelValue', 'save'])

const APPLICABLE_TYPES = ['例行/阶段质控', '专项质控', '监查/稽查', '中心质控', '结题质控']

const form = reactive({ code: '', name: '', version: 'V1.0', applicableType: APPLICABLE_TYPES[0], note: '' })
const { markBaseline, close } = useFormLeaveGuard(form, () => props.modelValue, () => emit('update:modelValue', false))
defineExpose({ markBaseline, close })
const errors = reactive({ code: '', name: '' })

watch(() => props.modelValue, v => {
  if (!v) return
  errors.code = ''
  errors.name = ''
  const t = props.template
  Object.assign(form, t
    ? { code: t.code || '', name: t.name || '', version: t.version || 'V1.0', applicableType: t.applicableType || APPLICABLE_TYPES[0], note: t.note || '' }
    : { code: '', name: '', version: 'V1.0', applicableType: APPLICABLE_TYPES[0], note: '' })
  markBaseline()
})

function submit() {
  if (!props.available) return
  errors.code = ''
  errors.name = ''
  const code = String(form.code || '').trim()
  const name = String(form.name || '').trim()
  if (!code) errors.code = '请填写模板编号'
  if (!name) errors.name = '请填写模板名称'
  if (code && props.existedCodes.includes(code) && code !== props.template?.code) {
    errors.code = '该编号已存在'
  }
  if (errors.code || errors.name) return
  emit('save', { code, name, version: String(form.version || 'V1.0').trim(), applicableType: form.applicableType, note: form.note })
}
</script>

<template>
  <el-dialog
    :model-value="modelValue && available"
    :title="template ? '编辑检查表模板' : '新增检查表模板'"
    width="560px"
    append-to-body
    destroy-on-close
    :before-close="close"
    @update:model-value="v => emit('update:modelValue', v)"
  >
    <el-form label-width="92px" label-position="left">
      <el-form-item label="模板编号" required :error="errors.code">
        <el-input v-model="form.code" placeholder="如 SOP-QC-004" />
      </el-form-item>
      <el-form-item label="模板名称" required :error="errors.name">
        <el-input v-model="form.name" placeholder="如 生物样本专项质控检查表" />
      </el-form-item>
      <el-form-item label="版本号">
        <el-input v-model="form.version" placeholder="如 V1.0" style="width:150px" />
        <span class="sop-tip">改动检查项时自动递增</span>
      </el-form-item>
      <el-form-item label="适用类型">
        <el-select v-model="form.applicableType" style="width:100%">
          <el-option v-for="t in APPLICABLE_TYPES" :key="t" :label="t" :value="t" />
        </el-select>
      </el-form-item>
      <el-form-item label="备注">
        <el-input v-model="form.note" type="textarea" :rows="2" placeholder="选填：来源、适用范围等" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="close()">取消</el-button>
      <el-button type="primary" @click="submit">保存</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.sop-tip { margin-left: 10px; font-size: 12px; color: var(--ctms-text-2); }
</style>
