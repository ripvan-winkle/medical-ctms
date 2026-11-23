<script setup>
import InterviewSessionPanel from './InterviewSessionPanel.vue'
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { roleChangeDestination } from '../../../utils/roleTransition.js'
import { projectRows } from '../../../data/projectManagement.js'
import { financeSessionContracts } from '../../../data/financeSessionStore.js'
import { resolveInterviewEvidence } from '../../../data/interviewProjectEvidence.js'
import { dayText } from '../../../utils/datetime.js'
import { APPROVAL_REPLAY, replayLocation } from '../../../utils/interviewScenario.js'
import { interviewFinanceSource } from '../../../utils/interviewFinanceReturn.js'
const props = defineProps({ inline: { type: Boolean, default: false }, projectNo: { type: String, default: 'CTMS-2026-001' } })
const route = useRoute(), router = useRouter(), { role } = useRoleManagement()
const replay = computed(() => route.query.scenario === APPROVAL_REPLAY)
const validRecord = computed(() => props.inline || (route.query.detail === 'interview-case' && route.query.record === 'DEMO-APP-001'))
const evidence = computed(() => validRecord.value ? resolveInterviewEvidence(props.projectNo, projectRows, financeSessionContracts.value, undefined, dayText()) : { ready:false, problems:['演示申请编号无效或重复'] })
const destinations = [
  { label:'院内立项', segment:'startup', view:'institution-review' },
  { label:'伦理审查', segment:'startup', view:'ethics-review' },
  { label:'合同与预算', segment:'startup', view:'contract-budget' },
  { label:'财务主合同', segment:'finance', view:'contract' },
  { label:'启动准备', segment:'startup', view:'startup-prep' }
]
function target(item) {
  if (!evidence.value.project) return null
  if (item.label === '财务主合同' && !evidence.value.contract) return null
  const dest = { path:`/workspace/${evidence.value.project.id}/${item.segment}`, query:{ view:item.view, ...(item.label === '财务主合同' ? { detail:'finance-contract', record:String(evidence.value.contract.id) } : {}) } }
  const location = replay.value ? replayLocation(dest) : dest
  return roleChangeDestination(router.resolve(location), role.value) ? null : location
}
function go(item) {
  const dest = target(item)
  if (!dest) return
  const source = item.label === '财务主合同' ? interviewFinanceSource(route, evidence.value.project?.id) : ''
  if (source && !roleChangeDestination(router.resolve(route.fullPath), role.value)) {
    router.push({ ...dest, query: { ...dest.query, interviewFrom: source }, state: { ctmsInterviewSource: source, ctmsInterviewReplay: replay.value } })
  } else router.push(dest)
}
const caseRoute = { path:'/project', query:{ view:'application', detail:'interview-case', record:'DEMO-APP-001' } }
const canSeeApplication = computed(() => !roleChangeDestination(router.resolve(caseRoute), role.value))
const visibleDestinations = computed(() => destinations.filter(item => !!target(item)))
function returnToCase() { if (canSeeApplication.value) router.push(replay.value ? replayLocation(caseRoute) : caseRoute) }
function back() { const { detail, record, scenario, ...query } = route.query; const dest = { path:'/project', query:{ ...query, view:'application' } }; if (window.history.state?.back === router.resolve(dest).fullPath) router.back(); else router.replace(dest) }
</script>
<template>
  <section class="interview-panel">
    <el-button v-if="!inline" link type="primary" @click="back">← 返回立项申请</el-button><el-button v-else-if="canSeeApplication" link type="primary" @click="returnToCase">← 返回合成申请证据</el-button>
    <h2>立项与启动证据 · CTMS-2026-001</h2>
    <InterviewSessionPanel v-if="validRecord && evidence.project && !inline" mode="application" />
    <p>合成历史证据 · 只读；院内立项不代表监管许可或备案。</p>
    <el-alert v-if="!evidence.ready" :title="`待核对：${evidence.problems.join('；')}`" type="warning" :closable="false" show-icon />
    <template v-if="evidence.application"><p v-if="canSeeApplication">历史申请快照 {{ evidence.application.id }} · {{ evidence.application.status }} · 方案 {{ evidence.application.protocolVersion }}</p><p v-if="evidence.institution && target(destinations[0])">院内立项：{{ evidence.institution.id }} · {{ evidence.institution.status }} · {{ evidence.institution.date }}</p><p v-if="evidence.ethics && target(destinations[1])">伦理批件：{{ evidence.ethics.approvalNo }} · 方案 {{ evidence.ethics.protocolVersion }} · 有效期至 {{ evidence.ethics.validTo }}</p><p v-if="evidence.contract && target(destinations[3])">财务主合同：{{ evidence.contract.contractNo }} · {{ evidence.contract.status }}</p><p v-if="evidence.snapshot && target(destinations[0]) && target(destinations[1]) && target(destinations[3])">{{ evidence.snapshot.status }} · {{ evidence.snapshot.date }}；此为固定历史快照，不表示真实启动。</p><p v-else-if="!evidence.snapshot">启动快照不可确认或前置证据未就绪。</p></template>
    <div class="interview-links"><el-button v-for="item in visibleDestinations" :key="item.label" @click="go(item)">{{ item.label }}</el-button></div>
  </section>
</template>
<style scoped>.interview-panel{margin:12px 0;padding:16px;background:#fff;border:1px solid var(--ctms-border);border-radius:8px;overflow-wrap:anywhere}.interview-panel h2{font-size:16px}.interview-panel p{font-size:13px;color:var(--ctms-text-2);line-height:1.6}.interview-links{display:flex;flex-wrap:wrap;gap:8px}.interview-links :deep(.el-button){margin:0}</style>
