<script setup>
import { interviewScenario as scene } from '../../composables/useInterviewExecution.js'

defineProps({ compact: Boolean })
</script>

<template>
  <div class="interview-scenario" :class="{ 'is-compact': compact }" aria-label="001 当前演示场景">
    <span>{{ scene.label }} · {{ scene.date }} · 生效方案 {{ scene.protocol }}</span>
    <span>项目 · {{ scene.projectPhase }}</span>
    <span>演示中心 A · {{ scene.centerA }}</span>
    <span>演示中心 B · {{ scene.centerB }}</span>
  </div>
</template>

<style scoped>
.interview-scenario { display: flex; flex-wrap: wrap; gap: 4px 14px; color: var(--ctms-text-2); line-height: 1.55; }
.interview-scenario.is-compact { display: grid; font-size: 12px; gap: 4px; }
</style>
