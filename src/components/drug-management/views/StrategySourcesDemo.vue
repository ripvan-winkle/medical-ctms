<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import DemoScopeBadge from '../../common/DemoScopeBadge.vue'
import { strategyDemo, resolveStrategyDemo } from '../../../data/dispensingStrategyDemo.js'
const props = defineProps({ projectNo: { type: String, default: '' } })
const route = useRoute(), router = useRouter()
const isProject = computed(() => !!props.projectNo)
const projectKeys = [...new Set(strategyDemo.map(row => row.projectNo))]
const filter = computed(() => route.query.k15filter)
const hasSelection = computed(() => Object.hasOwn(route.query, 'k15project') || Object.hasOwn(route.query, 'k15spec'))
const paramsValid = computed(() => route.query.detail === 'strategy-demo' && ['k15filter','k15project','k15spec'].every(key => !Object.hasOwn(route.query,key) || (typeof route.query[key] === 'string' && !!route.query[key])) && (!Object.hasOwn(route.query,'k15filter') || (!isProject.value && projectKeys.includes(filter.value))) && (!hasSelection.value || (typeof route.query.k15project === 'string' && typeof route.query.k15spec === 'string')) && (!hasSelection.value || !filter.value || filter.value === route.query.k15project))
const filtered = computed(() => strategyDemo.filter(row => (!isProject.value || row.projectNo === props.projectNo) && (!filter.value || row.projectNo === filter.value)))
const selected = computed(() => paramsValid.value && hasSelection.value ? resolveStrategyDemo(strategyDemo, route.query.k15project, route.query.k15spec, props.projectNo) : null)
function filterProject(id) { const { k15project, k15spec, ...query } = route.query; router.replace({ query: { ...query, k15filter: id || undefined } }) }
function open(row) { router.push({ query: { ...route.query, k15project: row.projectNo, k15spec: row.spec } }) }
function back() {
  let query
  if (hasSelection.value || !paramsValid.value) { const { k15project, k15spec, k15filter, detail, ...rest } = route.query; query = { ...rest, detail:'strategy-demo', ...(!isProject.value && typeof k15filter === 'string' && projectKeys.includes(k15filter) ? { k15filter } : {}) } }
  else { const { detail, k15project, k15spec, k15filter, ...rest } = route.query; query = rest }
  const target = { path: route.path, query }
  if (window.history.state?.back === router.resolve(target).fullPath) router.back()
  else router.replace(target)
}
</script>
<template>
  <div class="strategy-scroll"><PageFrame>
    <PageHeader :title="hasSelection ? '策略来源对照' : '策略来源样例'"><template #description><DemoScopeBadge label="合成样例 · 只读" />独立合成数据，仅比较记录字段；优先级、实际使用版本、生效时间和库存、发放影响均待确认。</template><template #back><PageBackButton @click="back">{{ hasSelection || !paramsValid ? '返回样例列表' : '返回药品页面' }}</PageBackButton></template></PageHeader>
    <el-empty v-if="!paramsValid" description="项目、规格或筛选参数无效，无法定位样例。" />
    <template v-else-if="!hasSelection"><div v-if="!isProject" class="ctms-surface strategy-filter"><span>项目筛选</span><el-button @click="filterProject('')">全部</el-button><el-button v-for="id in projectKeys" :key="id" :type="filter === id ? 'primary' : 'default'" @click="filterProject(id)">{{ id }}</el-button></div><section class="ctms-surface strategy-panel"><p v-if="isProject">当前项目：{{ projectNo }}</p><p>机构和项目各自的样例记录；不代表实际药品策略。</p><el-empty v-if="!filtered.length" description="当前项目没有合成策略样例" /><div v-for="row in filtered" :key="`${row.projectNo}:${row.spec}`" class="strategy-row"><div><strong>{{ row.spec }} · {{ row.name }}</strong><p>项目：{{ row.projectNo }} · 项目记录 {{ row.project.version }}</p></div><el-button type="primary" plain @click="open(row)">查看来源与差异</el-button></div></section></template>
    <el-empty v-else-if="selected?.error" :description="selected.error" />
    <section v-else-if="selected?.row" class="ctms-surface strategy-panel"><h2>{{ selected.row.name }} · {{ selected.row.spec }}</h2><p>项目：{{ selected.row.projectNo }}</p><p>项目记录：{{ selected.row.project.id }} · {{ selected.row.project.version }}</p><p>机构引用编号：{{ selected.row.project.reference }}</p><p v-if="selected.missing" class="strategy-warning">{{ selected.missing }}</p><template v-else><p>机构来源：{{ selected.row.institution.id }} · {{ selected.row.institution.version }}</p><h2>记录字段对照</h2><div v-for="item in selected.differences" :key="item.key" class="strategy-comparison"><strong>{{ item.key }}</strong><span>机构：{{ item.institution }}</span><span>项目：{{ item.project }}</span></div></template><p>以上为静态记录对照；不表示项目覆盖已生效，也不能推断实际使用版本或执行策略。</p></section>
  </PageFrame></div>
</template>
<style scoped>
.strategy-scroll{height:100%;min-height:0;overflow:auto}.strategy-filter,.strategy-panel{padding:16px}.strategy-filter{display:flex;align-items:center;flex-wrap:wrap;gap:8px}.strategy-filter :deep(.el-button){margin:0}.strategy-panel h2{font-size:16px}.strategy-panel p{font-size:13px;color:var(--ctms-text-2);line-height:1.6}.strategy-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 0;border-top:1px solid var(--ctms-border)}.strategy-row p{margin:5px 0}.strategy-comparison{display:grid;grid-template-columns:1fr 2fr 2fr;gap:12px;padding:12px 0;border-bottom:1px solid var(--ctms-border)}.strategy-warning{color:var(--el-color-warning-dark-2)!important}@media(max-width:767px){.strategy-row{align-items:flex-start;flex-direction:column}.strategy-comparison{grid-template-columns:1fr;gap:5px}}
</style>
