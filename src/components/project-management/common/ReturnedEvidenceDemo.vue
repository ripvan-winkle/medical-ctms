<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { returnedEvidence, resolveReturnedEvidence } from '../../../data/returnedEvidenceDemo.js'
const props = defineProps({ allowed: Boolean, applicationAllowed: Boolean, origin: String })
const route = useRoute(), router = useRouter()
const visible = computed(() => route.query.detail === 'returned-evidence-demo' || (Array.isArray(route.query.detail) && route.query.detail.includes('returned-evidence-demo')))
const result = computed(() => typeof route.query.detail !== 'string' ? { error: '无法定位该演示记录。' } : resolveReturnedEvidence(returnedEvidence, route.query.record))
function open() { if (props.allowed) router.push({ query: { ...route.query, detail: 'returned-evidence-demo', record: 'DEMO-INS-H01', demoFrom: props.origin }, state: { returnedEvidenceOrigin: props.origin } }) }
function returnTarget() {
  const { detail, record, demoFrom, ...query } = route.query
  const application = { path: '/project', query: { ...query, view: 'application' } }
  if (demoFrom === 'application' && window.history.state?.returnedEvidenceOrigin === 'application' && props.applicationAllowed && window.history.state?.back === router.resolve(application).fullPath) return application
  return { path: '/project', query: { ...query, view: 'returned' } }
}
function back() {
  const target = returnTarget()
  if (window.history.state?.back === router.resolve(target).fullPath) router.back()
  else router.replace(target)
}
</script>
<template>
  <div v-if="allowed && !visible" class="demo-entry"><span>合成样例 · 只读</span><el-button link type="primary" @click="open">查看立项退回证据</el-button></div>
  <section v-else-if="allowed && visible" class="demo-detail">
    <el-button link type="primary" @click="back">← 返回{{ returnTarget().query.view === 'application' ? '立项申请' : '退回列表' }}</el-button>
    <h2>立项退回证据</h2><p>合成样例 · 只读，不计入业务统计。</p>
    <el-empty v-if="result.error" :description="result.error" />
    <div v-else class="demo-card"><h3>{{ result.application.projectName }}</h3><dl><dt>申请</dt><dd>{{ result.application.id }} · {{ result.application.status }}</dd><dt>项目</dt><dd>{{ result.application.projectNo }}</dd><dt>流程实例</dt><dd>{{ result.instance.id }} · {{ result.instance.status }}</dd><dt>当前节点</dt><dd>{{ result.instance.currentNode }}</dd><dt>当前任务</dt><dd>{{ result.task.id }} · {{ result.task.status }}</dd><dt>历史记录</dt><dd>{{ result.history.id }} · {{ result.history.node }} · {{ result.history.outcome }} · {{ result.history.time }}</dd><dt>退回意见</dt><dd>{{ result.history.comment }}</dd></dl></div>
  </section>
</template>
<style scoped>
.demo-entry { display:flex; align-items:center; gap:12px; padding:10px 16px; margin-bottom:12px; background:var(--ctms-surface, #fff); border:1px solid var(--ctms-border); border-radius:6px; flex-wrap:wrap; }.demo-entry span,.demo-detail p { color:var(--ctms-text-2); font-size:13px; }.demo-detail { height:100%; overflow:auto; padding:20px; }.demo-card { padding:20px; background:#fff; border:1px solid var(--ctms-border); border-radius:6px; }.demo-card dl { display:grid; grid-template-columns:100px minmax(0,1fr); gap:14px; }.demo-card dt { color:var(--ctms-text-2); }.demo-card dd { margin:0; overflow-wrap:anywhere; } @media(max-width:767px){.demo-detail,.demo-card{padding:12px}.demo-card dl{grid-template-columns:1fr;gap:5px}.demo-card dd{margin-bottom:10px}}
</style>
