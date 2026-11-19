<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import DemoScopeBadge from '../../common/DemoScopeBadge.vue'
import { DEMO_TODAY, DEMO_EXPIRY_DAYS, warningDemoBatches, warningState, matchesWarning, findWarningBatch, totalsByUnit } from '../../../data/hospitalInventoryWarningDemo.js'
const route = useRoute(), router = useRouter()
const kinds = [{key:'low',label:'低库存'}, {key:'near',label:'近效期'}, {key:'expired',label:'已过期'}, {key:'unknown',label:'待核对'}]
const projects = [...new Map(warningDemoBatches.map(b => [b.projectNo,b.projectName])).entries()]
const validParams = computed(() => ['d9project','d9kind','d9scope','d9batch'].every(k => !Object.hasOwn(route.query,k) || typeof route.query[k] === 'string') && (!route.query.d9project || projects.some(([id]) => id === route.query.d9project)) && (!route.query.d9kind || kinds.some(k => k.key === route.query.d9kind)))
const project = computed(() => typeof route.query.d9project === 'string' ? route.query.d9project : '')
const kind = computed(() => typeof route.query.d9kind === 'string' ? route.query.d9kind : '')
const detail = computed(() => Object.hasOwn(route.query,'d9scope') || Object.hasOwn(route.query,'d9batch'))
const projectRows = computed(() => validParams.value ? warningDemoBatches.filter(b => !project.value || b.projectNo === project.value) : [])
const rows = computed(() => projectRows.value.filter(b => matchesWarning(b,kind.value)))
const selected = computed(() => {
  if (!validParams.value) return null
  const row = findWarningBatch(route.query.d9scope, route.query.d9batch)
  return row && rows.value.includes(row) ? row : null
})
const totals = computed(() => totalsByUnit(rows.value))
const format = v => v == null ? '待核对' : v
const batchKey = row => `${row.projectNo}:${row.batch}`
function update(patch) { router.replace({ query: { ...route.query, ...patch } }) }
function selectProject(value) { update({ d9project: project.value === value ? undefined : value }) }
function selectKind(value) { update({ d9kind: kind.value === value ? undefined : value }) }
function reset() { const { d9project,d9kind,d9scope,d9batch,...query } = route.query; router.replace({ query }) }
function open(item) { router.push({ query: { ...route.query, d9scope:item.projectNo, d9batch:item.batch } }) }
function back() { const { d9scope,d9batch,...query } = route.query; const dest=router.resolve({path:route.path,query}).fullPath; if(window.history.state?.back === dest) router.back(); else router.replace({query}) }
</script>
<template>
  <div class="warning-demo-scroll"><PageFrame>
    <PageHeader :title="detail ? '库存预警 · 合成来源' : '库存预警总览'">
      <template #description>
        <DemoScopeBadge label="合成批次 · 只读" />固定样本，不连接实际库存；仅演示材料状态，不提供用药或处置建议。
      </template>
      <template #actions>
        <template v-if="detail"><el-button @click="back">返回预警列表</el-button></template>
        <slot name="actions" />
      </template>
    </PageHeader>
    <template v-if="!detail">
      <el-alert :title="`固定演示日 ${DEMO_TODAY} · 近效期为当天至未来 ${DEMO_EXPIRY_DAYS} 天（含）· 已过期单列；低库存为可用量严格小于下限。`" type="info" :closable="false" show-icon />
      <section class="ctms-surface warning-panel"><h2>按项目筛选</h2><div class="warning-buttons"><el-button v-for="[id,name] in projects" :key="id" :type="project === id ? 'primary' : 'default'" :aria-pressed="project === id" @click="selectProject(id)">{{ id }} · {{ name }}（{{ warningDemoBatches.filter(b => b.projectNo === id && matchesWarning(b,kind)).length }}）</el-button><el-button @click="reset">重置筛选</el-button></div></section>
      <div class="warning-cards">
        <el-button v-for="item in kinds" :key="item.key" :type="kind === item.key ? 'primary' : 'default'" :aria-pressed="kind === item.key" @click="selectKind(item.key)">
          <span>{{ item.label }}</span>
          <strong>{{ projectRows.filter(b => matchesWarning(b,item.key)).length }}</strong>
          <small>批次 · 可与其他状态重叠</small>
        </el-button>
      </div>
      <section class="ctms-surface warning-panel">
        <h2>当前结果 · {{ rows.length }} 批次</h2>
        <p>项目：{{ project || '全部' }} · 状态：{{ kinds.find(k => k.key === kind)?.label || '全部' }}。数量按单位分别汇总，缺失不计入合计。</p>
        <p v-for="t in totals" :key="t.unit">{{ t.unit }}：可用 {{ t.available.value }}（{{ t.available.unknown }} 批未知） · 隔离 {{ t.isolated.value }}（{{ t.isolated.unknown }} 批未知）</p>
        <el-empty v-if="!validParams" description="筛选参数无效，无法展示批次" />
        <el-empty v-else-if="!rows.length" description="没有符合条件的合成批次" />
        <TableScrollRegion v-else label="库存预警批次表">
          <el-table data-ctms-table-id="hospital-warning-demo-batches" :data="rows" :row-key="batchKey" border stripe size="small">
            <el-table-column label="项目／批次" min-width="180">
              <template #default="{ row }">{{ row.projectNo }}<br>{{ row.batch }}</template>
            </el-table-column>
            <el-table-column prop="drug" label="药品" min-width="140" />
            <el-table-column label="可用／隔离" min-width="145" align="right">
              <template #default="{ row }">{{ format(row.available) }} / {{ format(row.isolated) }} {{ row.unit }}</template>
            </el-table-column>
            <el-table-column label="低库存" min-width="100">
              <template #default="{ row }">{{ warningState(row).low }}</template>
            </el-table-column>
            <el-table-column label="效期状态" min-width="100">
              <template #default="{ row }">{{ warningState(row).date }}</template>
            </el-table-column>
            <el-table-column label="来源" width="108">
              <template #default="{ row }">
                <el-button link type="primary" :aria-label="`查看 ${row.projectNo} ${row.batch} 来源`" @click="open(row)">查看来源</el-button>
              </template>
            </el-table-column>
          </el-table>
        </TableScrollRegion>
      </section>
    </template>
    <section v-else-if="selected" class="ctms-surface warning-panel"><h2>{{ selected.batch }} · 合成来源</h2><p>项目：{{ selected.projectNo }} · {{ selected.projectName }}</p><p>药品：{{ selected.drug }} · 单位：{{ selected.unit }}</p><p>可用：{{ format(selected.available) }} · 隔离：{{ format(selected.isolated) }} · 库存下限：{{ format(selected.minStock) }}</p><p>有效期：{{ format(selected.expires) }} · 固定演示日：{{ DEMO_TODAY }} · 近效期阈值：{{ DEMO_EXPIRY_DAYS }} 天</p><p>低库存：{{ warningState(selected).low }} · 效期：{{ warningState(selected).date }}<template v-if="warningState(selected).days !== null">（距演示日 {{ warningState(selected).days }} 天）</template></p><p v-if="typeof selected.source === 'string' && selected.source.trim()">合成库存来源编号：{{ selected.source }}</p><p v-else class="warning-missing">来源缺失，状态待核对；不能据此判断实际库存。</p></section>
    <el-empty v-else description="批次无法定位：编号、项目或筛选范围无效"><el-button @click="back">返回预警列表</el-button></el-empty>
  </PageFrame></div>
</template>
<style scoped>
.warning-demo-scroll { height: 100%; min-height: 0; overflow: auto; }
.warning-panel { padding: var(--space-4); min-width: 0; overflow-wrap: anywhere; }
.warning-panel h2 { font-size: 16px; margin: 0 0 var(--space-2); }
.warning-panel p { font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); color: var(--ctms-text-2); }
.warning-buttons, .warning-cards { --ctms-control-h: auto; }
.warning-buttons { display: flex; flex-wrap: wrap; gap: var(--space-2); }
.warning-buttons :deep(.el-button) { margin: 0; white-space: normal; min-height: 32px; }
.warning-cards { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--space-2); }
.warning-cards :deep(.el-button) { justify-content: flex-start; min-width: 0; margin: 0; padding: var(--space-3); }
.warning-cards :deep(.el-button > span) { display: flex; flex-direction: column; align-items: flex-start; gap: var(--space-2); line-height: 1.35; white-space: normal; text-align: left; }
.warning-cards strong { font-size: var(--ctms-fs-page-title); }
.warning-cards small { color: inherit; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.warning-missing { color: var(--el-color-warning-dark-2); }
@media (max-width: 767px) {
  .warning-cards { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .warning-panel { padding: var(--space-3); }
}
</style>
