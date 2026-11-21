<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { conditionInputError, conditions } from '../../../utils/prescreenDraftContract.js'
import { draftErrors, requestPrescreenDraft } from '../../../utils/prescreenDraftClient.js'
import PrescreenRecordFacts from './PrescreenRecordFacts.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { currentAccount } from '../../../data/platformManagement.js'
import {
  FIXED_PRESCREEN_TEXT, PRESCREEN_DATE
} from '../../../data/recruitmentPrescreenCases.js'
import { PRESCREEN_CASE_VERSION_V2, prescreenCasesV2 } from '../../../data/recruitmentPrescreenCasesV2.js'
import {
  emptyPrescreenRules, FIXED_PRESCREEN_RULES, normalizePrescreenRules,
  PRESCREEN_OUTCOMES, runSyntheticPrescreen
} from '../../../utils/recruitmentPrescreen.js'

const props = defineProps({ role: { type: String, required: true } })
const emit = defineEmits(['close'])
const mode = ref('fixed')
const original = ref(FIXED_PRESCREEN_TEXT)
const draft = ref({ ...FIXED_PRESCREEN_RULES })
const note = ref('')
const confirmed = ref(null)
const results = ref(null)
const selected = ref(null)
const evidenceHeading = ref(null)
const revision = ref(0)
const parsed = ref(null)
const history = ref(null)
const failure = ref(null)
const clarificationText = ref('')
const loading = ref(false)
let activeRequest
const replaying = computed(() => mode.value === 'replay')
const natural = computed(() => mode.value === 'natural')
const displayedParse = computed(() => replaying.value ? history.value?.parsed : parsed.value)
const displayedResults = computed(() => replaying.value ? history.value?.run?.cases : results.value)
const submittedRules = computed(() => mode.value === 'fixed' ? FIXED_PRESCREEN_RULES : parsed.value?.draft.rules)
const traceMode = trace => trace?.mode === 'fixture' ? '固定响应 · 模拟解析' : trace?.provider === 'ollama' ? '实时解析 · 本机 Ollama' : '实时解析'

const rules = computed(() => normalizePrescreenRules(draft.value))
const edited = computed(() => submittedRules.value &&
  Object.entries(submittedRules.value).some(([key, value]) => draft.value[key] !== value))
const manualNeedsClarification = computed(() => mode.value === 'manual' && Boolean(clarificationText.value) && original.value.trim() === clarificationText.value)
const ready = computed(() => Boolean(
  !replaying.value && !manualNeedsClarification.value && original.value.trim() && rules.value && (!edited.value || note.value.trim()) &&
  (!natural.value || (!loading.value && !failure.value && parsed.value?.draft.status === 'draft'))
))
const fixedQuotes = { age: '20–45周岁', sex: '女性', diabetes: '患有二型糖尿病', hypertension: '没有高血压' }
function quoteFor(field) {
  if (mode.value === 'fixed') return fixedQuotes[field]
  return displayedParse.value?.draft.clauses.find(item => item.field === field)?.quote
}
const queues = computed(() => Object.entries(PRESCREEN_OUTCOMES).map(([key, label]) => ({
  key, label, cases: displayedResults.value?.filter(item => item.outcome === key) ?? []
})))

const clauseLabels = { age: '年龄', sex: '性别', diabetes: '二型糖尿病', hypertension: '高血压' }
const clauseStatus = { met: '符合条款', conflict: '条款冲突', pending: '待复核' }
const tags = { met: 'success', conflict: 'danger', pending: 'warning' }
const historyRows = [
  { key: 'diabetes', title: '纳入 · 二型糖尿病', field: 'diabetes', subject: 'diabetesSubject', label: '所需记录' },
  { key: 'excludeHypertension', title: '排除 · 高血压', field: 'hypertension', subject: 'hypertensionSubject', label: '触发排除的记录' }
]

function updateAge(key, value) {
  draft.value[key] = value === '' || value == null ? '' : Number(value)
}

function invalidateConfirmation() {
  confirmed.value = null
  results.value = null
  selected.value = null
}

watch([mode, original, draft, note], invalidateConfirmation, { deep: true, flush: 'sync' })

function cancelParse() {
  activeRequest?.abort()
  activeRequest = null
  loading.value = false
}

watch(original, () => {
  if (!natural.value) return
  cancelParse()
  parsed.value = null
  failure.value = null
  draft.value = emptyPrescreenRules()
  note.value = ''
}, { flush: 'sync' })
onBeforeUnmount(cancelParse)

function setMode(next) {
  const previousText = original.value
  const keepOriginal = next === 'manual' && (natural.value || replaying.value) ||
    next === 'natural' && (mode.value === 'manual' || replaying.value)
  cancelParse()
  parsed.value = null
  failure.value = null
  mode.value = next
  original.value = next === 'fixed' ? FIXED_PRESCREEN_TEXT : keepOriginal ? previousText : ''
  draft.value = next === 'fixed' ? { ...FIXED_PRESCREEN_RULES } : emptyPrescreenRules()
  note.value = ''
}

function reset() {
  setMode('fixed')
  history.value = null
  clarificationText.value = ''
  revision.value = 0
}

async function parseOriginal() {
  if (!natural.value || loading.value) return
  invalidateConfirmation()
  failure.value = null
  const inputError = conditionInputError(original.value)
  if (inputError) {
    failure.value = { code: inputError }
    return
  }

  const text = original.value.trim()
  const request = new AbortController()
  activeRequest = request
  loading.value = true
  const deadline = AbortSignal.timeout(32_000)
  const response = await requestPrescreenDraft(text, AbortSignal.any([request.signal, deadline]))
  if (request !== activeRequest || !natural.value || original.value.trim() !== text) return
  activeRequest = null
  loading.value = false
  if (response.code) {
    failure.value = deadline.aborted ? { code: 'timeout' } : response
    return
  }

  parsed.value = response
  draft.value = response.draft.rules ? { ...response.draft.rules } : emptyPrescreenRules()
  note.value = ''
  if (response.draft.status === 'draft') {
    if (clarificationText.value === text) clarificationText.value = ''
    history.value = { parsed: response, original: text, run: null }
  } else {
    clarificationText.value = text
  }
}

function openReplay() {
  if (!history.value) return
  setMode('replay')
  original.value = history.value.original
  draft.value = { ...(history.value.run?.confirmation.rules ?? history.value.parsed.draft.rules) }
  note.value = history.value.run?.confirmation.note ?? ''
}

function confirmRules() {
  if (!ready.value) return
  revision.value += 1
  confirmed.value = {
    version: revision.value,
    mode: mode.value,
    original: original.value.trim(),
    rules: { ...rules.value },
    reviewer: `${currentAccount} · ${props.role}`,
    note: note.value.trim(),
    trace: natural.value ? parsed.value.trace : null
  }
  results.value = null
  selected.value = null
}

function run() {
  if (!confirmed.value) return
  results.value = runSyntheticPrescreen(prescreenCasesV2, confirmed.value.rules)
  selected.value = null
  if (natural.value && history.value?.parsed.trace.requestId === confirmed.value.trace?.requestId) {
    history.value = { ...history.value, run: { confirmation: confirmed.value, cases: results.value } }
  }
}

async function openEvidence(item) {
  selected.value = item
  await nextTick()
  evidenceHeading.value?.focus()
}
</script>

<template>
  <section class="prescreen">
    <PageFrame kind="workspace" class="prescreen-content">
      <PageHeader title="小样本预筛">
        <template #description>全院沙盒 · 合成病例 · 辅助预筛，研究团队负责正式筛选与入组。</template>
        <template #back><PageBackButton @click="emit('close')">返回筛选工作台</PageBackButton></template>
        <template #actions>
          <el-button @click="reset">重置预筛</el-button>

        </template>
      </PageHeader>

      <el-card shadow="never" class="prescreen-panel" role="region" aria-labelledby="prescreen-draft">
        <h2 id="prescreen-draft">预筛条件草稿</h2>
        <div class="prescreen-controls" role="group" aria-label="起草方式">
          <el-button :type="mode === 'fixed' ? 'primary' : 'default'" :aria-pressed="mode === 'fixed'" @click="mode !== 'fixed' && setMode('fixed')">固定示例</el-button>
          <el-button :type="natural ? 'primary' : 'default'" :aria-pressed="natural" @click="!natural && setMode('natural')">用自然语言起草条件</el-button>
          <el-button :type="mode === 'manual' ? 'primary' : 'default'" :aria-pressed="mode === 'manual'" @click="mode !== 'manual' && setMode('manual')">手工输入</el-button>
          <el-button v-if="history" :aria-pressed="replaying" @click="openReplay">打开上次解析回放</el-button>
        </div>
        <p v-if="mode === 'fixed'" class="prescreen-meta">固定示例 · 草稿来自预设映射</p>
        <p v-else-if="natural" class="prescreen-meta">只填写合成筛选条件，请勿输入真实病例或身份信息。</p>
        <p v-else-if="replaying" class="prescreen-meta">历史回放 · {{ traceMode(history.parsed.trace) }} · 本页面会话记录</p>
        <p v-else class="prescreen-meta">手工输入 · 原句供追溯，请逐项录入条件</p>
        <el-form label-position="top" class="prescreen-form" @submit.prevent>
          <el-form-item label="条件原句">
            <el-input v-model="original" type="textarea" :readonly="mode === 'fixed' || replaying" :rows="2" maxlength="500" />
          </el-form-item>
        </el-form>
        <div v-if="natural" class="prescreen-controls parse-controls">
          <el-button @click="original = FIXED_PRESCREEN_TEXT">填入示例</el-button>
          <el-button type="primary" :disabled="!original.trim()" :loading="loading" @click="parseOriginal">{{ failure ? '重试解析' : '解析条件' }}</el-button>
        </div>
        <el-alert v-if="failure" class="prescreen-feedback" :title="draftErrors[failure.code]" type="error" :closable="false" />
        <el-alert v-if="displayedParse?.draft.status === 'needs_clarification' && !failure && !loading" class="prescreen-feedback" title="需澄清条件" type="warning" :closable="false">
          <ul>
            <li v-for="(issue, index) in displayedParse.draft.issues" :key="index">
              <span v-if="issue.quote">「{{ issue.quote }}」</span>
              <span v-else-if="issue.field">{{ conditions[issue.field]?.title }}：</span>
              {{ issue.message }}
            </li>
          </ul>
        </el-alert>
        <el-alert v-if="manualNeedsClarification" class="prescreen-feedback" title="此原句还有需澄清的条件。请先改写原句，再逐项确认。" type="warning" :closable="false" />
        <p v-if="displayedParse && !failure && !loading" class="prescreen-meta">
          {{ traceMode(displayedParse.trace) }} · {{ displayedParse.trace.model }} · {{ displayedParse.trace.promptVersion }}
          · 请求 {{ displayedParse.trace.requestId }} · {{ displayedParse.trace.elapsedMs }} ms
        </p>
        <p v-if="replaying && history.run" class="prescreen-meta">
          历史条件 v{{ history.run.confirmation.version }} · {{ history.run.confirmation.reviewer }}
          <template v-if="history.run.confirmation.note"> · {{ history.run.confirmation.note }}</template>
        </p>
        <el-form v-if="!natural || displayedParse?.draft.status === 'draft'" class="prescreen-rules" label-position="top" @submit.prevent>
          <div class="prescreen-rule">
            <div><strong>纳入 · 年龄</strong><small v-if="quoteFor('age')">原句「{{ quoteFor('age') }}」</small></div>
            <div class="prescreen-fields">
              <el-form-item label="年龄下限（含）"><el-input :readonly="replaying" :model-value="draft.minAge ?? ''" type="number" min="0" max="120" step="1" @update:model-value="updateAge('minAge', $event)" /></el-form-item>
              <el-form-item label="年龄上限（含）"><el-input :readonly="replaying" :model-value="draft.maxAge ?? ''" type="number" min="0" max="120" step="1" @update:model-value="updateAge('maxAge', $event)" /></el-form-item>
            </div>
          </div>
          <div class="prescreen-rule">
            <div><strong>纳入 · 性别</strong><small v-if="quoteFor('sex')">原句「{{ quoteFor('sex') }}」</small></div>
            <div class="prescreen-fields">
              <el-form-item label="记录性别">
                <el-select :disabled="replaying" v-model="draft.sex" placeholder="请选择">
                  <el-option value="female" label="女" /><el-option value="male" label="男" />
                </el-select>
              </el-form-item>
            </div>
          </div>
          <div v-for="row in historyRows" :key="row.key" class="prescreen-rule">
            <div><strong>{{ row.title }}</strong><small v-if="quoteFor(row.field)">原句「{{ quoteFor(row.field) }}」</small></div>
            <div class="prescreen-fields">
              <el-form-item label="记录对象">
                <el-select :disabled="replaying" v-model="draft[row.subject]" :aria-label="`${row.title}记录对象`" placeholder="请选择">
                  <el-option value="self" label="本人" /><el-option value="family" label="亲属" />
                </el-select>
              </el-form-item>
              <el-form-item :label="row.label">
                <el-select :disabled="replaying" v-model="draft[row.key]" :aria-label="`${row.title}${row.label}`" placeholder="请选择">
                  <el-option value="yes" label="明确有病史" /><el-option value="no" label="明确否认病史" />
                </el-select>
              </el-form-item>
            </div>
          </div>

        </el-form>
        <template v-if="!replaying">
          <el-form v-if="edited || mode === 'manual'" label-position="top" @submit.prevent>
            <el-form-item :label="edited ? '修改原因（必填）' : '录入说明（选填）'">
              <el-input v-model="note" maxlength="300" />
            </el-form-item>
          </el-form>
          <p v-if="!rules && !natural" class="prescreen-meta">请填完四条条件。年龄范围为 0–120 周岁，上限应大于或等于下限。</p>
          <div class="prescreen-controls">
            <el-button :type="confirmed ? 'default' : 'primary'" :disabled="!ready" @click="confirmRules">确认预筛条件</el-button>
            <el-button :type="confirmed ? 'primary' : 'default'" :disabled="!confirmed" @click="run">{{ results ? '重跑同版预筛' : '运行预筛' }}</el-button>
          </div>
          <p class="prescreen-meta" role="status">
            {{ confirmed ? `沙盒条件 v${confirmed.version} 已确认 · ${confirmed.reviewer}` : '条件待确认。编辑后请重新确认再运行。' }}
            <template v-if="confirmed?.note"> · {{ confirmed.note }}</template>
          </p>
        </template>
      </el-card>

      <el-card v-if="displayedResults" shadow="never" class="prescreen-panel" role="region" aria-labelledby="prescreen-results">
        <h2 id="prescreen-results">{{ replaying ? '历史预筛结果' : '预筛结果' }}</h2>
        <p class="prescreen-meta" role="status">共 {{ displayedResults.length }} 例 · 病例 {{ PRESCREEN_CASE_VERSION_V2 }} · 预筛日 {{ PRESCREEN_DATE }}</p>
        <div class="prescreen-queues">
          <section v-for="queue in queues" :key="queue.key">
            <h3><el-tag :type="tags[queue.key]" effect="plain">{{ queue.label }} · {{ queue.cases.length }}</el-tag></h3>
            <p v-if="!queue.cases.length" class="prescreen-meta">当前无病例</p>
            <el-button v-for="item in queue.cases" :key="item.id" type="primary" text class="prescreen-case"
              :aria-pressed="selected?.id === item.id" @click="openEvidence(item)">
              查看 {{ item.id }} 依据
            </el-button>
          </section>
        </div>
      </el-card>

      <el-card v-if="selected" shadow="never" class="prescreen-panel" role="region" aria-labelledby="prescreen-evidence">
        <h2 id="prescreen-evidence" ref="evidenceHeading" tabindex="-1">{{ selected.id }} 证据核对</h2>
        <el-tag :type="tags[selected.outcome]" effect="plain">{{ PRESCREEN_OUTCOMES[selected.outcome] }}</el-tag>
        <div v-for="clause in selected.clauses" :key="clause.key" class="prescreen-clause">
          <h3>{{ clauseLabels[clause.key] }} <el-tag :type="tags[clause.outcome]" effect="plain" size="small">{{ clauseStatus[clause.outcome] }}</el-tag></h3>
          <p>{{ clause.reason }}</p>
          <blockquote v-for="(evidence, index) in clause.evidence" :key="`${evidence.id}-${index}`">
            <small>{{ evidence.id }} · {{ evidence.date }} · {{ evidence.location }} · {{ evidence.subject === 'family' ? '亲属' : '本人' }}</small>
            <p>{{ evidence.text }}</p>
          </blockquote>
        </div>
        <details class="prescreen-record">
          <summary>查看病例原文</summary>
          <section v-for="record in selected.records" :key="record.id">
            <h3>{{ record.id }} · {{ record.date }}</h3>
            <p v-for="(part, index) in record.sections" :key="index"><strong>{{ part.location }}</strong> · {{ part.text }}</p>
          </section>
        </details>
        <PrescreenRecordFacts :key="selected.id" :candidate="selected" :version="PRESCREEN_CASE_VERSION_V2" :historical="replaying" />
      </el-card>
    </PageFrame>
  </section>
</template>

<style scoped>
.prescreen { height: 100%; min-height: 0; overflow: auto; }
.prescreen-content { max-width: 1080px; }
.prescreen-panel { overflow-wrap: anywhere; }
.prescreen-panel :deep(.el-card__body) { padding: var(--space-4); }
.prescreen h2 { margin: 0 0 var(--space-3); font-size: var(--ctms-fs-section-title); line-height: 24px; }
.prescreen h3 { margin: 0 0 var(--space-1); font-size: var(--ctms-fs-body); }
.prescreen-controls { display: flex; flex-wrap: wrap; gap: var(--space-2); }
.prescreen-feedback { margin: var(--space-2) 0; }
.prescreen-feedback ul { margin: 0; padding-left: var(--space-4); }
.prescreen-controls :deep(.el-button) { margin-left: 0; }
.prescreen-meta, .prescreen-clause p, .prescreen-record p { margin: var(--space-2) 0; color: var(--ctms-text-2); }
.prescreen-rule { display: grid; grid-template-columns: minmax(0, 185px) minmax(0, 1fr); gap: 12px; padding: 12px 0; border-top: 1px solid var(--ctms-border); }
.prescreen-rule:first-of-type { margin-top: 12px; }
.prescreen small { display: block; margin: 4px 0; color: var(--ctms-text-2); }
.prescreen-fields { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 156px), 1fr)); gap: var(--space-3); }
.prescreen-fields :deep(.el-form-item) { min-width: 0; margin-bottom: 0; }
.prescreen-record summary:focus-visible { outline: 2px solid var(--ctms-primary); outline-offset: 1px; }
.prescreen-queues { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.prescreen-queues > section { min-width: 0; padding: 10px; background: #f8fafc; border-radius: var(--radius-md); }
.prescreen-case { display: flex; width: 100%; justify-content: flex-start; margin: var(--space-1) 0; padding-inline: var(--space-2); }
.prescreen-case[aria-pressed="true"] { background: var(--ctms-primary-light); }
.prescreen-clause, .prescreen-record { margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--ctms-border); }
.prescreen-clause blockquote { margin: 8px 0; padding: 6px 10px; background: #f8fafc; border-left: 2px solid #b7dcff; }
.prescreen-record summary { cursor: pointer; color: var(--ctms-primary); }
.prescreen-record section { margin-top: 10px; }
@media (max-width: 650px) {
  .prescreen-panel :deep(.el-card__body) { padding: var(--space-3); }
  .prescreen-rule, .prescreen-queues { grid-template-columns: minmax(0, 1fr); }
}
</style>
