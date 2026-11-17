<script setup>
import { reactive, watch } from 'vue'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'

const props = defineProps({ modelValue: Boolean, parentName: { type: String, default: '文档库' }, available: { type: Boolean, default: true } })
const emit = defineEmits(['update:modelValue', 'save'])
const form = reactive({ name: '', remark: '' })
const { markBaseline, close } = useFormLeaveGuard(form, () => props.modelValue, () => emit('update:modelValue', false))
defineExpose({ markBaseline })

watch(() => props.modelValue, (visible) => {
  if (visible) { Object.assign(form, { name: '', remark: '' }); markBaseline() }
})

function save() {
  if (!props.available || !form.name.trim()) return
  emit('save', { name: form.name.trim(), remark: form.remark.trim() })
}
</script>

<template>
  <el-dialog :model-value="modelValue" title="新建文件夹" width="500px" :before-close="close" @update:model-value="value => emit('update:modelValue', value)">
    <el-alert v-if="!available" title="项目、角色或目标目录已变化，请关闭后重新选择。" type="warning" :closable="false" show-icon />
    <el-form label-width="90px">
      <el-form-item label="当前位置"><el-input :model-value="parentName" disabled /></el-form-item>
      <el-form-item label="文件夹名称" required><el-input v-model="form.name" maxlength="60" show-word-limit placeholder="请输入文件夹名称" /></el-form-item>
      <el-form-item label="备注"><el-input v-model="form.remark" type="textarea" :rows="3" placeholder="可填写目录用途说明" /></el-form-item>
    </el-form>
    <template #footer><el-button @click="close()">取消</el-button><el-button type="primary" :disabled="!available || !form.name.trim()" @click="save">确定</el-button></template>
  </el-dialog>
</template>
