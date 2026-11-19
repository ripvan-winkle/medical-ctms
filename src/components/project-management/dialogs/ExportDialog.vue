<script setup>
import { computed, ref, watch } from 'vue'
import { Download } from '@element-plus/icons-vue'

const props = defineProps({ modelValue: { type: Boolean, default: false } })
const emit = defineEmits(['update:modelValue', 'export'])
const visible = computed({ get: () => props.modelValue, set: value => emit('update:modelValue', value) })
const selected = ref(['basic', 'node', 'elapsed', 'status'])
watch(() => props.modelValue, open => { if (open) selected.value = ['basic', 'node', 'elapsed', 'status'] })
</script>

<template>
  <el-dialog v-model="visible" title="导出立项统计表" width="560px" append-to-body>
    <el-alert title="将导出当前统计结果（CSV，可直接用 Excel 打开）" type="info" show-icon :closable="false" />
    <el-checkbox-group v-model="selected" class="export-options" aria-label="导出字段">
      <el-checkbox value="basic">申请基本信息</el-checkbox>
      <el-checkbox value="node">当前审批节点</el-checkbox>
      <el-checkbox value="elapsed">流转耗时</el-checkbox>
      <el-checkbox value="status">受理状态</el-checkbox>
    </el-checkbox-group>
    <template #footer><el-button @click="visible = false">取消</el-button><el-button type="primary" :icon="Download" :disabled="!selected.length" @click="emit('export', [...selected])">导出</el-button></template>
  </el-dialog>
</template>

<style scoped>
.export-options { display: flex; flex-wrap: wrap; gap: var(--space-2) var(--space-4); margin-top: var(--space-4); }
.export-options :deep(.el-checkbox) { margin-right: 0; }
</style>
