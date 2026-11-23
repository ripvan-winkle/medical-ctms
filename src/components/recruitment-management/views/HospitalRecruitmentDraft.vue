<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { conditionText, validateRecruitmentConditions } from '../../../utils/hospitalRecruitmentConditions.js'
import { DEFAULT_QUERY_TEXT, QUERY_DRAFT_EXAMPLE, queryTraceLabel, toQueryCondition } from '../../../utils/prescreenQueryDraft.js'
import { draftErrors, requestQueryDraft } from '../../../utils/prescreenDraftClient.js'

const props = defineProps({
  conditions: { type: Array, required: true },
  suspended: Boolean
})
const emit = defineEmits(['apply', 'manual'])
const original = ref('')
const showLive = ref(false)
const form = ref(null)
const parsed = ref(null)
const failure = ref('')
const trace = ref(null)
const loading = ref(false)
const review = ref(false)
const applied = ref(false)
const focusRange = ref(null)
let active
const proposal = computed(() => parsed.value?.draft.clauses.map((clause, index) =>
  toQueryCondition(clause, `ai-${parsed.value.trace.requestId}-${index}`, parsed.value.trace.mode === 'fixture' ? 'ai-fixture' : 'ai')) ?? [])
const issues = computed(() => parsed.value?.draft.issues ?? [])
const hasOutputError = computed(() => issues.value.some(issue => ['omitted', 'mismatch'].includes(issue.reason)))
const canApply = computed(() => !hasOutputError.value && !validateRecruitmentConditions(proposal.value))
const label = item => `${item.zone === 'include' ? '纳入' : '排除'} · ${conditionText(item)}`
const difference = computed(() => {
  const oldLabels = props.conditions.map(label), nextLabels = proposal.value.map(label)
  const keep = []
  const add = nextLabels.filter(item => {
    const index = oldLabels.indexOf(item)
    if (index < 0) return true
    keep.push(item)
    oldLabels.splice(index, 1)
    return false
  })
  return { remove: oldLabels, add, keep }
})

function cancelRequest() {
  active?.abort()
  active = null
  loading.value = false
}
watch(original, () => {
  cancelRequest()
  parsed.value = null
  trace.value = null
  failure.value = ''
  review.value = false
  applied.value = false
  focusRange.value = null
}, { flush: 'sync' })
watch(() => props.suspended, value => {
  if (value) cancelRequest()
}, { flush: 'sync' })
onBeforeUnmount(cancelRequest)

function toggleLive() {
  showLive.value = !showLive.value
  if (showLive.value && !original.value) original.value = DEFAULT_QUERY_TEXT
}

async function parse(source) {
  if (loading.value || props.suspended || (source === 'model' && !showLive.value)) return
  if (source === 'fixed') original.value = QUERY_DRAFT_EXAMPLE
  const text = original.value.trim()
  if (!text) return
  parsed.value = null
  trace.value = null
  failure.value = ''
  review.value = false
  applied.value = false
  focusRange.value = null
  const request = new AbortController()
  active = request
  loading.value = true
  const deadline = AbortSignal.timeout(32_000)
  const result = await requestQueryDraft(text, source, AbortSignal.any([request.signal, deadline]))
  if (active !== request || original.value.trim() !== text) return
  active = null
  loading.value = false
  trace.value = result.trace
  if (result.code) {
    failure.value = deadline.aborted ? 'timeout' : result.code
    return
  }
  parsed.value = result
}

function beginApply() {
  if (!canApply.value || applied.value) return
  if (props.conditions.length || issues.value.length) review.value = true
  else apply()
}
function apply() {
  if (!canApply.value) return
  emit('apply', proposal.value, {
    original: original.value.trim(),
    trace: trace.value,
    issues: issues.value
  })
  review.value = false
  applied.value = true
}
function locate(span) {
  focusRange.value = span
  const input = form.value?.querySelector('textarea')
  if (!input) return
  const offset = original.value.length - original.value.trimStart().length
  input.focus()
  input.setSelectionRange(span.start + offset, span.end + offset)
}
</script>

<template>
  <section ref="form" class="ai-draft" aria-label="自然语言条件">
    <p>先用固定示例查看原句与条件。解析服务不可用时，可到条件编排载入四条件示例，直接筛选合成病例。</p>
    <div class="ai-actions">
      <el-button type="primary" :disabled="loading" @click="parse('fixed')">使用固定示例</el-button>
      <el-button @click="emit('manual')">转到条件编排</el-button>
      <el-button :aria-expanded="showLive" :disabled="loading" @click="toggleLive">{{ showLive ? '收起实时解析' : '展开实时解析' }}</el-button>
    </div>
    <el-form v-show="showLive || original" label-position="top" @submit.prevent="parse('model')">
      <p v-if="showLive">仅输入合成筛选条件。支持含两端的周岁区间、性别、二型糖尿病史和高血压史。病史可区分本人或亲属、有或无，纳排方向请写清楚。</p>
      <p v-if="showLive">实时解析需配置模型，公网模式还需账号获授权。「近期控制良好」等表述需要澄清。病例缺少明确证据时进入待复核。</p>
      <el-form-item label="筛选原句" for="hospital-query-prompt">
        <el-input id="hospital-query-prompt" v-model="original" :rows="3" type="textarea" maxlength="500" show-word-limit
          :readonly="!showLive" placeholder="例如：20–45 周岁的女性。" />
      </el-form-item>
      <el-button v-if="showLive" native-type="submit" :disabled="!original.trim() || loading">解析条件</el-button>
    </el-form>
    <p v-if="loading" role="status">正在获取解析草稿…</p>
    <div v-if="failure" class="ai-feedback" role="alert">
      <el-alert :title="draftErrors[failure]" type="warning" :closable="false" />
      <p>可重试，或到条件编排采用手工条件。还没有条件时，可载入四条件示例。</p>
    </div>
    <p v-if="trace" class="trace-meta">{{ queryTraceLabel(trace) }} · {{ trace.model || trace.promptVersion }} · 请求 {{ trace.requestId }}</p>

    <template v-if="parsed">
      <h3>原话与识别条件</h3>
      <p v-if="!proposal.length">当前没有可采用的条件。</p>
      <ul v-else class="draft-rows">
        <li v-for="item in proposal" :key="item.id">
          <el-button link type="primary" :aria-pressed="focusRange?.start === item.excerpt.start" @click="locate(item.excerpt)">「{{ item.excerpt.quote }}」</el-button>
          <span>{{ label(item) }}</span>
        </li>
      </ul>
      <section v-if="issues.length" class="draft-issues" aria-label="需澄清条件">
        <h3>需澄清条件</h3>
        <ul class="draft-rows">
          <li v-for="(item, index) in issues" :key="index">
            <el-button link type="primary" @click="locate(item)">「{{ item.quote }}」</el-button>
            <span>{{ item.message }}</span>
          </li>
        </ul>
      </section>
      <el-alert v-if="hasOutputError" class="draft-output-error" type="warning" :closable="false"
        title="本次解析存在遗漏或与原文不符，无法采用这份草稿。请重试或转到条件编排。" />
      <el-button v-if="!review && !applied" :disabled="!canApply" type="primary" @click="beginApply">
        {{ issues.length ? '仅采用已识别条件' : '采用识别条件' }}
      </el-button>
      <p v-if="applied" role="status">已采用。可以在条件编排中编辑，再确认并筛选。</p>
      <section v-if="review" class="draft-review" aria-label="确认草稿变更">
        <h3>{{ conditions.length ? '确认替换现有草稿' : '确认仅采用已识别条件' }}</h3>
        <p v-if="issues.length">需澄清的片段会保留在此处，本次不参与筛选。</p>
        <dl>
          <template v-if="difference.remove.length"><dt>移除</dt><dd>{{ difference.remove.join('、') }}</dd></template>
          <template v-if="difference.add.length"><dt>加入</dt><dd>{{ difference.add.join('、') }}</dd></template>
          <template v-if="difference.keep.length"><dt>筛选口径相同</dt><dd>{{ difference.keep.join('、') }}</dd></template>
        </dl>
        <div class="ai-actions">
          <el-button type="primary" :disabled="!canApply" @click="apply">{{ conditions.length ? '确认替换' : '确认采用' }}</el-button>
          <el-button @click="review = false">保留现有草稿</el-button>
        </div>
      </section>
    </template>
  </section>
</template>

<style scoped>
.ai-draft { display: grid; gap: 10px; min-width: 0; }
.ai-draft :is(h3, p) { margin: 0; overflow-wrap: anywhere; }
.ai-draft h3 { font-size: var(--ctms-fs-section-title, 16px); }
.ai-draft .trace-meta, .ai-feedback p { color: var(--ctms-text-2); }
.ai-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.ai-actions :deep(.el-button) { margin: 0; }
.ai-feedback p { margin-top: 6px; }
.draft-rows { display: grid; gap: 4px; list-style: none; margin: 0; padding: 0; }
.draft-rows li { display: grid; grid-template-columns: minmax(0, .8fr) minmax(0, 1fr); gap: 4px 12px; align-items: start; padding: 8px 0; border-bottom: 1px solid var(--ctms-border); overflow-wrap: anywhere; }
.draft-rows :deep(.el-button) { justify-content: start; padding: 0; white-space: normal; height: auto; text-align: start; }
.draft-issues, .draft-review { padding: 12px; border: 1px solid var(--ctms-border); border-radius: 8px; }
.draft-review dt { font-weight: 600; }
.draft-review dd { margin: 4px 0 8px; overflow-wrap: anywhere; }
.ai-draft > .el-button { justify-self: start; }
@media (max-width: 767px) { .draft-rows li { grid-template-columns: minmax(0, 1fr); } }
</style>
