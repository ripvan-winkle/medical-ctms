<script setup>
import { computed } from 'vue'
const props = defineProps({ modelValue: Boolean, rows: Array })
const emit = defineEmits(['update:modelValue'])
const summary = computed(() => {
  const list = props.rows || []
  return {
    total: list.length,
    open: list.filter(x => x.status !== '已关闭').length,
    overdue: list.filter(x => x.status === '已逾期').length,
    major: list.filter(x => x.issueLevel === '重大' && x.status !== '已关闭').length,
    closed: list.filter(x => x.status === '已关闭').length
  }
})
</script>
<template>
  <el-dialog :model-value="modelValue" title="质控分析" width="650px" align-center @close="emit('update:modelValue',false)">
    <div class="quality-stat-grid"><div><span>质控任务</span><b>{{summary.total}}</b></div><div><span>开放任务</span><b>{{summary.open}}</b></div><div><span>逾期问题</span><b>{{summary.overdue}}</b></div><div><span>重大开放问题</span><b>{{summary.major}}</b></div><div><span>已关闭</span><b>{{summary.closed}}</b></div></div>
    <div class="dialog-tip">Mock 统计基于当前质控列表实时计算，可作为后续质控分析模块的基础。</div>
    <template #footer><el-button type="primary" @click="emit('update:modelValue',false)">关闭</el-button></template>
  </el-dialog>
</template>
