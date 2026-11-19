<script setup>
import { reactive, watch } from 'vue'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'

/**
 * SOP 检查项 —— 新建 / 编辑
 * 「分组」决定明细区的归组展示，可从已有分组里选，也可直接输入新分组。
 */
const props = defineProps({
  modelValue: { type: Boolean, default: false },
  available: Boolean,
  /** null = 新建 */
  item: { type: Object, default: null },
  /** 该模板已有分组，供选择 */
  categories: { type: Array, default: () => [] },
  /** 下一个可用编号（新建时展示，只读） */
  nextId: { type: String, default: '' }
})
const emit = defineEmits(['update:modelValue', 'save'])

const form = reactive({ id: '', category: '', item: '', required: true })
const { markBaseline, close } = useFormLeaveGuard(form, () => props.modelValue, () => emit('update:modelValue', false))
defineExpose({ markBaseline, close })
const errors = reactive({ category: '', item: '' })

watch(() => props.modelValue, v => {
  if (!v) return
  errors.category = ''
  errors.item = ''
  const it = props.item
  Object.assign(form, it
    ? { id: it.id || '', category: it.category || '', item: it.item || '', required: it.required !== false }
    : { id: props.nextId || '', category: props.categories[0] || '', item: '', required: true })
  markBaseline()
})

function submit() {
  if (!props.available) return
  errors.category = ''
  errors.item = ''
  const category = String(form.category || '').trim()
  const item = String(form.item || '').trim()
  if (!category) errors.category = '请选择或输入分组'
  if (!item) errors.item = '请填写检查内容'
  if (errors.category || errors.item) return
  emit('save', { id: form.id, category, item, required: form.required })
}
</script>

<template>
  <el-dialog
    :model-value="modelValue && available"
    :title="item ? '编辑检查项' : '新增检查项'"
    width="560px"
    append-to-body
    destroy-on-close
    :before-close="close"
    @update:model-value="v => emit('update:modelValue', v)"
  >
    <el-form label-width="92px" label-position="left">
      <el-form-item v-if="!item" label="检查项编号">
        <el-input v-model="form.id" disabled style="width:150px" />
        <span class="sop-tip">按现有编号自动递增</span>
      </el-form-item>
      <el-form-item label="分组" required :error="errors.category">
        <el-select
          v-model="form.category"
          filterable
          allow-create
          default-first-option
          placeholder="选择已有分组，或直接输入新分组"
          style="width:100%"
        >
          <el-option v-for="c in categories" :key="c" :label="c" :value="c" />
        </el-select>
      </el-form-item>
      <el-form-item label="检查内容" required :error="errors.item">
        <el-input v-model="form.item" type="textarea" :rows="3" placeholder="如 核对知情同意书版本、签署日期及签名完整性" />
      </el-form-item>
      <el-form-item label="要求">
        <el-radio-group v-model="form.required">
          <el-radio :value="true">必查</el-radio>
          <el-radio :value="false">选查</el-radio>
        </el-radio-group>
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
