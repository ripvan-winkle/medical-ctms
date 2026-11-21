<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageFrame from '../components/common/PageFrame.vue'
import PageHeader from '../components/common/PageHeader.vue'
import HospitalRecruitmentQuery from '../components/recruitment-management/views/HospitalRecruitmentQuery.vue'
import RecruitmentEvidenceDemo from '../components/recruitment-management/views/RecruitmentEvidenceDemo.vue'
import RecruitmentPrescreenView from '../components/recruitment-management/views/RecruitmentPrescreenView.vue'
import { useRoleManagement } from '../composables/useRoleManagement.js'
import { canAccessHospitalRecruitment } from '../data/modules.js'

const route = useRoute()
const router = useRouter()
const { role } = useRoleManagement()
const allowed = computed(() => canAccessHospitalRecruitment(role.value))
const fixed = computed(() => route.query.detail === 'recruitment-prescreen')
const demo = computed(() => route.query.detail === 'recruitment-evidence-demo')

function closeLegacy() {
  const destination = { path: '/recruitment' }
  if (globalThis.window?.history?.state?.back === router.resolve(destination).fullPath) router.back()
  else router.replace(destination)
}
</script>

<template>
  <div class="ctms-framed-route hospital-recruitment">
    <template v-if="allowed">
      <HospitalRecruitmentQuery v-show="!fixed && !demo" :key="role" :suspended="fixed || demo" />
      <RecruitmentPrescreenView v-if="fixed" :key="`fixed-${role}`" :role="role" @close="closeLegacy" />
      <RecruitmentEvidenceDemo v-if="demo" :key="`demo-${role}`" @close="closeLegacy" />
    </template>
    <PageFrame v-else>
      <PageHeader title="智能招募" />
      <el-empty description="当前角色无权筛选病例" />
    </PageFrame>
  </div>
</template>

<style scoped>
.hospital-recruitment { height: 100%; min-height: 0; }
</style>
