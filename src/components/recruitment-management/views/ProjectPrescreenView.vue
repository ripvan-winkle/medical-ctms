<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import InterviewScenarioSummary from '../../interview/InterviewScenarioSummary.vue'
import { executionState } from '../../../composables/useInterviewExecution.js'
import { canUseInterviewExecution } from '../../../utils/interviewScenario.js'
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { createTaskRequestGuard } from '../../../utils/projectPrescreenSession.js'
import { draftErrors, requestProjectDraft } from '../../../utils/prescreenDraftClient.js'
import { PROJECT_DRAFT_EXAMPLE, projectFields, projectValueLabel } from '../../../utils/projectPrescreenDraft.js'
import {
  canRunProjectPrescreen, evaluateProjectPrescreen, projectPrescreenAccess, projectPrescreenVersion,
  projectProtocolAvailable, projectRulesValid, readProjectTask, writeProjectTask
} from '../../../utils/projectPrescreen.js'
import { HANDOFF, handoffRequiredValue, handoffStatus } from '../../../utils/recruitmentHandoff.js'

const props = defineProps({ context: { type: Object, required: true }, handoff: { type: Object, required: true } })
const emit = defineEmits(['handoff'])
const route = useRoute(), router = useRouter()
const canView = computed(() => projectPrescreenAccess(props.context))
const scenarioAllowed = computed(() => canUseInterviewExecution(props.context, executionState.value.day))
const canRun = computed(() => scenarioAllowed.value && executionState.value.day === 'execution' && canRunProjectPrescreen(props.context))
const protocolReady = computed(projectProtocolAvailable)
const version = projectPrescreenVersion
const tab = ref('natural')
const text = ref(PROJECT_DRAFT_EXAMPLE)
const rules = ref([])
const confirmed = ref('')
const saved = ref(null)
const run = ref(null)
const preview = ref(null)
const trace = ref(null)
const error = ref('')
const feedback = ref('')
const busy = ref(false)
const queueFilter = ref('')
const requestGuard = createTaskRequestGuard()
const outcomes = { met: '满足', conflict: '冲突', pending: '待复核' }
const tags = { met: 'success', conflict: 'danger', pending: 'warning' }
const issueLabels = { unsupported: '超出演示方案字段或表达需澄清', omitted: '解析遗漏原句条件', conflict: '同一字段条件重复或冲突' }
const editableFields = Object.entries(projectFields)
const caseDetail = computed(() => route.query.detail === 'project-prescreen-case')
const scopeKey = computed(() => JSON.stringify([props.context.account, props.context.projectId, props.context.projectNo, props.context.role, canView.value, canRun.value]))
const evidenceVersion = computed(() => props.handoff.evidence)
const rowResults = computed(() => canView.value && protocolReady.value && run.value ? evaluateProjectPrescreen(run.value.rules, run.value.evidence) : [])
const rows = computed(() => queueFilter.value ? rowResults.value.filter(row => row.outcome === queueFilter.value) : rowResults.value)
const totals = computed(() => Object.fromEntries(Object.keys(outcomes).map(key => [key, rowResults.value.filter(row => row.outcome === key).length])))
const activeCase = computed(() => caseDetail.value && typeof route.query.record === 'string' ? rowResults.value.find(row => row.id === route.query.record) : null)
const handoffPairCurrent = computed(() => run.value?.evidence === evidenceVersion.value &&
  run.value.rules.length === 2 && run.value.rules.some(rule => rule.field === 'stratum' && rule.value === handoffRequiredValue(props.handoff)))
const fingerprint = computed(() => JSON.stringify(rules.value))
const canEvaluate = computed(() => canRun.value && confirmed.value === fingerprint.value && projectRulesValid(rules.value))
const labelTrace = value => value?.mode === 'fixture' ? '固定响应' : value?.provider === 'qwen' ? 'Qwen 实时解析' : '条件编排'
const store = () => { try { return globalThis.localStorage } catch { return null } }
function loadSaved() {
  if (!canView.value || !protocolReady.value) return null
  return readProjectTask(store(), props.context.account, props.context.projectNo, version.protocol)
}
function changeScope() {
  requestGuard.cancel()
  busy.value = false
  rules.value = []
  confirmed.value = ''
  preview.value = null
  trace.value = null
  error.value = ''
  feedback.value = ''
  queueFilter.value = ''
  saved.value = loadSaved()
  run.value = saved.value
}
watch(scopeKey, changeScope, { immediate: true, flush: 'sync' })
watch(() => route.fullPath, () => {
  requestGuard.cancel()
  busy.value = false
}, { flush: 'sync' })
watch(text, () => {
  requestGuard.cancel()
  busy.value = false
  error.value = ''
  preview.value = null
  confirmed.value = ''
}, { flush: 'sync' })
onBeforeUnmount(() => requestGuard.cancel())

function setRule(field, value) {
  if (!canRun.value || !Object.hasOwn(projectFields, field)) return
  const next = rules.value.filter(rule => rule.field !== field)
  if (projectFields[field].allowed.includes(value)) next.push({ field, value, operator: 'equals' })
  rules.value = next
  confirmed.value = ''
  trace.value = null
  feedback.value = ''
}

async function parse(source) {
  if (!canRun.value) return
  if (source === 'fixed') text.value = PROJECT_DRAFT_EXAMPLE
  const input = text.value
  const snapshot = scopeKey.value
  const request = requestGuard.begin()
  busy.value = true
  preview.value = null
  error.value = ''
  const result = await requestProjectDraft(input, source, request.signal)
  if (!requestGuard.current(request) || scopeKey.value !== snapshot || text.value !== input || !canRun.value) return
  busy.value = false
  if (!result.draft) { error.value = draftErrors[result.code] || draftErrors.unavailable; return }
  preview.value = result
}

function adopt() {
  if (!canRun.value || preview.value?.draft.status !== 'draft' || !projectRulesValid(preview.value.draft.clauses)) return
  rules.value = preview.value.draft.clauses.map(({ field, value, operator, quote }) => ({ field, value, operator, quote }))
  trace.value = preview.value.trace
  confirmed.value = ''
  feedback.value = ''
}

function confirm() {
  if (!canRun.value || !projectRulesValid(rules.value)) return
  confirmed.value = fingerprint.value
  feedback.value = '已确认本次筛选条件。'
}

function evaluate() {
  if (!canEvaluate.value || !['E1', 'E2'].includes(evidenceVersion.value)) return
  run.value = { rules: rules.value.map(rule => ({ ...rule })), evidence: evidenceVersion.value, trace: trace.value }
  queueFilter.value = ''
  feedback.value = '已按当前证据版本完成筛选。'
}

function save() {
  if (!canRun.value || !run.value) return
  if (!writeProjectTask(store(), props.context, run.value)) { feedback.value = '无法保存，请检查本机存储。'; return }
  saved.value = loadSaved()
  feedback.value = '已保存此账号在 001 的最近任务。'
}

function restore() {
  if (!canRun.value || !saved.value) return
  rules.value = saved.value.rules.map(rule => ({ ...rule }))
  trace.value = saved.value.trace
  confirmed.value = ''
  run.value = saved.value
  queueFilter.value = ''
  feedback.value = '已恢复保存的任务。使用当前证据重算前，请确认条件。'
}

function openCase(id) {
  if (rowResults.value.some(row => row.id === id)) router.push({ query: { ...route.query, view: 'screening', detail: 'project-prescreen-case', record: id } })
}
function closeCase() {
  const { detail, record, ...query } = route.query
  const destination = { path: route.path, query }
  if (globalThis.window?.history?.state?.back === router.resolve(destination).fullPath) router.back()
  else router.replace(destination)
}
function owner(row) {
  if (row.id === HANDOFF.candidate) return props.handoff.status === 'pending' || props.handoff.status === 'reviewed' ? 'PI' : 'CRC'
  return row.outcome === 'pending' ? '预筛人员' : '—'
}
function next(row) {
  if (row.id === HANDOFF.candidate) return handoffStatus[props.handoff.status]
  return row.outcome === 'pending' ? '核对原文' : '查看判定'
}
</script>

<template>
  <PageFrame kind="workspace" class="project-prescreen">
    <PageHeader :title="caseDetail ? '候选判定依据' : '项目 AI 预筛'">
      <template #back v-if="caseDetail"><PageBackButton @click="closeCase">返回预筛结果</PageBackButton></template>
      <template #description>{{ context.projectNo }} · CT-101 · {{ version.amendment }} · 合成演示</template>
      <template #actions v-if="!caseDetail && ($slots.handoff || $slots['handoff-entry'])">
        <slot name="handoff" /><slot name="handoff-entry" />
      </template>
    </PageHeader>

    <InterviewScenarioSummary v-if="canView" />
    <el-empty v-if="canView && !scenarioAllowed" description="立项回放不能进行研究操作。请返回已启动场景。">
      <el-button type="primary" @click="router.push('/workspace/1/workbench')">返回已启动场景</el-button>
    </el-empty>
    <el-empty v-else-if="!canView" description="当前账号或角色无权查看 001 合成预筛。" />
    <el-empty v-else-if="!protocolReady" description="当前生效方案无法确认，筛选已停用。" />
    <template v-else-if="caseDetail">
      <el-empty v-if="!activeCase" description="当前账号没有此候选的筛选结果。请确认条件并执行筛选。">
        <el-button @click="closeCase">返回 AI 预筛</el-button>
      </el-empty>
      <section v-else class="ctms-surface project-prescreen-panel">
        <h2>{{ activeCase.id }} <el-tag :type="tags[activeCase.outcome]" effect="plain">{{ outcomes[activeCase.outcome] }}</el-tag></h2>
        <p>方案 {{ version.protocol }} · 规则 {{ version.criteria }} · 病例 {{ version.dataset }} · 证据 {{ run.evidence }}</p>
        <p v-if="run.evidence !== evidenceVersion" class="pp-notice">此为已保存或上次运行的证据快照。当前证据已更新至 {{ evidenceVersion }}。</p>
        <article v-for="check in activeCase.checks" :key="check.field" class="pp-check">
          <h3>{{ projectFields[check.field].clause }} · {{ projectFields[check.field].label }} 等于 {{ projectValueLabel(check.value) }}</h3>
          <p>{{ projectFields[check.field].description }}</p>
          <p><el-tag :type="tags[check.outcome]" effect="plain">{{ outcomes[check.outcome] }}</el-tag> {{ check.reason }}</p>
          <p v-if="check.quote">确认条件的原句「{{ check.quote }}」</p>
          <ul v-if="check.sources.length" class="pp-sources">
            <li v-for="source in check.sources" :key="source.id">
              <strong>{{ source.id }} · {{ source.date }} · {{ source.location }}</strong>
              <p>「{{ source.quote }}」</p>
            </li>
          </ul>
          <p v-else>此条件没有可核实的字段原文，需人工复核。</p>
        </article>
        <h3>本次判定可见的病例原文</h3>
        <ul class="pp-sources">
          <li v-for="source in activeCase.sources" :key="source.id">
            <strong>{{ source.id }} · {{ source.date }} · {{ source.location }}</strong><p>「{{ source.quote }}」</p>
          </li>
        </ul>
        <template v-if="activeCase.id === HANDOFF.candidate && ($slots.handoff || $slots['handoff-entry'])">
          <template v-if="handoffPairCurrent">
            <el-button v-if="$slots.handoff" @click="emit('handoff')">打开此候选交接</el-button>
            <slot v-else name="handoff-entry" />
          </template>
          <p v-else>交接当前使用「病理支持实体瘤、分层 {{ handoffRequiredValue(handoff) }}」与 {{ evidenceVersion }}，请按该组条件和最新证据重算后进入交接。</p>
        </template>
      </section>
    </template>

    <template v-else>
      <section v-if="canRun" class="ctms-surface project-prescreen-panel">
        <h2>本次筛选条件</h2>
        <el-tabs v-model="tab">
          <el-tab-pane label="自然语言" name="natural">
            <label class="pp-input">合成条件
              <el-input v-model="text" aria-label="项目合成条件" type="textarea" :rows="2" maxlength="500" />
            </label>
            <div class="pp-actions">
              <el-button :loading="busy" type="primary" @click="parse('model')">解析条件</el-button>
              <el-button :disabled="busy" @click="parse('fixed')">使用固定示例</el-button>
            </div>
            <el-alert v-if="error" :title="error" type="warning" :closable="false" show-icon />
            <div v-if="preview" class="pp-preview">
              <p><el-tag effect="plain">{{ labelTrace(preview.trace) }}</el-tag> <span v-if="preview.draft.status !== 'draft'">请先澄清原句，或在条件编排中明确设置。</span></p>
              <ul>
                <li v-for="(clause, index) in preview.draft.clauses" :key="index">
                  「{{ clause.quote }}」 → {{ projectFields[clause.field].label }} 等于 {{ projectValueLabel(clause.value) }} · {{ projectFields[clause.field].clause }}
                </li>
                <li v-for="(issue, index) in preview.draft.issues" :key="'issue-' + index">「{{ issue.quote }}」 {{ issueLabels[issue.reason] }}</li>
              </ul>
              <el-button :disabled="preview.draft.status !== 'draft'" @click="adopt">采用解析条件</el-button>
            </div>
          </el-tab-pane>
          <el-tab-pane label="条件编排" name="manual">
            <el-form :model="rules">
              <el-form-item v-for="[field, spec] in editableFields" :key="field" :label="spec.label">
                <el-select :aria-label="spec.label" :model-value="rules.find(rule => rule.field === field)?.value || ''"
                  placeholder="未加入条件" @update:model-value="setRule(field, $event)">
                  <el-option label="未加入条件" value="" />
                  <el-option v-for="value in spec.allowed" :key="value" :label="projectValueLabel(value)" :value="value" />
                </el-select>
                <small>{{ spec.clause }} · {{ spec.description }}</small>
              </el-form-item>
            </el-form>
          </el-tab-pane>
        </el-tabs>

        <p v-if="!rules.length">请采用解析条件，或在条件编排中选择条件。</p>
        <ul v-else class="pp-rules" aria-label="共享条件草稿">
          <li v-for="rule in rules" :key="rule.field">{{ projectFields[rule.field].label }} 等于 {{ projectValueLabel(rule.value) }}<span v-if="rule.quote"> · 「{{ rule.quote }}」</span></li>
        </ul>
        <div class="pp-actions">
          <el-button :disabled="!projectRulesValid(rules)" @click="confirm">确认筛选条件</el-button>
          <el-button :disabled="!canEvaluate" type="primary" @click="evaluate">执行本次筛选</el-button>
          <el-button v-if="saved" @click="restore">恢复已保存任务</el-button>
        </div>
        <p v-if="feedback" role="status">{{ feedback }}</p>
      </section>
      <el-alert v-else :title="executionState.day === 'closing' ? '关中心核对日可回看预筛结果。重置执行日后可重新筛选。' : '当前角色可查看已有结果。条件编辑和执行需要项目筛选权限。'" type="info" :closable="false" show-icon />

      <section class="ctms-surface project-prescreen-panel">
        <div class="pp-results-head">
          <div>
            <h2>候选结果</h2>
            <p v-if="run">方案 {{ version.protocol }} · 规则 {{ version.criteria }} · {{ version.dataset }} · 证据 {{ run.evidence }} · {{ labelTrace(run.trace) }}</p>
          </div>
          <el-button v-if="canRun && run" @click="save">保存筛选任务</el-button>
        </div>
        <p v-if="run && run.evidence !== evidenceVersion" class="pp-notice">交接证据已更新至 {{ evidenceVersion }}。可按当前版本重算；原结果仍显示本次运行的证据。</p>
        <el-empty v-if="!run" description="完成条件确认与执行后显示三态人数及判定依据。" :image-size="56" />
        <template v-else>
          <div class="pp-actions" aria-label="按三态查看">
            <el-button :type="!queueFilter ? 'primary' : 'default'" @click="queueFilter = ''">全部 {{ rowResults.length }}</el-button>
            <el-button v-for="(label, value) in outcomes" :key="value" :type="queueFilter === value ? 'primary' : 'default'"
              @click="queueFilter = value">{{ label }} {{ totals[value] }}</el-button>
          </div>
          <TableScrollRegion label="001 候选判定">
            <el-table data-ctms-table-id="m2-001-candidate-results" :data="rows" row-key="id" size="small">
              <el-table-column label="候选编号" min-width="170">
                <template #default="{ row }"><el-button link type="primary" @click="openCase(row.id)">{{ row.id }}</el-button></template>
              </el-table-column>
              <el-table-column label="判定" width="98">
                <template #default="{ row }"><el-tag :type="tags[row.outcome]" effect="plain">{{ outcomes[row.outcome] }}</el-tag></template>
              </el-table-column>
              <el-table-column label="关键条件与缺口" min-width="250">
                <template #default="{ row }">
                  <div v-for="check in row.checks" :key="check.field">{{ projectFields[check.field].label }} · {{ check.reason }}</div>
                </template>
              </el-table-column>
              <el-table-column label="负责人" min-width="90"><template #default="{ row }">{{ owner(row) }}</template></el-table-column>
              <el-table-column label="下一步" min-width="120"><template #default="{ row }">{{ next(row) }}</template></el-table-column>
            </el-table>
          </TableScrollRegion>
        </template>
      </section>
    </template>
  </PageFrame>
</template>

<style scoped>
.project-prescreen { max-width: 1200px; margin-inline: auto; }
.project-prescreen-panel { margin-block: 12px; padding: 16px; min-width: 0; overflow-wrap: anywhere; }
.project-prescreen-panel h2 { margin: 0 0 8px; font-size: 16px; display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.project-prescreen-panel h3 { margin: 0 0 8px; font-size: 14px; }
.project-prescreen-panel p, .project-prescreen-panel ul { margin-block: 8px; line-height: 1.55; }
.pp-input { display: grid; gap: 8px; max-width: 760px; }
.pp-actions, .pp-results-head { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-block: 8px; }
.pp-results-head { justify-content: space-between; }
.pp-actions :deep(.el-button) { margin: 0; }
.pp-preview, .pp-check { margin-block: 10px; border-top: 1px solid var(--ctms-border); padding-top: 10px; }
.pp-notice { color: var(--ctms-warning-text, #795212); }
.pp-sources, .pp-rules { padding-inline-start: 20px; }
.project-prescreen-panel :deep(.el-select) { width: min(100%, 230px); margin-right: 10px; }
</style>
