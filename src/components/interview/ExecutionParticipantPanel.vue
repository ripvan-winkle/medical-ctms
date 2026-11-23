<script setup>
import { computed, ref, watch } from 'vue'
import { demoConsent, demoCriteria } from '../../data/interviewExecutionFixtures.js'
import { validConsent } from '../../utils/interviewExecution.js'
import { executionIdentity as x } from '../../utils/interviewExecutionRoutes.js'

const props = defineProps({
  state: { type: Object, required: true }, allowed: { type: Function, required: true }, candidate: Object,
  canOpenCandidate: Boolean, candidateSourceChanged: Boolean, visitVisible: Boolean
})
const emit = defineEmits(['perform', 'candidate', 'visit'])
const live = computed(() => props.state.day === 'execution')
const consentValid = computed(() => validConsent(props.state))
const consentVersion = ref(demoConsent.version)
const checks = ref({})
const reason = ref('')
const screeningHeading = ref(null)
function goToFormalScreening() {
  const heading = screeningHeading.value
  heading?.scrollIntoView({ block: 'start' })
  heading?.focus({ preventScroll: true })
}
const eventLabels = { create: '建立筛选任务', consent: '登记知情同意', withdrawConsent: '撤销同意',
  screen: '登记正式筛选结论', enroll: '登记入组', fail: '登记筛败' }
const events = computed(() => props.state.events.filter(event => Object.hasOwn(eventLabels, event.kind)))
const fail = computed(() => Object.values(checks.value).includes('conflict'))
const canScreen = computed(() => consentValid.value && demoCriteria.every(item => !!checks.value[item.id]) && (!fail.value || !!reason.value.trim()))
watch([() => props.state.baseline, () => props.state.candidateReview, consentValid], () => {
  consentVersion.value = demoConsent.version
  checks.value = {}
  reason.value = ''
})
</script>

<template>
  <section class="ctms-surface execution-box">
    <h2>候选与筛选任务</h2>
    <p>候选 {{ x.candidate }} · 参与者 {{ x.participant }}</p>
    <p v-if="state.candidateReview">筛选号 {{ x.screening }} · 候选证据 {{ state.candidateReview.evidence }} · 复核版本 {{ state.candidateReview.revision }}</p>
    <p v-else>{{ candidate ? '本候选已由授权研究者复核。请建立独立筛选任务。' : '等待同一候选完成 E2 补证和研究者复核。' }}</p>
    <p v-if="candidateSourceChanged">候选复核版本已变化。档案保留建立筛选任务时引用的版本。</p>
    <div class="execution-actions">
      <el-button v-if="canOpenCandidate" @click="emit('candidate')">查看候选复核来源</el-button>
      <el-button v-if="live && !state.candidateReview && allowed('create')" type="primary" :disabled="!candidate"
        @click="emit('perform', 'create')">建立筛选任务</el-button>
      <slot v-if="!state.candidateReview" name="next" />
    </div>
  </section>

  <template v-if="state.candidateReview">
    <section class="ctms-surface execution-box">
      <h2>知情同意</h2>
      <p v-if="state.consent">{{ state.consent.record }} · {{ state.consent.version }} · {{ state.consent.date }} · {{ state.consent.status }}</p>
      <p v-else>暂无有效知情同意。缺少同意时，研究特异性正式筛选已阻断。</p>
      <template v-if="live && allowed('consent') && !state.screening">
        <el-form v-if="!consentValid" :model="{}" label-position="top" class="execution-field">
          <el-form-item label="已签署的演示同意版本">
            <el-select v-model="consentVersion" aria-label="已签署的演示同意版本">
              <el-option label="V2.0 · 生效版本" value="V2.0" />
              <el-option label="V1.0 · 旧版反例" value="V1.0" />
            </el-select>
          </el-form-item>
          <p>签署时间 {{ demoConsent.date }} · 虚拟凭证 {{ demoConsent.record }}</p>
          <el-button type="primary" @click="emit('perform', 'consent', { version: consentVersion })">登记知情同意</el-button>
        </el-form>
        <div v-else class="execution-actions">
          <el-button type="primary" @click="goToFormalScreening">前往正式筛选</el-button>
          <el-button v-if="allowed('withdrawConsent')" @click="emit('perform', 'withdrawConsent')">撤销本次模拟同意</el-button>
        </div>
      </template>
    </section>

    <section class="ctms-surface execution-box">
      <h2 ref="screeningHeading" tabindex="-1">研究特异性正式筛选</h2>
      <p v-if="!consentValid">缺少有效知情同意，无法进行正式筛选。请先在上一节登记生效版本。</p>
      <slot v-if="consentValid && !state.screening" name="next" />
      <template v-if="state.screening">
        <p>{{ state.screening.record }} · {{ state.screening.date }} · {{ state.screening.outcome === 'pass' ? '通过' : '未通过' }}</p>
        <ul class="execution-list">
          <li v-for="check in state.screening.checks" :key="check.id">
            {{ check.id }} · {{ check.result === 'met' ? '满足' : '不满足' }} · {{ demoCriteria.find(item => item.id === check.id)?.source }}
          </li>
        </ul>
        <p v-if="state.screening.reason">筛败原因 {{ state.screening.reason }}</p>
      </template>
      <el-form v-else-if="live && allowed('screen')" :model="checks" label-position="top" class="execution-field">
        <el-form-item v-for="item in demoCriteria" :key="item.id" :label="`${item.id} · ${item.label} · ${item.source}`">
          <el-select v-model="checks[item.id]" :disabled="!consentValid" :aria-label="`正式筛选 ${item.id}`" placeholder="请选择判定">
            <el-option label="满足" value="met" />
            <el-option label="不满足" value="conflict" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="fail" label="筛败原因">
          <el-input v-model="reason" aria-label="筛败原因" maxlength="200" />
        </el-form-item>
        <el-button type="primary" :disabled="!canScreen" @click="emit('perform', 'screen', { checks, note: reason })">登记正式筛选结论</el-button>
      </el-form>
    </section>

    <section class="ctms-surface execution-box">
      <h2>入组或筛败</h2>
      <p v-if="state.enrollment">入组号 {{ state.enrollment.id }} · {{ state.enrollment.date }} · 已生成同一参与者访视计划。</p>
      <p v-else-if="state.screening?.disposition">已登记筛败 · {{ state.screening.reason }}</p>
      <p v-else>等待研究者根据正式筛选结论单独登记。</p>
      <div class="execution-actions">
        <el-button v-if="live && !state.enrollment && !state.screening?.disposition && allowed('enroll')" type="primary"
          :disabled="!consentValid || state.screening?.outcome !== 'pass'" @click="emit('perform', 'enroll')">登记入组</el-button>
        <el-button v-if="live && state.screening?.outcome === 'fail' && !state.screening.disposition && allowed('fail')"
          @click="emit('perform', 'fail')">登记筛败</el-button>
        <slot v-if="state.screening && !state.enrollment && !state.screening.disposition" name="next" />
        <el-button v-if="state.enrollment && visitVisible" @click="emit('visit')">打开同一参与者访视</el-button>
      </div>
    </section>
    <section v-if="events.length" class="ctms-surface execution-box">
      <h2>本次会话记录</h2>
      <ol class="execution-list">
        <li v-for="(event, index) in events" :key="index">{{ eventLabels[event.kind] }} · {{ event.role }}（{{ event.actor }}） · {{ event.at }}</li>
      </ol>
    </section>
  </template>
</template>
