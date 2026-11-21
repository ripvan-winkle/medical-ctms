<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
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
      <template #back><PageBackButton @click="isDetail ? list() : close()">{{ isDetail ? '返回查验台账' : '返回试验参与者档案' }}</PageBackButton></template>
    </PageHeader>
    <template v-if="!isDetail">
      <div class="ctms-surface consent-toolbar"><el-input v-model="keyword" clearable placeholder="搜索匿名参与者编号" aria-label="搜索匿名参与者编号" /><el-select v-model="status" clearable placeholder="查验状态" aria-label="查验状态"><el-option v-for="item in statuses" :key="item" :label="item" :value="item" /></el-select><el-button @click="reset">重置</el-button></div>
      <div class="ctms-surface consent-list">
        <el-empty v-if="!rows.length" :description="consentDemoRecords.some(item => item.projectId === projectId) ? '没有符合筛选条件的合成记录' : '当前项目暂无合成演示记录'" />
        <TableScrollRegion v-else label="知情同意版本查验记录">
          <el-table data-ctms-table-id="consent-version-audit" :data="rows" row-key="id" size="small">
            <el-table-column label="项目" min-width="190"><template #default>{{ currentProject?.shortName }} · {{ currentProject?.projectNo }}</template></el-table-column>
            <el-table-column prop="id" label="匿名参与者编号" min-width="155" />
            <el-table-column prop="signed" label="最近已签版本" width="125" />
            <el-table-column label="当前要求版本" min-width="135"><template #default="{ row }">{{ row.required || '待核对' }}</template></el-table-column>
            <el-table-column label="查验状态" min-width="120"><template #default="{ row }">{{ consentReviewStatus(row) }}</template></el-table-column>
            <el-table-column label="操作" width="96"><template #default="{ row }"><el-button link type="primary" :aria-label="`查看 ${row.id} 来源`" @click="open(row)">查看来源</el-button></template></el-table-column>
          </el-table>
        </TableScrollRegion>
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
.consent-scroll { height: 100%; min-height: 0; overflow: auto; }
.consent-toolbar { display: flex; flex-wrap: wrap; gap: var(--space-2); padding: var(--space-4); }
.consent-toolbar :deep(.el-input), .consent-toolbar :deep(.el-select) { width: min(100%, 220px); }
.consent-list { min-width: 0; }
.consent-summary, .consent-source { padding: var(--space-4); overflow-wrap: anywhere; }
.consent-summary h2, .consent-source h2 { font-size: var(--ctms-fs-section-title); line-height: 24px; margin: 0 0 var(--space-2); }
.consent-summary p, .consent-source p { margin: var(--space-2) 0; }
.consent-source strong { color: var(--ctms-text-2); font-size: var(--ctms-fs-aux); }
.consent-missing { color: var(--ctms-warning); }
</style>
