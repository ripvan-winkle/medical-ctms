<script setup>
import { computed, ref } from 'vue'
import { demoDispense, demoVisit } from '../../data/interviewExecutionFixtures.js'
import { executionIdentity as x } from '../../utils/interviewExecutionRoutes.js'

const props = defineProps({ page: String, state: Object, allowed: Function, canOpen: Function, error: String })
const emit = defineEmits(['perform', 'go'])
const live = computed(() => props.state.day === 'execution')
const date = ref(demoVisit.plan)
const explanation = ref('')
const unit = ref(x.unit)
const quantity = ref(1)
const outOfWindow = computed(() => date.value < demoVisit.from || date.value > demoVisit.to)
const activity = computed(() => props.state.events.filter(event => event.kind === props.page))
</script>

<template>
  <section class="ctms-surface execution-box">
    <h2>{{ page === 'visit' ? '已计划与实际访视' : page === 'dispense' ? '发放原单' : '回收与差异核对' }}</h2>
    <p>参与者 {{ x.participant }} · 筛选号 {{ state.candidateReview ? x.screening : '待建立' }} · 入组号 {{ state.enrollment?.id || '未登记' }}</p>
    <p>访视 {{ state.enrollment ? x.visit : '待入组后生成' }}</p>
    <div class="execution-actions">
      <el-button v-if="canOpen('participant')" @click="emit('go', 'participant')">返回参与者档案</el-button>
      <el-button v-if="page !== 'visit' && canOpen('visit')" @click="emit('go', 'visit')">查看关联访视</el-button>
      <el-button v-if="page === 'recover' && state.dispense && canOpen('dispense')" @click="emit('go', 'dispense')">查看发放原单</el-button>
    </div>
  </section>

  <el-alert v-if="!state.enrollment" title="同一参与者尚未入组，无法登记访视或药品流转。" type="warning" :closable="false" />
  <template v-else>
    <section v-if="page === 'visit'" class="ctms-surface execution-box">
      <h2>{{ x.visit }}</h2>
      <p>计划 {{ demoVisit.plan }} · 访视窗 {{ demoVisit.from }} 至 {{ demoVisit.to }}</p>
      <p v-if="state.visit">实际 {{ state.visit.date }} · {{ state.visit.deviation ? '超窗偏离' : '窗内完成' }}</p>
      <p v-if="state.visit?.deviation">偏离处理 {{ state.visit.deviation }}</p>
      <el-form v-if="live && allowed('visit') && !state.visit" :model="{}" label-position="top" class="execution-field">
        <el-form-item label="实际合成访视日期">
          <el-select v-model="date" aria-label="实际合成访视日期">
            <el-option :value="demoVisit.plan" :label="demoVisit.plan + ' · 窗内'" />
            <el-option value="2026-11-26" label="2026-11-26 · 超窗反例" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="outOfWindow" label="偏离处理说明">
          <el-input v-model="explanation" aria-label="偏离处理说明" maxlength="200" />
        </el-form-item>
        <el-button type="primary" :disabled="outOfWindow && !explanation.trim()"
          @click="emit('perform', 'visit', { date, note: explanation })">登记实际访视</el-button>
      </el-form>
      <div v-if="state.visit" class="execution-actions">
        <slot v-if="$slots.next" name="next" />
        <el-button v-else-if="canOpen('dispense')" @click="emit('go', 'dispense')">打开此访视的发放记录</el-button>
        <el-button v-else-if="canOpen('recover')" @click="emit('go', 'recover')">打开此访视的用药回收</el-button>
      </div>
      <p v-if="state.visit && !state.dispense">下一位处理人 · 药品管理员</p>
    </section>

    <section v-else-if="page === 'dispense'" class="ctms-surface execution-box">
      <h2>{{ x.dispense }} · {{ x.batch }}</h2>
      <p>计数单位 {{ x.unit }} · 样本数量 {{ demoDispense.quantity }}</p>
      <p v-if="state.dispense">发放凭证 {{ state.dispense.id }} · {{ state.dispense.date }} · {{ state.dispense.quantity }} {{ state.dispense.unit }}</p>
      <p v-else-if="!state.visit">须先完成同一计划访视，发放尚未就绪。</p>
      <el-button v-if="live && !state.dispense && allowed('dispense')" type="primary" :disabled="!state.visit"
        @click="emit('perform', 'dispense')">登记发放凭证</el-button>
      <div class="execution-actions">
        <slot name="proof-return" />
        <el-button v-if="state.dispense && canOpen('recover')" @click="emit('go', 'recover')">打开同一发放单的回收</el-button>
      </div>
    </section>

    <section v-else class="ctms-surface execution-box">
      <h2>{{ x.recovery }} · {{ x.batch }}</h2>
      <p v-if="state.dispense">本次原单 {{ state.dispense.id }} · 发放 {{ state.dispense.quantity }} {{ state.dispense.unit }}</p>
      <p v-else>缺少发放凭证，无法核对回收。处理人 · 药品管理员。</p>
      <p v-if="state.recovery">回收凭证 {{ state.recovery.id }} · {{ state.recovery.quantity }} {{ state.recovery.unit }} · {{ state.recovery.date }}</p>
      <div v-if="state.recoveryException" class="execution-evidence-row">
        <strong>用药差异 · {{ state.recoveryException.resolved ? '已核对处理' : '待药品管理员处理' }}</strong>
        <p>{{ state.recoveryException.reason }} · {{ state.recoveryException.role }}（{{ state.recoveryException.actor }}） · {{ state.recoveryException.at }}</p>
        <p v-if="state.recoveryException.resolved">处理凭证 {{ state.recoveryException.resolution }}</p>
      </div>
      <el-alert v-if="error" :title="error" type="warning" :closable="false" show-icon />
      <el-form v-if="live && allowed('recover') && !state.recovery" :model="{}" label-position="top" class="execution-field">
        <el-form-item label="回收计数单位">
          <el-select v-model="unit" aria-label="回收计数单位">
            <el-option :value="x.unit" :label="x.unit + ' · 与原单一致'" />
            <el-option value="瓶" label="瓶 · 单位不符反例" />
          </el-select>
        </el-form-item>
        <el-form-item label="回收数量">
          <el-input-number v-model="quantity" aria-label="回收数量" :min="0" :max="9" />
        </el-form-item>
        <el-button type="primary" :disabled="!state.dispense" @click="emit('perform', 'recover', { unit, quantity })">核对并登记回收</el-button>
      </el-form>
      <slot v-if="$slots.next" name="next" />
      <el-button v-else-if="state.recovery && canOpen('closing')" @click="emit('go', 'closing')">回看同批次关中心核对</el-button>
    </section>
    <section v-if="activity.length" class="ctms-surface execution-box">
      <h2>本次会话记录</h2>
      <ul class="execution-list">
        <li v-for="(event,index) in activity" :key="index">{{ event.role }}（{{ event.actor }}） · {{ event.at }} <span v-if="event.note">· {{ event.note }}</span></li>
      </ul>
    </section>
  </template>
</template>
