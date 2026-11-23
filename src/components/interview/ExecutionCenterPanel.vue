<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { takeExecutionProof } from '../../composables/useInterviewExecution.js'
import { executionCaseMatches, executionPath } from '../../utils/interviewExecutionRoutes.js'
import { readClosingProofDraft } from '../../utils/interviewContinuation.js'
import { centerChecks } from '../../utils/interviewExecution.js'
import { executionIdentity as x } from '../../utils/interviewExecutionRoutes.js'

const props = defineProps({
  page: String, state: Object, allowed: Function, canOpen: Function, canOpenArchive: Boolean, busy: Boolean, error: String, context: Object
})
const emit = defineEmits(['perform', 'go', 'archive', 'close'])
const route = useRoute(), router = useRouter()
const checks = computed(() => centerChecks(props.state))
const count = computed(() => checks.value.filter(gate => gate.ok).length)
const ready = computed(() => count.value === checks.value.length)
const nextGate = computed(() => checks.value.find(item => !item.ok))
const gateRequested = computed(() => Object.hasOwn(route.query, 'check'))
const gate = computed(() => checks.value.find(item => item.key === route.query.check))
const proof = ref('')
const unit = ref(x.unit)
const filledFromSource = ref(false)
const evidenceEvents = computed(() => props.state.events.filter(event => event.kind === 'drugProof'))
watch([() => props.state.baseline, () => route.fullPath], () => {
  proof.value = ''
  unit.value = x.unit
  filledFromSource.value = false
  if (props.page !== 'closing' || !props.allowed('drugProof') || route.query.check !== 'drugs') return
  const draft = readClosingProofDraft(takeExecutionProof(), props.context, props.state, route)
  if (!draft) return
  proof.value = draft.proof
  unit.value = draft.unit
  filledFromSource.value = true
}, { immediate: true })
function backToChecks() {
  const { check, ...query } = route.query
  const dest = { path: route.path, query }
  const history = globalThis.window?.history?.state
  const previous = history?.back?.startsWith('/') ? router.resolve(history.back) : null
  if (previous?.fullPath === router.resolve(dest).fullPath || (previous?.path === executionPath('closing').path &&
      previous.query.view === 'stage' && previous.query.stageTab === 'closing' && !Object.hasOwn(previous.query, 'check') &&
      (!Object.hasOwn(previous.query, 'detail') || executionCaseMatches('closing', previous)))) router.back()
  else router.replace(dest)
}
</script>

<template>
  <section v-if="page === 'projectArchive'" class="ctms-surface execution-box">
    <h2>同中心范围的关中心决定</h2>
    <p v-if="!state.decision">演示中心 A 尚无本轮关中心决定。</p>
    <template v-else>
      <p>{{ state.decision.id }} · {{ x.center }}（{{ state.decision.centerId }}） · {{ state.decision.date }} · 六项已复核</p>
      <p>{{ state.decision.role }}（{{ state.decision.actor }}） · 实际记录时间 {{ state.decision.at }} · 归档清单 {{ state.decision.batch }}</p>
    </template>
    <div class="execution-actions">
      <el-button v-if="canOpen('closing')" @click="emit('go', 'closing')">打开同中心关中心核对</el-button>
      <el-button v-if="canOpenArchive" @click="emit('archive')">打开归档材料凭证</el-button>
    </div>
  </section>

  <template v-else-if="state.day === 'closing'">
    <section v-if="state.decision" class="ctms-surface execution-box">
      <h2>已模拟关中心 · {{ state.decision.id }}</h2>
      <p>{{ state.decision.projectNo }} · {{ x.center }}（{{ state.decision.centerId }}） · {{ state.decision.date }} · 六项已复核</p>
      <p>{{ state.decision.role }}（{{ state.decision.actor }}） · 实际记录时间 {{ state.decision.at }}</p>
      <el-button v-if="canOpenArchive" type="primary" @click="emit('archive')">回看同中心归档查验</el-button>
    </section>

    <section v-if="gateRequested" class="ctms-surface execution-box">
      <el-button link type="primary" @click="backToChecks">返回六项核对</el-button>
      <el-empty v-if="!gate" description="无法定位此中心核对项" />
      <template v-else>
        <h2>{{ gate.label }} · {{ gate.summary }}</h2>
        <p>处理人 {{ gate.owner }} · {{ x.center }}（{{ x.centerId }}）</p>
        <template v-if="gate.key === 'drugs'">
          <article v-for="row in gate.rows" :key="`${row.batch}:${row.unit}`" class="execution-evidence-row">
            <h3>{{ row.batch }} · {{ row.unit }} · {{ row.result }}</h3>
            <p>接收 {{ row.receipt }}（{{ row.sources.receipt }}） · 发放 {{ row.dispensed }}（{{ row.sources.dispensed || '凭证缺失' }}） · 参与者回收 {{ row.recovered }}（{{ row.sources.recovered }}） · 参与者使用 {{ row.participantUsed }}（{{ row.sources.participantUsed }}）</p>
            <p>退回申办方 {{ row.returned }}（{{ row.sources.returned }}） · 处置 {{ row.disposed }}（{{ row.sources.disposed }}） · 库存 {{ row.stock }}（{{ row.sources.stock }}） · 隔离 {{ row.isolated }}（{{ row.sources.isolated }}）</p>
            <p>实盘清点 {{ row.sources.counted || '凭证缺失' }} · {{ row.reason }}</p>
          </article>
          <div class="execution-actions">
            <el-button v-if="canOpen('dispense')" @click="emit('go', 'dispense')">查看同一访视的发放原单</el-button>
            <el-button v-if="canOpen('recover')" @click="emit('go', 'recover')">查看同一批次的回收原单</el-button>
          </div>
          <el-alert v-if="error" :title="error" type="warning" :closable="false" show-icon />
          <el-form v-if="!gate.ok && !state.decision && allowed('drugProof')" :model="{}" class="execution-field" label-position="top">
            <el-form-item label="补录的原始发放凭证">
              <el-input v-model="proof" aria-label="补录的原始发放凭证" maxlength="32" />
            </el-form-item>
            <el-form-item label="发放凭证计数单位">
              <el-select v-model="unit" aria-label="发放凭证计数单位">
                <el-option label="支 · 与批次一致" value="支" /><el-option label="瓶 · 单位不符反例" value="瓶" />
              </el-select>
            </el-form-item>
            <p v-if="filledFromSource">已从原单带入编号和单位。请核对后提交复核。</p>
            <p v-else>从同一发放原单核对参与者、访视、凭证编号和单位。</p>
            <el-button type="primary" @click="emit('perform', 'drugProof', { proof, unit })">补录凭证并复核批次</el-button>
          </el-form>
          <ul v-if="evidenceEvents.length" class="execution-list" aria-label="用药补证记录">
            <li v-for="(event,index) in evidenceEvents" :key="index">{{ event.role }}（{{ event.actor }}） · {{ event.at }} · {{ event.note }}</li>
          </ul>
        </template>
        <template v-else>
          <ul v-if="gate.sources.length" class="execution-list"><li v-for="source in gate.sources" :key="source">{{ source }}</li></ul>
          <p v-else>缺少可核对的同中心来源。</p>
          <el-button v-if="gate.key === 'participants' && canOpen('participant')" @click="emit('go', 'participant')">回看本次参与者执行档案</el-button>
          <el-button v-if="gate.key === 'documents' && canOpenArchive" @click="emit('archive')">查看同中心归档材料</el-button>
        </template>
      </template>
    </section>

    <section v-else class="ctms-surface execution-box">
      <header class="execution-row">
        <h2>中心六项核对 · {{ count }}/{{ checks.length }} 已就绪</h2>
        <el-button v-if="!state.decision && allowed('close')" type="primary" :disabled="!ready || busy" @click="emit('close')">模拟关中心</el-button>
      </header>
      <div v-if="nextGate" class="execution-row">
        <p role="status">尚未通过 {{ checks.filter(item => !item.ok).map(item => item.label).join('、') }}</p>
        <el-button type="primary" plain @click="emit('go', 'closing', { check: nextGate.key })">处理{{ nextGate.label }}缺口</el-button>
      </div>
      <article v-for="item in checks" :key="item.key" class="execution-row execution-evidence-row">
        <div><strong>{{ item.label }}</strong><p>{{ item.summary }} · {{ item.owner }}</p></div>
        <div class="execution-actions">
          <el-tag effect="plain" :type="item.ok ? 'success' : 'warning'">{{ item.ok ? '已就绪' : '待核对' }}</el-tag>
          <el-button link type="primary" :aria-label="`查看 ${item.label} 来源`" @click="emit('go', 'closing', { check: item.key })">查看来源</el-button>
        </div>
      </article>
    </section>
  </template>

  <section v-else class="ctms-surface execution-box">
    <h2>请先切到关中心核对日</h2>
    <p>执行日记录一名参与者。关中心核对日有包含同一参与者的全中心合成分母。</p>
  </section>
</template>
