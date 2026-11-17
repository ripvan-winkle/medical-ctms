<script setup>
import DemoScopeBadge from '../../common/DemoScopeBadge.vue'
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useWorkspaceProject } from '../../../composables/useWorkspaceProject.js'
import { consentDemoRecords, consentReviewStatus, consentRecordForProject } from '../../../data/consentVersionDemo.js'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'

const route = useRoute(), router = useRouter()
const { projectId, currentProject } = useWorkspaceProject()
const keyword = ref(''), status = ref('')
const statuses = ['版本一致', '版本不同 · 待核对', '当前要求来源缺失', '有撤回记录 · 待核对']
const rows = computed(() => consentDemoRecords.filter(item => item.projectId === projectId.value && item.id.toLowerCase().includes(keyword.value.trim().toLowerCase()) && (!status.value || consentReviewStatus(item) === status.value)))
const isDetail = computed(() => Object.hasOwn(route.query, 'consentRecord'))
const current = computed(() => consentRecordForProject(projectId.value, route.query.consentRecord))
function open(item) { router.push({ query: { ...route.query, consentRecord: item.id } }) }
function list() { const { consentRecord, ...query } = route.query; router.replace({ query }) }
function close() { const { consent, consentRecord, ...query } = route.query; router.replace({ query }) }
function reset() { keyword.value = ''; status.value = '' }
</script>

<template>
  <div class="consent-scroll"><PageFrame>
    <PageHeader :title="isDetail ? '知情同意版本查验 · 来源' : '知情同意版本查验'">
      <template #description><DemoScopeBadge label="合成案例 · 只读" />合成案例 · 只读版本查验。版本一致仅表示所展示的版本号相同，不代表同意合法有效；撤回登记不代表临床处置结论。</template>
      <template #actions><el-button @click="isDetail ? list() : close()">{{ isDetail ? '返回查验台账' : '返回试验参与者档案' }}</el-button></template>
    </PageHeader>
    <template v-if="!isDetail">
      <div class="ctms-surface consent-toolbar"><el-input v-model="keyword" clearable placeholder="搜索匿名参与者编号" aria-label="搜索匿名参与者编号" /><el-select v-model="status" clearable placeholder="查验状态" aria-label="查验状态"><el-option v-for="item in statuses" :key="item" :label="item" :value="item" /></el-select><el-button @click="reset">重置</el-button></div>
      <div class="ctms-surface consent-list">
        <el-empty v-if="!rows.length" :description="consentDemoRecords.some(item => item.projectId === projectId) ? '没有符合筛选条件的合成记录' : '当前项目暂无合成演示记录'" />
        <table v-else class="consent-table"><thead><tr><th>项目</th><th>匿名参与者编号</th><th>最近已签版本</th><th>当前要求版本</th><th>查验状态</th><th>操作</th></tr></thead><tbody><tr v-for="item in rows" :key="item.id"><td>{{ currentProject?.shortName }}<br><small>{{ currentProject?.projectNo }}</small></td><td>{{ item.id }}</td><td>{{ item.signed }}</td><td>{{ item.required || '待核对' }}</td><td>{{ consentReviewStatus(item) }}</td><td><el-button link type="primary" :aria-label="`查看 ${item.id} 来源`" @click="open(item)">查看来源</el-button></td></tr></tbody></table>
      </div>
    </template>
    <template v-else-if="current">
      <section class="ctms-surface consent-summary"><h2>{{ current.id }} · {{ consentReviewStatus(current) }}</h2><p>项目：{{ currentProject?.name }}（{{ currentProject?.projectNo }}）</p><p>最近已签版本：{{ current.signed }}　·　当前要求版本：{{ current.required || '待核对' }}</p></section>
      <section v-for="entry in [{ title: '签署版本来源', source: current.signedSource }, { title: '当前要求来源', source: current.requiredSource }, ...(current.withdrawalSource ? [{ title: '撤回来源', source: current.withdrawalSource }] : [])]" :key="entry.title" class="ctms-surface consent-source"><h2>{{ entry.title }}</h2><template v-if="entry.source"><strong>合成说明记录</strong><p>编号：{{ entry.source.id }}</p><p>记录日期：{{ entry.source.date }}</p><p>来源类别：{{ entry.source.category }}</p><p>{{ entry.source.description }}</p></template><p v-else class="consent-missing">缺少可核对的项目版本说明，当前要求版本待核对。</p></section>
    </template>
    <el-empty v-else description="记录无法定位：编号无效或不属于当前项目"><el-button @click="list">返回查验台账</el-button></el-empty>
  </PageFrame></div>
</template>

<style scoped>
.consent-scroll { height: 100%; min-height: 0; overflow: auto; }.consent-toolbar { display: flex; flex-wrap: wrap; gap: 10px; padding: 16px; }.consent-toolbar :deep(.el-input),.consent-toolbar :deep(.el-select) { width: 220px; }.consent-list { overflow: auto; }.consent-table { border-collapse: collapse; width: 100%; text-align: left; font-size: 13px; }.consent-table th,.consent-table td { padding: 12px; border-bottom: 1px solid var(--ctms-border); vertical-align: top; }.consent-table th,.consent-table small { color: var(--ctms-text-2); }.consent-summary,.consent-source { padding: 18px; line-height: 1.6; overflow-wrap: anywhere; }.consent-summary h2,.consent-source h2 { font-size: 15px; margin: 0 0 10px; }.consent-summary p,.consent-source p { margin: 6px 0; }.consent-source strong { color: var(--ctms-text-2); font-size: 12px; }.consent-missing { color: var(--el-color-warning-dark-2); }
@media (max-width: 767px) { .consent-toolbar :deep(.el-input),.consent-toolbar :deep(.el-select) { width: 100%; }.consent-table,.consent-table tbody,.consent-table tr,.consent-table td { display: block; }.consent-table thead { display: none; }.consent-table tr { padding: 12px 16px; border-bottom: 1px solid var(--ctms-border); }.consent-table td { padding: 4px 0; border: 0; overflow-wrap: anywhere; }.consent-table td:nth-child(1)::before { content: '项目：'; }.consent-table td:nth-child(2)::before { content: '匿名参与者编号：'; }.consent-table td:nth-child(3)::before { content: '最近已签版本：'; }.consent-table td:nth-child(4)::before { content: '当前要求版本：'; }.consent-table td:nth-child(5)::before { content: '查验状态：'; } }
</style>
