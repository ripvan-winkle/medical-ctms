<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { annotatedFacts, compareFactDraft, FACT_FIELDS, FACT_VALUES } from '../../../utils/prescreenFactsContract.js'
import { factErrors, requestFactDraft } from '../../../utils/prescreenFactsClient.js'

const props = defineProps({
  candidate: { type: Object, required: true },
  version: { type: String, required: true },
  historical: { type: Boolean, default: false }
})
const recordId = ref(props.candidate.records[0]?.id)
const record = computed(() => props.candidate.records.find(item => item.id === recordId.value))
const reference = computed(() => record.value ? annotatedFacts(record.value) : [])
const draft = ref(null)
const failure = ref('')
const loading = ref(false)
const comparison = computed(() => draft.value && record.value ? compareFactDraft(record.value, draft.value.facts) : [])
const matches = Object.freeze({ same: '与人工标注一致', different: '与人工标注值不同', extra: '额外抽取', missing: '未抽取' })
const valueText = fact => FACT_VALUES[fact.value] ?? fact.value
const subjectText = fact => fact.subject === 'family' ? '亲属' : '本人'
let request

function cancel() {
  request?.abort()
  request = null
  loading.value = false
}
watch(recordId, () => {
  cancel()
  draft.value = null
  failure.value = ''
}, { flush: 'sync' })
onBeforeUnmount(cancel)

async function extract() {
  if (!record.value || loading.value || props.historical) return
  const current = new AbortController()
  request = current
  loading.value = true
  draft.value = null
  failure.value = ''
  const source = record.value
  const deadline = AbortSignal.timeout(32_000)
  const response = await requestFactDraft(
    { version: props.version, caseId: props.candidate.id, record: source },
    AbortSignal.any([current.signal, deadline])
  )
  if (request !== current || record.value !== source) return
  request = null
  loading.value = false
  if (response.code) {
    failure.value = deadline.aborted ? 'timeout' : response.code
    return
  }
  draft.value = response
}
</script>

<template>
  <section class="record-facts" aria-labelledby="record-facts-title">
    <h3 id="record-facts-title">单份记录事实核对</h3>
    <p>规则判定使用人工标注。抽取结果供逐条核对。</p>
    <el-form class="facts-controls" label-position="top" @submit.prevent>
      <el-form-item label="选择合成记录" class="facts-field">
        <el-select v-model="recordId">
          <el-option v-for="item in candidate.records" :key="item.id" :value="item.id" :label="`${item.id} · ${item.date}`" />
        </el-select>
      </el-form-item>
      <el-button v-if="!historical" type="primary" :disabled="!record" :loading="loading" @click="extract">
        {{ failure ? '重试事实抽取' : '抽取所选记录事实' }}
      </el-button>
    </el-form>
    <p v-if="historical">历史结果中的人工证据可查阅。</p>
    <el-alert v-if="failure" type="warning" :closable="false" :title="`${factErrors[failure]} 可继续查看下方人工标注和原文。`" />
    <template v-if="record">
      <details class="facts-source">
        <summary>查看所选记录原文</summary>
        <p v-for="(part, index) in record.sections" :key="index"><strong>第 {{ index + 1 }} 段 · {{ part.location }}</strong> · {{ part.text }}</p>
      </details>

      <details class="facts-source" open>
        <summary>人工标注 · {{ reference.length }} 项</summary>
        <p v-if="!reference.length">本记录没有可用于当前规则的事实。</p>
        <div v-for="(fact, index) in reference" :key="index" class="fact-row">
          <b>{{ FACT_FIELDS[fact.field] }} · {{ subjectText(fact) }} · {{ valueText(fact) }}</b>
          <small>{{ record.id }} · {{ record.date }} · 第 {{ fact.section }} 段 · {{ record.sections[fact.section - 1].location }}</small>
          <blockquote>{{ fact.quote }}</blockquote>
        </div>
      </details>

      <section v-if="draft" class="facts-source" aria-label="抽取草稿">
        <h4>抽取草稿 · {{ draft.trace.mode === 'fixture' ? '固定响应' : draft.trace.provider === 'ollama' ? '实时解析 · 本机 Ollama' : '实时解析' }} · {{ draft.facts.length }} 项</h4>
        <p>{{ draft.trace.model }} · {{ draft.trace.promptVersion }} · 请求 {{ draft.trace.requestId }}</p>
        <p v-if="!comparison.length">本次未抽取到支持的事实。</p>
        <div v-for="({ fact, manual, match }, index) in comparison" :key="index" class="fact-row">
          <b>{{ FACT_FIELDS[(fact ?? manual).field] }} · {{ subjectText(fact ?? manual) }}</b>
          <span>抽取 {{ fact ? valueText(fact) : '无' }} · 人工 {{ manual ? valueText(manual) : '无' }} · {{ matches[match] }}</span>
          <small>{{ record.id }} · {{ record.date }} · 第 {{ (fact ?? manual).section }} 段 · {{ record.sections[(fact ?? manual).section - 1].location }}</small>
          <blockquote>{{ (fact ?? manual).quote }}</blockquote>
        </div>
      </section>
    </template>
  </section>
</template>

<style scoped>
.record-facts { margin-top: 16px; padding-top: 16px; border-top: 1px solid var(--ctms-border); }
.record-facts :is(h3, h4) { margin: 0 0 6px; font-size: 14px; }
.record-facts p { margin: 6px 0; color: var(--ctms-text-2); line-height: 1.55; }
.facts-controls { display: flex; flex-wrap: wrap; align-items: end; gap: 8px 12px; margin: 12px 0; }
.facts-field { width: min(100%, 280px); margin-bottom: 0; }
.facts-source { margin-top: 12px; }
.facts-source summary { cursor: pointer; color: var(--ctms-primary); }
.fact-row { display: grid; gap: 3px; padding: 8px 0; border-bottom: 1px solid var(--ctms-border); }
.fact-row small { color: var(--ctms-text-2); }
.fact-row blockquote { margin: 0; padding: 6px 8px; background: #f8fafc; border-left: 2px solid #b7dcff; }
</style>
