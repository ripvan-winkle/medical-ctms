<script setup>
import { computed } from 'vue'
const props = defineProps({ modelValue: Boolean, rows: Array })
const emit = defineEmits(['update:modelValue'])
const summary = computed(() => {
  const list = props.rows || []
  return {
    sae: list.filter(x => x.eventType === 'SAE').length,
    susar: list.filter(x => x.eventType === 'SUSAR').length,
    dsur: list.filter(x => x.eventType === 'DSUR').length,
    pendingCra: list.filter(x => x.status === '待CRA审核').length,
    pendingSponsor: list.filter(x => x.status === '待申办方审核').length,
    followup: list.filter(x => x.status === '随访中').length,
    warning: list.filter(x => ['warning','danger'].includes(x.deadlineLevel)).length
  }
})
</script>

<template>
  <el-dialog :model-value="modelValue" title="SAE / SUSAR 安全事件统计" width="760px" align-center @close="emit('update:modelValue', false)">
    <div class="safety-stat-grid">
      <div><span>SAE总量</span><b>{{summary.sae}}</b></div>
      <div><span>SUSAR总量</span><b>{{summary.susar}}</b></div>
      <div><span>DSUR</span><b>{{summary.dsur}}</b></div>
      <div><span>待CRA审核</span><b>{{summary.pendingCra}}</b></div>
      <div><span>待申办方审核</span><b>{{summary.pendingSponsor}}</b></div>
      <div><span>随访中</span><b>{{summary.followup}}</b></div>
      <div><span>时效预警</span><b>{{summary.warning}}</b></div>
    </div>
    <div class="dialog-tip">统计结果基于当前安全事件列表实时计算，SAE/SUSAR 可按项目、流程状态及上报时效继续扩展统计维度。</div>
    <template #footer><el-button type="primary" @click="emit('update:modelValue', false)">关闭</el-button></template>
  </el-dialog>
</template>
