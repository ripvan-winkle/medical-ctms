<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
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
function update(patch) { router.replace({ query: { ...route.query, ...patch } }) }
function selectProject(value) { update({ d9project: project.value === value ? undefined : value }) }
function selectKind(value) { update({ d9kind: kind.value === value ? undefined : value }) }
function reset() { const { d9project,d9kind,d9scope,d9batch,...query } = route.query; router.replace({ query }) }
function open(item) { router.push({ query: { ...route.query, d9scope:item.projectNo, d9batch:item.batch } }) }
function back() { const { d9scope,d9batch,...query } = route.query; const dest=router.resolve({path:route.path,query}).fullPath; if(window.history.state?.back === dest) router.back(); else router.replace({query}) }
</script>
<template>
  <div class="warning-demo-scroll"><PageFrame>
    <PageHeader :title="detail ? '库存预警 · 合成来源' : '库存预警总览'"><template #description><DemoScopeBadge label="合成批次 · 只读" />固定样本，不连接实际库存；仅演示材料状态，不提供用药或处置建议。</template><template v-if="detail" #actions><el-button @click="back">返回预警列表</el-button></template></PageHeader>
    <template v-if="!detail">
      <el-alert :title="`固定演示日 ${DEMO_TODAY} · 近效期为当天至未来 ${DEMO_EXPIRY_DAYS} 天（含）· 已过期单列；低库存为可用量严格小于下限。`" type="info" :closable="false" show-icon />
      <section class="ctms-surface warning-panel"><h2>按项目筛选</h2><div class="warning-buttons"><el-button v-for="[id,name] in projects" :key="id" :type="project === id ? 'primary' : 'default'" :aria-pressed="project === id" @click="selectProject(id)">{{ id }} · {{ name }}（{{ warningDemoBatches.filter(b => b.projectNo === id && matchesWarning(b,kind)).length }}）</el-button><el-button @click="reset">重置筛选</el-button></div></section>
      <div class="warning-cards"><button v-for="item in kinds" :key="item.key" type="button" :class="{active:kind === item.key}" :aria-pressed="kind === item.key" @click="selectKind(item.key)"><span>{{ item.label }}</span><strong>{{ projectRows.filter(b => matchesWarning(b,item.key)).length }}</strong><small>批次 · 可与其他状态重叠</small></button></div>
      <section class="ctms-surface warning-panel"><h2>当前结果 · {{ rows.length }} 批次</h2><p>项目：{{ project || '全部' }} · 状态：{{ kinds.find(k => k.key === kind)?.label || '全部' }}。数量按单位分别汇总，缺失不计入合计。</p><p v-for="t in totals" :key="t.unit">{{ t.unit }}：可用 {{ t.available.value }}（{{ t.available.unknown }} 批未知） · 隔离 {{ t.isolated.value }}（{{ t.isolated.unknown }} 批未知）</p><el-empty v-if="!validParams" description="筛选参数无效，无法展示批次" /><el-empty v-else-if="!rows.length" description="没有符合条件的合成批次" />
        <table v-else class="warning-table"><thead><tr><th>项目／批次</th><th>药品</th><th>可用／隔离</th><th>低库存</th><th>效期状态</th><th>来源</th></tr></thead><tbody><tr v-for="item in rows" :key="`${item.projectNo}:${item.batch}`"><td>{{ item.projectNo }}<br>{{ item.batch }}</td><td>{{ item.drug }}</td><td>{{ format(item.available) }} / {{ format(item.isolated) }} {{ item.unit }}</td><td>{{ warningState(item).low }}</td><td>{{ warningState(item).date }}</td><td><el-button link type="primary" :aria-label="`查看 ${item.projectNo} ${item.batch} 来源`" @click="open(item)">查看来源</el-button></td></tr></tbody></table>
      </section>
    </template>
    <section v-else-if="selected" class="ctms-surface warning-panel"><h2>{{ selected.batch }} · 合成来源</h2><p>项目：{{ selected.projectNo }} · {{ selected.projectName }}</p><p>药品：{{ selected.drug }} · 单位：{{ selected.unit }}</p><p>可用：{{ format(selected.available) }} · 隔离：{{ format(selected.isolated) }} · 库存下限：{{ format(selected.minStock) }}</p><p>有效期：{{ format(selected.expires) }} · 固定演示日：{{ DEMO_TODAY }} · 近效期阈值：{{ DEMO_EXPIRY_DAYS }} 天</p><p>低库存：{{ warningState(selected).low }} · 效期：{{ warningState(selected).date }}<template v-if="warningState(selected).days !== null">（距演示日 {{ warningState(selected).days }} 天）</template></p><p v-if="typeof selected.source === 'string' && selected.source.trim()">合成库存来源编号：{{ selected.source }}</p><p v-else class="warning-missing">来源缺失，状态待核对；不能据此判断实际库存。</p></section>
    <el-empty v-else description="批次无法定位：编号、项目或筛选范围无效"><el-button @click="back">返回预警列表</el-button></el-empty>
  </PageFrame></div>
</template>
<style scoped>
.warning-demo-scroll{height:100%;min-height:0;overflow:auto}.warning-panel{padding:18px;min-width:0;overflow:auto;overflow-wrap:anywhere}.warning-panel h2{font-size:16px;margin:0 0 10px}.warning-panel p{font-size:13px;line-height:1.6;color:var(--ctms-text-2)}.warning-buttons{display:flex;flex-wrap:wrap;gap:8px}.warning-buttons :deep(.el-button){margin:0;white-space:normal;height:auto;min-height:32px}.warning-cards{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}.warning-cards button{display:flex;flex-direction:column;align-items:flex-start;gap:6px;padding:14px;background:#fff;border:1px solid var(--ctms-border);border-radius:8px;cursor:pointer;color:var(--ctms-text)}.warning-cards button.active{border-color:var(--ctms-primary);background:var(--ctms-primary-light)}.warning-cards button:focus-visible{outline:2px solid var(--ctms-primary)}.warning-cards strong{font-size:22px}.warning-cards small{color:var(--ctms-text-2)}.warning-table{border-collapse:collapse;text-align:left;font-size:13px;width:100%}.warning-table th,.warning-table td{padding:10px;border-bottom:1px solid var(--ctms-border);vertical-align:top}.warning-table th{color:var(--ctms-text-2)}.warning-missing{color:var(--el-color-warning-dark-2)!important}@media(max-width:767px){.warning-cards{grid-template-columns:repeat(2,minmax(0,1fr))}.warning-table,.warning-table tbody,.warning-table tr,.warning-table td{display:block}.warning-table thead{display:none}.warning-table tr{padding:10px 0;border-bottom:1px solid var(--ctms-border)}.warning-table td{padding:4px 0;border:0;overflow-wrap:anywhere}.warning-table td:nth-child(1)::before{content:'项目／批次：'}.warning-table td:nth-child(2)::before{content:'药品：'}.warning-table td:nth-child(3)::before{content:'可用／隔离：'}.warning-table td:nth-child(4)::before{content:'低库存：'}.warning-table td:nth-child(5)::before{content:'效期状态：'}}
</style>
