<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useExecutionContext } from '../../composables/useInterviewExecution.js'
import { useRoleManagement } from '../../composables/useRoleManagement.js'
import { canFollowInterviewContinuation } from '../../utils/interviewContinuation.js'
import { switchRoleSafely } from '../../utils/roleTransition.js'

const props = defineProps({
  next: Object, label: { type: String, required: true }, primary: Boolean
})
const route = useRoute(), router = useRouter()
const context = useExecutionContext()
const { role, setRole, availableRoles } = useRoleManagement()
const busy = ref(false)
const canFollow = computed(() => canFollowInterviewContinuation(context.value, props.next) &&
  availableRoles.value.includes(props.next.role))

async function follow() {
  if (busy.value || !canFollow.value) return
  busy.value = true
  try {
    const action = props.next
    const location = route.fullPath
    if (action.role !== role.value) {
      const ok = await switchRoleSafely(router, action.role, value => {
        if (availableRoles.value.includes(value)) setRole(value)
      })
      if (!ok || role.value !== action.role) return ElMessage.warning('当前操作尚未结束，或角色已不可用。')
    }
    if (!canFollowInterviewContinuation(context.value, action)) return
    const destination = router.resolve(action.destination)
    if (destination.fullPath === location && route.fullPath === location) return
    router.push(destination)
  } finally { busy.value = false }
}
</script>

<template>
  <el-button v-if="canFollow" class="interview-role-link" :type="primary ? 'primary' : 'default'" :loading="busy" @click="follow">
    {{ next.role === role ? label : `切换为 ${next.role} 并${label}` }}
  </el-button>
</template>

<style scoped>
.interview-role-link { max-width: 100%; min-height: 32px; height: auto; white-space: normal; }
.interview-role-link :deep(span) { text-align: left; line-height: 1.35; }
</style>
