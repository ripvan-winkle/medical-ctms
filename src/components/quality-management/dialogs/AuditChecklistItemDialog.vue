<script setup>
/**
 * 稽查检查项 —— 新增 / 编辑
 * 主题可自由输入（allow-create）：字典允许按实际稽查主题扩展，不锁死为默认 7 个主题。
 */
import { computed, reactive, ref, watch } from 'vue'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'

const props = defineProps({
  modelValue: Boolean,
  available: Boolean,
  record: Object,
  topics: { type: Array, default: () => [] }
})
const emit = defineEmits(['update:modelValue', 'save'])

const form = reactive({ id: '', topic: '', item: '', basis: '', enabled: true })
const { markBaseline, close } = useFormLeaveGuard(form, () => props.modelValue, () => emit('update:modelValue', false))
defineExpose({ markBaseline, close })
const isEdit = computed(() => Boolean(form.id))
const formRef = ref(null)
const rules = {
  topic: [{ required: true, message: '请选择或填写主题', trigger: 'change' }],
  item: [{ required: true, message: '请填写检查项', trigger: 'blur' }]
}

watch(() => props.modelValue, visible => {
  if (!visible) return
  const r = props.record
  Object.assign(form, r
    ? { id: r.id || '', topic: r.topic || '', item: r.item || '', basis: r.basis || '', enabled: r.enabled !== false }
    : { id: '', topic: props.topics[0] || '', item: '', basis: '', enabled: true })
  markBaseline()
})

async function submit() {
  if (!props.available) return
  const ok = formRef.value ? await formRef.value.validate().catch(() => false) : false
  if (!ok || !props.available) return
  emit('save', { ...form })
}
</script>

<template>
  <el-dialog :model-value="modelValue && available" :before-close="close" @update:model-value="emit('update:modelValue', $event)" :title="isEdit ? '编辑检查项' : '新增检查项'" width="660px" align-center>
    <el-form ref="formRef" :model="form" :rules="rules" label-width="90px" class="management-form">
      <el-form-item label="主题" prop="topic">
        <el-select v-model="form.topic" filterable allow-create default-first-option placeholder="选择主题或输入新主题" style="width:100%">
          <el-option v-for="t in topics" :key="t" :label="t" :value="t" />
        </el-select>
      </el-form-item>
      <el-form-item label="检查项" prop="item">
        <el-input v-model="form.item" type="textarea" :rows="2" placeholder="如 ICF 签署日期早于任何试验相关操作" />
      </el-form-item>
      <el-form-item label="依据">
        <el-input v-model="form.basis" placeholder="如 GCP 第二十三条 / SOP-ORG-002" />
      </el-form-item>
      <el-form-item label="启用">
        <el-switch v-model="form.enabled" inline-prompt active-text="启" inactive-text="停" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="close()">取消</el-button>
      <el-button type="primary" @click="submit">保存</el-button>
    </template>
  </el-dialog>
</template>
