<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { computed, ref, watch } from 'vue'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
import EngineApprovalPanel from '../../common/EngineApprovalPanel.vue'

/**
 * 安全事件上报流程处理
 *
 * SAE / SUSAR：**由流程引擎驱动**，流程定义见「项目管理 → 流程配置 → SAE / SUSAR 上报流程」
 *   （key `CTMS_SaeReporting`）。面板按事件编号（businessKey）查实例，没有则可一键发起；
 *   节点角色与时限都在流程配置里维护，这里不再写死步骤条。
 *   ⚠️ 不要再把「CRA 通过 / 申办方通过」这类按钮加回来 —— 它们和引擎节点的通过/退回重复，
 *      会导致同一步被推进两次。
 *
 * DSUR：走「上报 → 签收」另一套状态机，暂未纳入引擎流程，保持原静态步骤。
 */
const props = defineProps({ modelValue: Boolean, available: Boolean, editable: Boolean, stale: Boolean, saving: Boolean, record: Object, preflight: { type: Function, default: null } })
const emit = defineEmits(['update:modelValue', 'action', 'processed'])
const followup = ref(''), approvalPanel = ref(null)
const { markBaseline, dirty: followupDirty } = useFormLeaveGuard(() => followup.value, () => props.modelValue, () => {})
const { markBaseline: markApprovalBaseline, dirty: approvalDirty } = useFormLeaveGuard(() => !!approvalPanel.value?.isDirty, () => props.modelValue, () => {})
markApprovalBaseline()
const busy = computed(() => props.saving || !!approvalPanel.value?.submitting)
const { markBaseline: markBusyBaseline } = useFormLeaveGuard(() => busy.value, () => props.modelValue, () => {})
markBusyBaseline()
defineExpose({ markBaseline, markApprovalBaseline, followupDirty, approvalDirty, busy })

let initialized = false
watch([() => props.modelValue, () => props.record?.eventNo], ([visible]) => {
  if (!visible || !props.record || initialized) return
  initialized = true
  followup.value = props.record?.followup || ''
  markBaseline()
}, { immediate: true })

const isDsur = computed(() => props.record?.eventType === 'DSUR')
const dsurIndex = computed(() => {
  const s = props.record?.status
  return s === 'DSUR待上报' ? 0 : s === 'DSUR待签收' ? 1 : 2
})

function act(type) { if (props.available && props.editable) emit('action', { type, followup: followup.value.trim() }) }
</script>

<template>
  <PageFrame kind="workspace" class="safety-process-page">
    <PageHeader :title="isDsur ? 'DSUR 上报流程' : 'SAE / SUSAR 上报流程'"><template #back><PageBackButton @click="emit('update:modelValue', false)">返回安全事件</PageBackButton></template></PageHeader>
    <el-empty v-if="!available" description="事件不存在或当前无权访问，恢复原项目和角色后可继续。" />
    <div v-show="available" :inert="!available || undefined">
    <template v-if="record">
      <div class="safety-process-head">
        <div><span>事件编号</span><b>{{ record.eventNo }}</b></div>
        <div><span>事件类型</span><b>{{ record.eventType }}</b></div>
        <div><span>当前状态</span><b>{{ record.status }}</b></div>
        <div><span>事件名称</span><b>{{ record.eventName }}</b></div>
      </div>
      <el-alert v-if="stale" title="事件已发生变化" description="当前显示打开时的记录，草稿已暂停。请返回并重新打开事件核对后再处理。" type="warning" :closable="false" show-icon />
      <el-alert v-else-if="!editable" title="当前为只读状态" description="当前角色无此入口的编辑权限，或角色已切换；请返回后使用有权限的角色重新打开。" type="info" :closable="false" show-icon />

      <!-- SAE / SUSAR：流程配置驱动的审批流 -->
      <template v-if="record && !isDsur">
        <el-alert title="本页为会话模拟流程，不发送对外报告；内部审批不是 SAE 报告的前置条件。" type="info" :closable="false" show-icon />
        <div class="drawer-subtitle">上报审批流程</div>
        <EngineApprovalPanel
          ref="approvalPanel"
          :validate-action="preflight"
          :actionable="editable"
          process-definition-key="CTMS_SaeReporting"
          :business-key="record.eventNo || ''"
          :business-name="record.eventName || ''"
          :record="record"
          :summary-fields="['eventNo', 'eventType', 'subjectNo', 'severity', 'relationship', 'occurredAt']"
          @processed="payload => emit('processed', payload)"
        >
          <template #not-started-description>
            <span>当前事件状态来自模拟记录，尚无对应的审批实例。发起后将从首个节点开始，事件状态会随流程节点更新。</span>
          </template>
        </EngineApprovalPanel>

        <div class="drawer-subtitle">随访信息</div>
        <div class="process-info-box">
          随访信息<b>不推进流程节点</b>，仅登记到事件记录；流程节点由上方引擎面板的「通过 / 退回」推进。
        </div>
        <el-form label-width="96px" class="safety-process-form">
          <el-form-item label="随访信息"><el-input v-model="followup" :disabled="!editable" type="textarea" :rows="3" placeholder="请输入最新随访情况" /></el-form-item>
        </el-form>
      </template>

      <!-- DSUR：未纳入引擎流程，保持静态步骤 -->
      <template v-else>
        <div class="drawer-subtitle">DSUR 流程</div>
        <el-steps :active="dsurIndex" finish-status="success" align-center>
          <el-step title="申办方新增" description="DSUR待上报" />
          <el-step title="上报相关方" description="研究者/机构/伦理" />
          <el-step title="完成签收" description="DSUR已签收" />
        </el-steps>
        <div class="process-info-box">上报对象：{{ record.reportTarget || '研究者 / 机构 / 伦理' }}</div>
      </template>
    </template>
    </div>

    <div class="safety-process-actions">
      <el-button @click="emit('update:modelValue', false)">返回</el-button>
      <template v-if="available && editable && record && !isDsur">
        <el-button :disabled="record.eventType !== 'SAE'" @click="act('convertSusar')">升级为 SUSAR</el-button>
        <el-button type="primary" @click="act('saveFollowup')">保存随访信息</el-button>
      </template>
      <template v-else-if="available && editable && record && isDsur">
        <el-button :disabled="record.status !== 'DSUR待上报'" type="primary" @click="act('dsurReport')">上报研究者/机构/伦理</el-button>
        <el-button :disabled="record.status !== 'DSUR待签收'" type="primary" @click="act('dsurSign')">确认签收</el-button>
      </template>
    </div>
    <el-empty v-if="!available || !record" description="事件不存在、项目无法确认或无权访问" />
  </PageFrame>
</template>

<style scoped>
.safety-process-page { height: 100%; min-height: 0; overflow: auto; background: var(--ctms-page-bg); }
.safety-process-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 20px; }
</style>
