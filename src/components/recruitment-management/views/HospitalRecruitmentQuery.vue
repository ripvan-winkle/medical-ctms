<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import DemoScopeBadge from '../../common/DemoScopeBadge.vue'
import HospitalRecruitmentDraft from './HospitalRecruitmentDraft.vue'
import RecruitmentConditionBuilder from './RecruitmentConditionBuilder.vue'
import PrescreenRecordFacts from './PrescreenRecordFacts.vue'
import { PRESCREEN_DATE } from '../../../data/recruitmentPrescreenCases.js'
import { PRESCREEN_CASE_VERSION_V2, prescreenCasesV2 } from '../../../data/recruitmentPrescreenCasesV2.js'
import {
  conditionText, createRecruitmentCondition, recruitmentConditionGroups, recruitmentConditionSignature,
  recruitmentExample, validateRecruitmentConditions
} from '../../../utils/hospitalRecruitmentConditions.js'
import { PRESCREEN_OUTCOMES, runRecruitmentConditions } from '../../../utils/recruitmentPrescreen.js'
import { currentAccount } from '../../../data/platformManagement.js'
import { serverAuth } from '../../../utils/publicAuth.js'
import { prescreenTaskKey, readPrescreenTask, writePrescreenTask } from '../../../utils/hospitalRecruitmentSavedTask.js'
import { queryConditionMatchesExcerpt, queryTraceLabel } from '../../../utils/prescreenQueryDraft.js'

const props = defineProps({ suspended: Boolean })
const route = useRoute()
const router = useRouter()
const caseDetail = computed(() => route.query.detail === 'recruitment-query-case')
const tab = ref('builder')
const adopted = ref(null)
const included = ref([])
const excluded = ref([])
const conditions = computed(() => recruitmentConditionGroups(included.value, excluded.value).map(condition =>
  condition.excerpt && !queryConditionMatchesExcerpt(condition) ? { ...condition, source: 'edited' } : condition))
const error = computed(() => validateRecruitmentConditions(conditions.value))
const signature = computed(() => recruitmentConditionSignature(conditions.value))
const confirmed = ref(null)
const run = computed(() => confirmed.value?.signature === signature.value ? confirmed.value : null)
const queue = ref('met')
const list = ref(null)
const detail = ref(null)
const taskKey = ref('')
const taskStatus = ref('empty')
const taskMessage = ref('')
const taskErrors = {
  empty: '此账号没有已保存任务。',
  invalid: '已保存任务无法读取。请重新确认条件后替换。',
  stale: '保存任务的数据集或规则版本已变化。请重新确认条件后替换。',
  unavailable: '无法使用当前浏览器的保存功能。请登录本机演示账号，或继续直接筛选。'
}
let version = 0
let savedScroll = 0
let savedRecord = ''

const queueLabels = { met: '满足', conflict: '冲突', pending: '待复核' }
const tones = { met: 'success', conflict: 'danger', pending: 'warning' }
const groups = computed(() => Object.keys(queueLabels).map(key => ({
  key, label: queueLabels[key], rows: run.value?.rows.filter(row => row.outcome === key) || []
})))
const visibleRows = computed(() => groups.value.find(group => group.key === queue.value).rows)
const selected = computed(() => caseDetail.value ? run.value?.rows.find(row => row.id === route.query.record) : null)
const selectedClauses = computed(() => conditions.value.map(condition => ({
  condition, clause: selected.value?.clauses.find(clause => clause.conditionId === condition.id)
})).filter(item => item.clause))

watch(signature, () => { confirmed.value = null }, { flush: 'sync' })
watch(caseDetail, async open => {
  await nextTick()
  if (open) {
    const heading = detail.value?.querySelector('h1')
    if (heading) {
      heading.tabIndex = -1
      heading.focus()
    }
  }
  else if (list.value) {
    list.value.scrollTop = savedScroll
    list.value.querySelector(`[data-case-evidence="${savedRecord}"]`)?.focus({ preventScroll: true })
  }
})

function activeTaskStorage() {
  if (serverAuth) return null
  try {
    const storage = window.localStorage
    return currentAccount && storage.getItem('ctms_current_account') === currentAccount ? storage : null
  } catch { return null }
}

function refreshTask(event) {
  if (event.key !== null && event.key !== 'ctms_current_account' && event.key !== taskKey.value) return
  const storage = activeTaskStorage()
  if (storage && taskKey.value) {
    taskStatus.value = readPrescreenTask(storage, taskKey.value).status
    taskMessage.value = ''
    return
  }
  if (taskKey.value) clear()
  taskKey.value = ''
  taskStatus.value = 'unavailable'
  taskMessage.value = ''
}

onMounted(async () => {
  if (serverAuth) return
  window.addEventListener('storage', refreshTask)
  if (!activeTaskStorage()) {
    taskStatus.value = 'unavailable'
    return
  }
  try {
    const key = await prescreenTaskKey(currentAccount)
    const storage = activeTaskStorage()
    if (!storage || !key) {
      taskStatus.value = 'unavailable'
      return
    }
    taskKey.value = key
    taskStatus.value = readPrescreenTask(storage, key).status
  } catch { taskStatus.value = 'unavailable' }
})
onBeforeUnmount(() => {
  if (!serverAuth) window.removeEventListener('storage', refreshTask)
})

function saveTask() {
  if (!run.value) return
  const status = writePrescreenTask(activeTaskStorage(), taskKey.value, {
    conditions: run.value.conditions, queue: queue.value, trace: adopted.value?.trace
  })
  if (status === 'ready') taskStatus.value = status
  taskMessage.value = status === 'ready' ? '已保存到此浏览器。' :
    status === 'invalid' ? '当前条件或来源无法保存。请核对后重新确认。' : taskErrors[status]
}

function openTask() {
  const { status, task } = readPrescreenTask(activeTaskStorage(), taskKey.value)
  taskStatus.value = status
  if (!task) {
    taskMessage.value = taskErrors[status]
    return
  }
  included.value = task.conditions.filter(item => item.zone === 'include')
  excluded.value = task.conditions.filter(item => item.zone === 'exclude')
  tab.value = 'builder'
  adopted.value = task.trace ? { trace: task.trace, restored: true, issues: [] } : null
  confirmed.value = null
  filter()
  queue.value = task.queue
  taskMessage.value = '已恢复保存任务，已按原数据集重新筛选。'
}

function loadExample() {
  const example = recruitmentExample(field => createRecruitmentCondition(field, `example-${field}`, 'example'))
  if (conditions.value.length) return
  included.value = example.included
  excluded.value = example.excluded
}
function applyDraft(items, provenance) {
  included.value = items.filter(item => item.zone === 'include')
  excluded.value = items.filter(item => item.zone === 'exclude')
  adopted.value = provenance
  confirmed.value = null
}
function clear() {
  adopted.value = null
  included.value = []
  excluded.value = []
}
function filter() {
  if (error.value) return
  if (run.value) {
    const current = run.value
    confirmed.value = { ...current, rows: runRecruitmentConditions(prescreenCasesV2, current.conditions) }
    return
  }
  const snapshot = conditions.value
  confirmed.value = {
    version: ++version, signature: signature.value, conditions: snapshot,
    rows: runRecruitmentConditions(prescreenCasesV2, snapshot)
  }
  queue.value = 'met'
}
function openCase(id) {
  savedScroll = list.value?.scrollTop ?? 0
  savedRecord = id
  return router.push({ path: '/recruitment', query: { detail: 'recruitment-query-case', record: id } })
}
function closeCase() {
  const destination = { path: '/recruitment' }
  if (globalThis.window?.history?.state?.back === router.resolve(destination).fullPath) router.back()
  else router.replace(destination)
}
function primaryReason(row) {
  return (row.clauses.find(clause => clause.outcome === row.outcome) || row.clauses[0]).reason
}
</script>

<template>
  <div class="hospital-query">
    <div v-show="!caseDetail" ref="list" class="query-scroll">
      <PageFrame kind="workspace" class="query-frame">
        <PageHeader title="智能招募">
          <template #description><DemoScopeBadge label="合成病例" /> {{ prescreenCasesV2.length }} 例 · 预筛日 {{ PRESCREEN_DATE }} · 仅供研究者复核演示</template>
          <template #actions>
            <el-button @click="router.push({ query: { detail: 'recruitment-prescreen' } })">固定预筛演示</el-button>
            <el-button @click="router.push({ query: { detail: 'recruitment-evidence-demo' } })">预筛证据演示</el-button>
          </template>
        </PageHeader>

        <section v-if="!serverAuth" class="query-section" aria-labelledby="prescreen-saved-task">
          <div class="query-heading">
            <div>
              <h2 id="prescreen-saved-task">本机演示任务</h2>
              <p>按演示账号在此浏览器保存一份已确认条件。打开会替换当前条件，并按原合成数据集重算。</p>
            </div>
            <div v-if="taskKey" class="query-actions">
              <el-button :disabled="!run" @click="saveTask">{{ taskStatus === 'ready' ? '更新已保存任务' : '保存已确认任务' }}</el-button>
              <el-button :disabled="taskStatus !== 'ready'" @click="openTask">打开已保存任务</el-button>
            </div>
          </div>
          <p v-if="taskMessage || (taskStatus !== 'ready' && taskStatus !== 'empty')" class="task-status" role="status">
            {{ taskMessage || taskErrors[taskStatus] }}
          </p>
        </section>
        <section class="query-section">
          <el-tabs v-model="tab" aria-label="筛选条件录入方式">
            <el-tab-pane label="条件编排" name="builder">
              <div class="query-actions builder-actions">
                <el-button v-if="!conditions.length" @click="loadExample">载入四条件示例</el-button>
                <el-button v-else @click="clear">清空条件</el-button>
              </div>
              <RecruitmentConditionBuilder v-model:included="included" v-model:excluded="excluded" />
            </el-tab-pane>
            <el-tab-pane label="AI 自然语言筛选" name="ai">
              <HospitalRecruitmentDraft :conditions="conditions" :suspended="props.suspended || caseDetail"
                @apply="applyDraft" @manual="tab = 'builder'" />
            </el-tab-pane>
          </el-tabs>
          <section v-if="tab === 'ai' && conditions.length" class="shared-query" aria-label="当前筛选草稿">
            <h3>当前筛选草稿</h3>
            <ul>
              <li v-for="condition in conditions" :key="condition.id">
                {{ condition.zone === 'include' ? '纳入' : '排除' }} · {{ conditionText(condition) }}
                <small v-if="condition.source === 'edited'"> · 人工编辑</small>
              </li>
            </ul>
          </section>
          <details v-if="adopted && conditions.some(condition => condition.excerpt)" class="query-origin">
            <summary>查看当前草稿的解析来源</summary>
            <p>{{ queryTraceLabel(adopted.trace) }} · 请求 {{ adopted.trace.requestId }}</p>
            <p v-if="adopted.restored">保存任务仅保留已采用条件的原句片段。</p>
            <blockquote v-else>{{ adopted.original }}</blockquote>
            <p v-for="condition in conditions.filter(item => item.excerpt)" :key="condition.id">
              {{ conditionText(condition) }} · 「{{ condition.excerpt.quote }}」{{ condition.source === 'edited' ? ' · 已人工编辑' : '' }}
            </p>
            <p v-if="adopted.issues.length">未纳入的待澄清片段 {{ adopted.issues.map(item => `「${item.quote}」`).join('、') }}</p>
          </details>
          <div class="query-submit">
            <el-button type="primary" :disabled="!!error" @click="filter">{{ run ? '同版重跑' : '确认并筛选' }}</el-button>
            <span role="status" :class="{ 'query-error': error && conditions.length }">
              {{ error || (run ? `条件 v${run.version} 已确认 · ${PRESCREEN_CASE_VERSION_V2}` : '条件待确认。') }}
            </span>
          </div>
        </section>

        <section v-if="run" class="query-section" aria-labelledby="query-results">
          <div class="query-heading">
            <div><h2 id="query-results">预筛结果</h2><p>共 {{ run.rows.length }} 例 · 结论限于本次预筛</p></div>
          </div>
          <div class="query-actions query-queues" role="group" aria-label="结果队列">
            <el-button v-for="group in groups" :key="group.key" :data-queue="group.key"
              :type="queue === group.key ? 'primary' : 'default'" :aria-pressed="queue === group.key" @click="queue = group.key">
              {{ group.label }} {{ group.rows.length }}
            </el-button>
          </div>
          <ul v-if="visibleRows.length" class="query-results" :aria-label="queueLabels[queue] + '病例'">
            <li v-for="row in visibleRows" :key="row.id" class="query-result">
              <strong>{{ row.id }}</strong><span>{{ primaryReason(row) }}</span>
              <el-button link type="primary" :data-case-evidence="row.id" :aria-label="`查看 ${row.id} 依据`" @click="openCase(row.id)">查看依据</el-button>
            </li>
          </ul>
          <el-empty v-else :image-size="56" description="当前队列无病例" />
        </section>
      </PageFrame>
    </div>

    <div v-if="caseDetail" ref="detail" class="query-scroll">
      <PageFrame kind="workspace" class="query-frame">
        <PageHeader :title="selected ? `${selected.id} 证据核对` : '病例证据'">
          <template #description v-if="selected"><el-tag :type="tones[selected.outcome]" effect="plain">{{ PRESCREEN_OUTCOMES[selected.outcome] }}</el-tag> 条件 v{{ run.version }} · {{ PRESCREEN_CASE_VERSION_V2 }}</template>
          <template #actions><el-button @click="closeCase">返回筛选结果</el-button></template>
        </PageHeader>
        <el-empty v-if="!selected" description="本次筛选未找到该病例，请返回并重新筛选。" />
        <section v-else class="query-section evidence-panel">
          <h2>条件依据</h2>
          <div v-for="{ condition, clause } in selectedClauses" :key="condition.id" class="query-clause">
            <h3><span>{{ condition.zone === 'include' ? '纳入' : '排除' }} · {{ conditionText(condition) }}</span>
              <el-tag size="small" :type="tones[clause.outcome]" effect="plain">{{ queueLabels[clause.outcome] }}</el-tag></h3>
            <p>{{ clause.reason }}</p>
            <blockquote v-for="(source, index) in clause.evidence" :key="index">
              <small>{{ source.id }} · {{ source.date }} · {{ source.location }} · {{ source.subject === 'family' ? '亲属' : '本人' }}</small>
              <p>{{ source.text }}</p>
            </blockquote>
          </div>
          <details>
            <summary>查看病例原文</summary>
            <section v-for="record in selected.records" :key="record.id">
              <h3>{{ record.id }} · {{ record.date }}</h3>
              <p v-for="(part, index) in record.sections" :key="index"><strong>{{ part.location }}</strong> · {{ part.text }}</p>
            </section>
          </details>
          <PrescreenRecordFacts :key="selected.id" :candidate="selected" :version="PRESCREEN_CASE_VERSION_V2" />
        </section>
      </PageFrame>
    </div>
  </div>
</template>

<style scoped>
.hospital-query, .query-scroll { height: 100%; min-height: 0; }
.query-scroll { overflow: auto; }
.query-frame { max-width: 1320px; height: auto; }
.query-section { background: var(--ctms-surface, #fff); border: 1px solid var(--ctms-border); border-radius: var(--ctms-radius, 8px); padding: 16px; min-width: 0; }
.query-heading, .query-submit { display: flex; align-items: center; flex-wrap: wrap; gap: 8px 12px; }
.query-heading { justify-content: space-between; margin-bottom: 12px; }
.query-heading h2, .evidence-panel h2 { margin: 0; font-size: var(--ctms-fs-section-title); }
.query-heading p, .query-submit span, .task-status { margin: 4px 0 0; color: var(--ctms-text-2); }
.builder-actions { justify-content: flex-end; margin-bottom: 10px; }
.shared-query { margin-top: 16px; padding-top: 10px; border-top: 1px solid var(--ctms-border); }
.shared-query h3 { margin: 0; font-size: var(--ctms-fs-body); }
.shared-query ul { margin: 6px 0 0; padding-left: 20px; }
.query-origin { margin-top: 14px; overflow-wrap: anywhere; }
.query-origin p { margin: 5px 0; color: var(--ctms-text-2); }
.query-origin summary { cursor: pointer; }
.query-origin blockquote { margin: 6px 0; padding-left: 10px; border-left: 2px solid var(--ctms-border); }
.query-submit { margin-top: 14px; }
.query-submit span.query-error { color: var(--el-color-danger-dark-2); }
.query-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.query-actions :deep(.el-button) { margin: 0; }
.query-results { list-style: none; padding: 0; margin: 10px 0 0; }
.query-result { display: grid; grid-template-columns: minmax(90px, .35fr) minmax(0, 1fr) auto; gap: 10px; align-items: center; border-top: 1px solid var(--ctms-border); padding: 11px 0; }
.query-result span, .evidence-panel p { color: var(--ctms-text-2); overflow-wrap: anywhere; }
.query-clause { margin: 12px 0; padding: 12px 0; border-top: 1px solid var(--ctms-border); }
.query-clause h3 { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; font-size: var(--ctms-fs-body); margin: 0 0 8px; }
.query-clause p, .evidence-panel details p { margin: 6px 0; }
.query-clause blockquote { margin: 8px 0 0; padding: 8px 12px; border-left: 2px solid var(--ctms-border); }
.query-clause small { color: var(--ctms-text-2); }
.evidence-panel details { padding-top: 8px; }
.evidence-panel summary { cursor: pointer; font-weight: 600; }
@media (max-width: 767px) {
  .query-section { padding: 12px; }
  .query-result { grid-template-columns: minmax(0, 1fr) auto; gap: 4px 10px; }
  .query-result > span { grid-row: 2; grid-column: 1 / -1; }
}
</style>
