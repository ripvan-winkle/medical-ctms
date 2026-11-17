<script setup>
import DemoScopeBadge from '../components/common/DemoScopeBadge.vue'
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageFrame from '../components/common/PageFrame.vue'
import PageHeader from '../components/common/PageHeader.vue'
import { projectRows } from '../data/projectManagement.js'
import { archiveDemoBatches, completeness, archiveBatchForProject } from '../data/archiveCompletenessDemo.js'
const route = useRoute(), router = useRouter()
const projectFilter = computed(() => typeof route.query.project === 'string' ? route.query.project : '')
const centerFilter = computed(() => typeof route.query.center === 'string' ? route.query.center : '')
const isDetail = computed(() => Object.hasOwn(route.query, 'batch') || Object.hasOwn(route.query, 'scope'))
const selected = computed(() => archiveBatchForProject(route.query.scope, route.query.batch))
const rows = computed(() => archiveDemoBatches.filter(b => (!projectFilter.value || b.projectId === projectFilter.value) && (!centerFilter.value || b.center === centerFilter.value)))
const projectOf = id => projectRows.find(p => String(p.id) === id)
function filter(key, value) { router.replace({ query: { ...route.query, [key]: value || undefined } }) }
function reset() { router.replace({ query: {} }) }
function open(batch) { router.push({ query: { ...route.query, scope: batch.projectId, batch: batch.id } }) }
function back() { const { scope, batch, ...query } = route.query; router.replace({ query }) }
</script>
<template>
  <div class="archive-demo-scroll"><PageFrame>
    <PageHeader :title="isDetail ? '归档材料查验 · 清单来源' : '归档材料查验'">
      <template #description><DemoScopeBadge label="固定清单 · 只读" />合成清单 · 只读材料查验。材料齐备仅表示适用必需项均有合成记录，不代表正式归档验收结论。</template>
      <template v-if="isDetail" #actions><el-button @click="back">返回查验列表</el-button></template>
    </PageHeader>
    <template v-if="!isDetail">
      <div class="ctms-surface archive-filters"><el-select :model-value="projectFilter" aria-label="项目筛选" placeholder="全部项目" clearable @update:model-value="filter('project', $event)"><el-option v-for="id in ['1','3']" :key="id" :label="projectOf(id)?.shortName" :value="id" /></el-select><el-select :model-value="centerFilter" aria-label="中心筛选" placeholder="全部中心" clearable @update:model-value="filter('center', $event)"><el-option v-for="center in ['演示中心 A','演示中心 B']" :key="center" :label="center" :value="center" /></el-select><el-button @click="reset">重置</el-button></div>
      <div class="ctms-surface archive-list"><el-empty v-if="!rows.length" description="没有符合筛选条件的合成批次" /><table v-else class="archive-table"><thead><tr><th>项目</th><th>中心</th><th>批次</th><th>必需项完成数</th><th>完整率</th><th>状态</th><th>操作</th></tr></thead><tbody><tr v-for="row in rows" :key="row.id"><td>{{ projectOf(row.projectId)?.shortName }}<br><small>{{ projectOf(row.projectId)?.projectNo }}</small></td><td>{{ row.center }}</td><td>{{ row.id }}</td><td>{{ completeness(row).count }}</td><td>{{ completeness(row).rate }}</td><td>{{ completeness(row).status }}</td><td><el-button link type="primary" :aria-label="`查看 ${row.id} 清单`" @click="open(row)">查看清单</el-button></td></tr></tbody></table></div>
    </template>
    <template v-else-if="selected">
      <section class="ctms-surface archive-panel"><h2>{{ selected.id }} · {{ completeness(selected).status }}</h2><p>项目：{{ projectOf(selected.projectId)?.name }}（{{ projectOf(selected.projectId)?.projectNo }}）</p><p>中心：{{ selected.center }}　·　合成清单来源：{{ selected.source }}　·　版本：{{ selected.version || '待核对' }}</p><p>必需项完成数：{{ completeness(selected).count }}　·　完整率：{{ completeness(selected).rate }}</p><p>口径：已提供的必需项 ÷ 适用必需项；可选和不适用项不计入。</p></section>
      <section class="ctms-surface archive-panel"><h2>合成清单逐项结果</h2><p v-if="!selected.items" class="archive-warning">缺少可核对的清单快照，请核对来源 {{ selected.source }}。</p><table v-else class="archive-items"><thead><tr><th>材料</th><th>适用性</th><th>状态</th><th>合成记录编号</th></tr></thead><tbody><tr v-for="item in selected.items" :key="item.name"><td>{{ item.name }}</td><td>{{ item.kind }}</td><td>{{ item.kind === '不适用' ? '不适用' : item.record ? '已提供' : '缺失' }}</td><td>{{ item.record || '—' }}</td></tr></tbody></table></section>
    </template>
    <el-empty v-else description="批次无法定位：编号无效或不属于所指项目"><el-button @click="back">返回查验列表</el-button></el-empty>
  </PageFrame></div>
</template>
<style scoped>
.archive-demo-scroll { height:100%; min-height:0; overflow:auto; }.archive-filters { display:flex; flex-wrap:wrap; gap:10px; padding:16px; }.archive-filters :deep(.el-select) { width:220px; }.archive-list { overflow:auto; }.archive-table,.archive-items { width:100%; border-collapse:collapse; text-align:left; font-size:13px; }.archive-table th,.archive-table td,.archive-items th,.archive-items td { padding:12px; border-bottom:1px solid var(--ctms-border); vertical-align:top; }.archive-table th,.archive-items th,.archive-table small { color:var(--ctms-text-2); }.archive-panel { padding:18px; line-height:1.6; overflow-wrap:anywhere; }.archive-panel h2 { margin:0 0 10px; font-size:15px; }.archive-panel p { margin:6px 0; }.archive-warning { color:var(--el-color-warning-dark-2); }
@media(max-width:767px) { .archive-filters :deep(.el-select) { width:100%; }.archive-table,.archive-table tbody,.archive-table tr,.archive-table td,.archive-items,.archive-items tbody,.archive-items tr,.archive-items td { display:block; }.archive-table thead,.archive-items thead { display:none; }.archive-table tr,.archive-items tr { padding:12px 16px; border-bottom:1px solid var(--ctms-border); }.archive-table td,.archive-items td { padding:4px 0; border:0; overflow-wrap:anywhere; }.archive-table td:nth-child(1)::before { content:'项目：'; }.archive-table td:nth-child(2)::before { content:'中心：'; }.archive-table td:nth-child(3)::before { content:'批次：'; }.archive-table td:nth-child(4)::before { content:'必需项完成数：'; }.archive-table td:nth-child(5)::before { content:'完整率：'; }.archive-table td:nth-child(6)::before { content:'状态：'; }.archive-items td:nth-child(1)::before { content:'材料：'; }.archive-items td:nth-child(2)::before { content:'适用性：'; }.archive-items td:nth-child(3)::before { content:'状态：'; }.archive-items td:nth-child(4)::before { content:'合成记录编号：'; } }
</style>
