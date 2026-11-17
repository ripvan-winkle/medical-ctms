<script setup>
import { computed } from 'vue'
import EngineApprovalPanel from './EngineApprovalPanel.vue'

/**
 * 业务审批抽屉 —— EngineApprovalPanel 的抽屉外壳
 * 适用于没有自有详情抽屉、需要独立展示审批流的业务页面。
 */
const props = defineProps({
  modelValue: { type: Boolean, default: false },
  processDefinitionKey: { type: String, required: true },
  businessKey: { type: String, default: '' },
  businessName: { type: String, default: '' },
  title: { type: String, default: '审批流程' },
  record: { type: Object, default: null },
  summaryFields: { type: Array, default: () => [] },
  startVariables: { type: Object, default: () => ({}) },
  actionable: { type: Boolean, default: true }
})
const emit = defineEmits(['update:modelValue', 'processed'])

const visible = computed({ get: () => props.modelValue, set: v => emit('update:modelValue', v) })
</script>

<template>
  <el-drawer v-model="visible" :title="title" size="760px" destroy-on-close>
    <EngineApprovalPanel
      :process-definition-key="processDefinitionKey"
      :business-key="businessKey"
      :business-name="businessName"
      :record="record"
      :summary-fields="summaryFields"
      :start-variables="startVariables"
      :actionable="actionable"
      @processed="emit('processed', $event)"
    />
  </el-drawer>
</template>
