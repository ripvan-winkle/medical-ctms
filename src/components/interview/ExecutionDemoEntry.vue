<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useExecutionContext } from '../../composables/useInterviewExecution.js'
import { executionPageAllowed } from '../../utils/interviewExecution.js'
import { executionPath } from '../../utils/interviewExecutionRoutes.js'

const props = defineProps({ page: { type: String, required: true } })
const route = useRoute(), router = useRouter()
const context = useExecutionContext(() => props.page)
const available = computed(() => executionPageAllowed(context.value, props.page))
const labels = { participant: '打开 001 合成参与者档案', visit: '打开同一参与者合成访视',
  dispense: '打开同一访视的合成发放', recover: '打开同一发放单的合成回收' }
function open() {
  if (!available.value) return
  const location = executionPath(props.page)
  router.push({ ...location, query: { ...route.query, ...location.query } })
}
</script>

<template>
  <div v-if="available" class="execution-entry">
    <el-button plain @click="open">{{ labels[page] }}</el-button>
  </div>
</template>

<style scoped>
.execution-entry { padding: 8px var(--ctms-page-padding, 16px) 0; }
</style>
