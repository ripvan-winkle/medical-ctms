<script setup>
import { computed, ref, watch } from 'vue'
import { MagicStick, Warning, CircleCheck, CircleClose, InfoFilled } from '@element-plus/icons-vue'
import ApprovalFlowDiagram from '../../project-management/dialogs/ApprovalFlowDiagram.vue'
import { aiVerdict, aiStructuredFields, verdictText, verdictTagType, CONCLUSION_META } from '../../../data/recruitmentAi.js'
import { maskNo } from '../../../utils/mask.js'

const props = defineProps({
  modelValue: Boolean,
  patient: { type: Object, default: null },
  group: { type: Object, default: null },
  /** screening = 只看判定；review = 可审核（带审批流） */
  mode: { type: String, default: 'screening' },
  editable: { type: Boolean, default: true }
})
const emit = defineEmits(['close', 'accept', 'reject'])

const result = computed(() => (props.patient && props.group ? aiVerdict(props.patient, props.group) : null))
const meta = computed(() => (result.value ? CONCLUSION_META[result.value.conclusion] : null))
const fields = computed(() => (props.patient ? aiStructuredFields(props.patient) : []))
const localAction = ref('')

watch(() => props.modelValue, v => { if (v) localAction.value = '' })

/** 审批工作流：规则筛选 → 招募审核 → PI 复核 → 知情同意 → 入组 */
const flowSteps = computed(() => {
  const disq = result.value?.conclusion === 'disq'
  const action = localAction.value
  return [
    { id: 's1', name: '规则筛选', status: 'passed', desc: `综合符合度 ${result.value?.score ?? 0}%` },
    { id: 's2', name: '招募审核', status: disq ? 'rejected' : (action ? (action === '驳回' ? 'rejected' : 'passed') : 'current'), desc: action ? `审核结果：${action}` : '待招募专员审核' },
    { id: 's3', name: 'PI 复核', status: action === '通过' ? 'current' : 'pending', desc: '主要研究者确认入排符合性' },
    { id: 's4', name: '知情同意', status: 'pending', desc: '研究者与试验参与者当面签署 ICF' },
    { id: 's5', name: '入组随机', status: 'pending', desc: '按方案随机并分配研究用药' }
  ]
})

function close() { emit('close') }
function act(action) { if (props.editable) emit(action === '通过' ? 'accept' : 'reject', props.patient) }
</script>

<template>
  <section class="recruitment-verdict-page">
    <template v-if="patient && result">
      <div class="vd-head">
        <div>
          <strong>{{ patient.maskedName }} <em>{{ maskNo(patient.patientId) }}</em></strong>
          <span>{{ patient.age }} 岁 {{ patient.sex }} · {{ patient.source }} · {{ patient.diagnosis }}（{{ patient.icd10 }}）</span>
        </div>
        <el-tag size="small" effect="plain">{{ group?.name }}</el-tag>
      </div>

      <div class="vd-conclusion" :class="`is-${result.conclusion}`">
        <el-icon class="vd-conclusion-icon">
          <CircleCheck v-if="result.conclusion === 'pass'" />
          <CircleClose v-else-if="result.conclusion === 'disq'" />
          <Warning v-else />
        </el-icon>
        <div class="vd-conclusion-main">
          <strong>{{ meta.text }}</strong>
          <span>{{ meta.hint }}</span>
          <span v-if="result.fails.length" class="vd-fails">关键不符项：{{ result.fails.map(f => f.text).join('；') }}</span>
        </div>
        <div class="vd-score"><span>综合符合度</span><b>{{ result.score }}%</b></div>
      </div>

      <div class="vd-block-title"><el-icon><MagicStick /></el-icon><span>逐条入排判定</span>
        <em>命中 {{ result.rows.filter(r => r.verdict === 'ok').length }} · 未命中 {{ result.rows.filter(r => r.verdict === 'no').length }} · 待确认 {{ result.pendingCount }}</em>
      </div>
      <div class="vd-rows">
        <div v-for="(row, i) in result.rows" :key="i" class="vd-row">
          <el-tag :type="row.side === 'inc' ? 'success' : 'danger'" effect="plain" size="small" class="vd-side">
            {{ row.side === 'inc' ? '纳入' : '排除' }}
          </el-tag>
          <div class="vd-row-body">
            <div class="vd-row-text">{{ row.text }}</div>
            <div class="vd-row-ev">证据来源：{{ row.evidence }}</div>
          </div>
          <el-tag :type="verdictTagType(row)" effect="plain" size="small">{{ verdictText(row) }}</el-tag>
        </div>
      </div>

      <div class="vd-block-title"><el-icon><InfoFilled /></el-icon><span>合成样本字段</span></div>
      <div class="vd-chips">
        <span v-for="f in fields" :key="f.k" class="vd-chip" :class="{ low: f.conf < 70 }">{{ f.k }}：{{ f.v }}</span>
      </div>

      <template v-if="mode === 'review'">
        <div class="vd-block-title"><el-icon><CircleCheck /></el-icon><span>审批工作流</span></div>
        <ApprovalFlowDiagram :steps="flowSteps" />
      </template>

      <el-alert type="info" :closable="false" show-icon class="vd-note">
        <template #title>本地合成样本规则演示，未连接真实病历或模型</template>
        <span>标记「待确认」的条目 系统无法从现有数据确认，已转人工；<b>硬性标准的最终判定以研究者（PI）复核为准</b>。</span>
      </el-alert>
    </template>

    <div class="vd-footer">
        <span>判定结论仅供辅助，采纳与否由招募审核决定</span>
        <div>
          <el-button @click="close">关闭</el-button>
          <template v-if="mode === 'review' && editable">
            <el-button type="danger" plain @click="act('驳回')">驳回</el-button>
            <el-button type="primary" @click="act('通过')">审核通过</el-button>
          </template>
        </div>
    </div>
  </section>
</template>

<style scoped>
.vd-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding-bottom: 12px; border-bottom: 1px solid #e6e6e7; }
.vd-head strong { font-size: var(--ctms-fs-section-title); line-height: 24px; color: #24242d; }
.vd-head strong em { font-style: normal; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); margin-left: 6px; }
.vd-head span { display: block; font-size: 12px; color: var(--ctms-text-2); margin-top: 4px; }

.vd-conclusion { display: flex; align-items: center; gap: 12px; margin: 14px 0; padding: 13px 15px; border-radius: 8px; border: 1px solid #e6e6e7; background: #f7f7f8; }
.vd-conclusion.is-pass { background: #e6f1e4; border-color: #cfe4ca; }
.vd-conclusion.is-pending { background: #fbf4e2; border-color: #f0e3bd; }
.vd-conclusion.is-disq { background: #f4e4e8; border-color: #e8ccd4; }
.vd-conclusion-icon { font-size: 25px; }
.vd-conclusion.is-pass .vd-conclusion-icon { color: var(--el-color-success); }
.vd-conclusion.is-pending .vd-conclusion-icon { color: #d69e00; }
.vd-conclusion.is-disq .vd-conclusion-icon { color: #a01838; }
.vd-conclusion-main { flex: 1; display: flex; flex-direction: column; gap: 3px; }
.vd-conclusion-main strong { font-size: 14px; color: #24242d; }
.vd-conclusion-main span { font-size: 12px; color: var(--ctms-text-2); line-height: 1.5; }
.vd-fails { color: #a01838 !important; }
.vd-score { text-align: right; }
.vd-score span { display: block; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.vd-score b { font-size: 23px; color: #24242d; }

.vd-block-title { display: flex; align-items: center; gap: 6px; margin: 16px 0 10px; font-size: 13px; font-weight: 600; color: #24242d; }
.vd-block-title .el-icon { color: #7c5cf0; }
.vd-block-title em { margin-left: auto; font-style: normal; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); font-weight: 400; }

.vd-rows { display: flex; flex-direction: column; gap: 8px; }
.vd-row { display: flex; align-items: flex-start; gap: 10px; padding: 10px 12px; border: 1px solid #e6e6e7; border-radius: 6px; }
.vd-side { flex-shrink: 0; margin-top: 1px; }
.vd-row-body { flex: 1; min-width: 0; }
.vd-row-text { font-size: var(--ctms-fs-body); color: #24242d; line-height: var(--ctms-lh-body); }
.vd-row-ev { margin-top: 5px; padding: 5px 8px; border-left: 2px solid #cacdd3; background: #f7f7f8; border-radius: 0 4px 4px 0; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }

.vd-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.vd-chip { display: inline-flex; align-items: center; gap: 5px; padding: 5px 10px; border-radius: 20px; font-size: 12px; background: #f0f6ff; color: #0066f2; }
.vd-chip.low { background: #fdf2df; color: #a5680a; }
.vd-chip em { font-style: normal; font-size: var(--ctms-fs-aux); opacity: 0.8; }

.vd-note { margin-top: 16px; }
.vd-note span { font-size: 12px; line-height: 1.6; }
.vd-footer { width: 100%; display: flex; align-items: center; justify-content: space-between; }
.vd-footer > span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.vd-footer > div { display: flex; gap: 8px; }
</style>
