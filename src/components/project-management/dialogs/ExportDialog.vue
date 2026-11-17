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
  <el-dialog v-model="visible" title="导出立项统计表" width="560px">
    <el-alert title="将导出当前统计结果（CSV，可直接用 Excel 打开）" type="info" :closable="false" />
    <div class="export-options">
      <label><input v-model="selected" type="checkbox" value="basic" /> 申请基本信息</label>
      <label><input v-model="selected" type="checkbox" value="node" /> 当前审批节点</label>
      <label><input v-model="selected" type="checkbox" value="elapsed" /> 流转耗时</label>
      <label><input v-model="selected" type="checkbox" value="status" /> 受理状态</label>
    </div>
    <template #footer><el-button @click="visible = false">取消</el-button><el-button type="primary" :icon="Download" :disabled="!selected.length" @click="emit('export', [...selected])">导出</el-button></template>
  </el-dialog>
</template>
