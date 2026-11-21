<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import DemoScopeBadge from '../../common/DemoScopeBadge.vue'
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useWorkspaceProject } from '../../../composables/useWorkspaceProject.js'
import { evidenceCases, evidenceCase, sourcesForCase, evidenceSource, linkedVisit } from '../../../data/participantEvidenceDemo.js'
import { sameEvidenceLocation } from '../../../utils/evidenceHistory.js'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
const route = useRoute(), router = useRouter(), { projectNo, currentProject } = useWorkspaceProject()
const keyword = computed({ get: () => typeof route.query.evidenceQ === 'string' ? route.query.evidenceQ : '', set: value => update({ evidenceQ: value || undefined }) })
const hasCase = computed(() => Object.hasOwn(route.query, 'evidenceCase'))
const hasSource = computed(() => Object.hasOwn(route.query, 'evidenceSource') || Object.hasOwn(route.query, 'evidenceType'))
const current = computed(() => evidenceCase(projectNo.value, route.query.evidenceCase))
const source = computed(() => evidenceSource(projectNo.value, route.query.evidenceCase, route.query.evidenceType, route.query.evidenceSource))
const visitLink = computed(() => source.value?.type === 'drug' ? linkedVisit(projectNo.value, route.query.evidenceCase, source.value.id) : null)
const returnDrug = computed(() => {
  const id = route.query.evidenceFromDrug
  const state = globalThis.window?.history?.state?.ctmsEvidenceDrug
  if (typeof id !== 'string' || !state || state.projectNo !== projectNo.value || state.subjectNo !== route.query.evidenceCase || state.drugId !== id || state.visitId !== route.query.evidenceSource || route.query.evidenceType !== 'visit') return null
  const link = linkedVisit(projectNo.value, route.query.evidenceCase, id)
  return link && link.visit === source.value ? link.drug : null
})
const cases = computed(() => evidenceCases.filter(c => c.projectNo === projectNo.value && c.subjectNo.toLowerCase().includes(keyword.value.trim().toLowerCase())))
const sections = [{ type:'visit', label:'访视', empty:'暂无可核对的参与者访视记录' }, { type:'drug', label:'药品流转', empty:'暂无可核对的参与者流转记录' }, { type:'safety', label:'安全事项', empty:'暂无可核对的安全事项关联' }]
function update(patch, push = false) { router[push ? 'push' : 'replace']({ query: { ...route.query, ...patch } }) }
function openCase(item) { update({ evidenceCase: item.subjectNo }, true) }
function openSource(item) { update({ evidenceType: item.type, evidenceSource: item.id, evidenceFromDrug: undefined }, true) }
function openLinkedVisit() {
  const link = visitLink.value
  if (!link) return
  router.push({ query: { ...route.query, evidenceType: 'visit', evidenceSource: link.visit.id, evidenceFromDrug: link.drug.id }, state: { ctmsEvidenceDrug: { projectNo: projectNo.value, subjectNo: route.query.evidenceCase, drugId: link.drug.id, visitId: link.visit.id } } })
}
function returnTo(query) {
  const destination = { path: route.path, query }
  if (sameEvidenceLocation(router, window.history.state?.back, destination)) router.back()
  else router.replace(destination)
}
function backSource() {
  const { evidenceType, evidenceSource, evidenceFromDrug, ...query } = route.query
  if (returnDrug.value) returnTo({ ...query, evidenceType: 'drug', evidenceSource: returnDrug.value.id })
  else returnTo(query)
}
function backList() { const { evidenceCase, evidenceType, evidenceSource, evidenceFromDrug, ...query } = route.query; returnTo(query) }
function close() { const { evidence, evidenceQ, evidenceCase, evidenceType, evidenceSource, evidenceFromDrug, ...query } = route.query; returnTo(query) }
</script>
<template>
  <div class="evidence-scroll"><PageFrame>
    <PageHeader :title="hasSource ? '关联证据 · 合成来源' : hasCase ? '参与者关联证据' : '关联证据概览'"><template #description><DemoScopeBadge label="合成案例 · 只读" />合成案例 · 只读关联演示。缺少关联不代表未用药或未发生事件；本页不作临床判断。</template><template #back><PageBackButton @click="hasSource ? backSource() : hasCase ? backList() : close()">{{ hasSource ? (returnDrug ? '返回药品来源' : '返回参与者概览') : hasCase ? '返回案例列表' : '返回试验参与者档案' }}</PageBackButton></template></PageHeader>
    <template v-if="!hasCase && !hasSource">
      <div class="ctms-surface evidence-filter"><el-input v-model="keyword" clearable placeholder="搜索匿名参与者编号" aria-label="搜索匿名参与者编号" /><el-button @click="keyword = ''">重置</el-button></div>
      <section class="ctms-surface evidence-panel"><h2>当前项目 · {{ currentProject?.projectNo }}</h2><el-empty v-if="!cases.length" :description="evidenceCases.some(c => c.projectNo === projectNo) ? '没有符合条件的合成案例' : '当前项目暂无合成案例'" /><div v-for="item in cases" :key="item.subjectNo" class="evidence-row"><div><strong>{{ item.subjectNo }}</strong><p>项目：{{ item.projectNo }}</p></div><el-button link type="primary" :aria-label="`查看案例 ${item.subjectNo}`" @click="openCase(item)">查看关联</el-button></div></section>
    </template>
    <template v-else-if="hasSource">
      <section v-if="current && source" class="ctms-surface evidence-panel"><h2>合成来源 · {{ source.id }}</h2><p>项目：{{ source.projectNo }} · 匿名参与者：{{ source.subjectNo }}</p><p>记录日期：{{ source.date }} · 来源模块：{{ source.module }} · 状态：{{ source.status }}</p><p v-if="source.batch">关联批次：{{ source.batch }}</p><p v-if="source.visitId">关联访视：{{ source.visitId }} <el-button v-if="visitLink" link type="primary" @click="openLinkedVisit">查看关联访视</el-button></p><p>{{ source.description }}</p></section>
      <el-empty v-else description="来源无法定位：编号、类型、案例或项目不匹配"><el-button @click="backSource">返回参与者概览</el-button></el-empty>
    </template>
    <template v-else-if="current">
      <section class="ctms-surface evidence-panel"><h2>{{ current.subjectNo }}</h2><p>项目：{{ current.projectNo }} · {{ currentProject?.shortName }}</p></section>
      <section v-for="section in sections" :key="section.type" class="ctms-surface evidence-panel"><h2>{{ section.label }}</h2><p v-if="!sourcesForCase(projectNo, current.subjectNo, section.type).length" class="evidence-missing">{{ section.empty }}，待核对。</p><div v-for="item in sourcesForCase(projectNo, current.subjectNo, section.type)" :key="item.id" class="evidence-row"><div><strong>{{ item.id }}</strong><p>{{ item.date }} · {{ item.module }} · {{ item.status }}</p><p v-if="item.batch">批次：{{ item.batch }}</p><p v-if="item.visitId">关联访视：{{ item.visitId }}</p></div><el-button link type="primary" :aria-label="`查看来源 ${item.id}`" @click="openSource(item)">查看来源</el-button></div></section>
    </template>
    <el-empty v-else description="案例无法定位：编号无效或不属于当前项目"><el-button @click="backList">返回案例列表</el-button></el-empty>
  </PageFrame></div>
</template>
<style scoped>
.evidence-scroll{height:100%;min-height:0;overflow:auto}.evidence-filter{display:flex;flex-wrap:wrap;gap:12px;padding:16px}.evidence-filter :deep(.el-input){width:240px}.evidence-panel{padding:18px;overflow-wrap:anywhere}.evidence-panel h2{font-size:16px;margin:0 0 10px}.evidence-panel p{font-size:13px;line-height:1.6;color:var(--ctms-text-2);margin:6px 0}.evidence-row{display:flex;justify-content:space-between;align-items:start;gap:12px;padding:12px 0;border-top:1px solid var(--ctms-border)}.evidence-row strong{font-size:14px}.evidence-missing{color:var(--el-color-warning-dark-2)!important}@media(max-width:767px){.evidence-filter :deep(.el-input){width:100%}.evidence-row{flex-wrap:wrap}.evidence-panel{padding:16px}}
</style>
