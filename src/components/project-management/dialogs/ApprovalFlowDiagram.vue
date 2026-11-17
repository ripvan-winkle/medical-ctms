<script setup>
import { computed } from 'vue'

const props = defineProps({
  steps: { type: Array, default: () => [] }
})

const currentIndex = computed(() => props.steps.findIndex((step) => step.status === 'current'))

const currentStep = computed(() => {
  if (currentIndex.value >= 0) return props.steps[currentIndex.value]
  return props.steps.find((step) => step.status === 'rejected') || null
})

function statusText(status) {
  if (status === 'passed') return '已通过'
  if (status === 'current') return '审批中'
  if (status === 'rejected') return '已驳回'
  return '待处理'
}

function statusType(status) {
  if (status === 'passed') return 'success'
  if (status === 'current') return 'warning'
  if (status === 'rejected') return 'danger'
  return 'info'
}
</script>

<template>
  <div class="approval-flow-block">
    <div class="approval-flow-head">
      <div>
        <strong>审批流程</strong>
        <span v-if="currentStep">
          当前节点：{{ currentStep.name }}
          <template v-if="currentIndex >= 0">（第 {{ currentIndex + 1 }} / {{ steps.length }} 级）</template>
        </span>
        <span v-else>审批流程已结束</span>
      </div>
      <span class="approval-flow-note">支持多级串行 / 并行审批</span>
    </div>

    <div class="approval-flow-canvas">
      <template v-for="(step, index) in steps" :key="step.id || index">
        <div class="approval-flow-step" :class="`is-${step.status || 'pending'}`">
          <div class="approval-step-marker">
            <span v-if="step.status === 'passed'">✓</span>
            <span v-else-if="step.status === 'rejected'">×</span>
            <span v-else>{{ index + 1 }}</span>
          </div>

          <div class="approval-step-card">
            <div class="approval-step-title">
              <b>{{ step.name }}</b>
              <el-tag :type="statusType(step.status)" effect="plain" size="small">
                {{ statusText(step.status) }}
              </el-tag>
            </div>
            <div class="approval-step-meta">
              <span>{{ step.role }}</span>
              <i>{{ step.mode }}</i>
            </div>
            <div v-if="step.approver" class="approval-step-record">
              <span>{{ step.approver }}</span>
              <small>{{ step.time }}</small>
            </div>
            <div v-else-if="step.status === 'current'" class="approval-step-record current">
              <span>等待当前审批人处理</span>
            </div>
            <div v-else class="approval-step-record muted-record">
              <span>尚未流转至该节点</span>
            </div>
          </div>
        </div>

        <div
          v-if="index < steps.length - 1"
          class="approval-flow-connector"
          :class="{ passed: step.status === 'passed' }"
        >
          <span></span>
          <b>›</b>
        </div>
      </template>
    </div>
  </div>
</template>
