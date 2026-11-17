<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageFrame from '../components/common/PageFrame.vue'
import PageHeader from '../components/common/PageHeader.vue'
import DemoScopeBadge from '../components/common/DemoScopeBadge.vue'
import { projectRows } from '../data/projectManagement.js'
import { userRows, roleRows, companyRows, logRows } from '../data/platformManagement.js'
import { summarizeSystemSamples } from '../data/systemHomeSummary.js'
const route = useRoute(), router = useRouter()
const projects = computed(() => [...projectRows])
const stats = computed(() => summarizeSystemSamples({ projects: projects.value, users: userRows, roles: roleRows, companies: companyRows, logs: logRows }))
const detail = computed(() => Object.hasOwn(route.query, 'view'))
const validDetail = computed(() => route.query.view === 'projects')
const cards = computed(() => [
  { key: 'projects', label: '项目样本', value: stats.value.projects, note: '项目集合全部记录，按行计数' },
  { key: 'users', label: '账号样本', value: stats.value.users, note: '全部记录，含停用账号' },
  { key: 'roles', label: '角色样本', value: stats.value.roles, note: '全部记录，含停用角色' },
  { key: 'companies', label: '公司样本', value: stats.value.companies, note: '公司集合全部记录' },
  { key: 'logs', label: '日志样本条数', value: stats.value.logs, note: '固定样本行数，非实时日志' }
])
function openProjects() { router.push({ path: '/system-home', query: { view: 'projects' } }) }
function back() { if (window.history.state?.back === '/system-home') router.back(); else router.replace('/system-home') }
</script>
<template>
  <div class="system-home-scroll"><PageFrame>
    <PageHeader :title="detail ? '项目样本明细' : '系统首页'">
      <template #description><DemoScopeBadge label="模拟数据 · 只读" />{{ detail ? '与首页项目样本同一集合，按行展示。' : '当前页面载入的前端模拟集合，不代表实际平台规模。' }}</template>
      <template v-if="detail" #actions><el-button @click="back">返回系统首页</el-button></template>
    </PageHeader>
    <template v-if="!detail">
      <div class="system-metrics"><template v-for="item in cards" :key="item.key"><button v-if="item.key === 'projects'" class="ctms-surface system-metric system-metric-action" type="button" @click="openProjects"><span>{{ item.label }}</span><strong>{{ item.value }}</strong><small>{{ item.note }} · 查看明细</small></button><div v-else class="ctms-surface system-metric"><span>{{ item.label }}</span><strong>{{ item.value }}</strong><small>{{ item.note }}</small></div></template></div>
      <section class="ctms-surface system-panel"><h2>系统健康与监控</h2><p class="system-status">未接入</p><p>当前没有接入可核对的服务、数据库或缓存监控数据，无法判断运行状态。</p></section>
      <section class="ctms-surface system-panel"><h2>统计口径</h2><p>上述数字为各模拟集合的全部行数，不按状态筛选或去重；账号和角色包含停用记录，日志为样本条数。页面载入时读取现有前端数据，并非实时监控或实际业务规模。</p><p v-if="stats.missingProjectNumbers || stats.duplicateProjectRows">项目编号缺失 {{ stats.missingProjectNumbers }} 行，重复编号涉及 {{ stats.duplicateProjectRows }} 行；均计入样本行数，明细可核对。</p></section>
    </template>
    <el-empty v-else-if="!validDetail" description="无法定位该视图"><el-button @click="back">返回系统首页</el-button></el-empty>
    <section v-else class="ctms-surface system-panel"><h2>项目样本 · {{ stats.projects }} 行</h2><p>显示同一项目集合全部记录；重复或缺失编号不合并，不能据此判断真实项目数量。</p><p v-if="stats.missingProjectNumbers || stats.duplicateProjectRows">项目编号缺失 {{ stats.missingProjectNumbers }} 行，重复编号涉及 {{ stats.duplicateProjectRows }} 行，请核对。</p><el-empty v-if="!projects.length" description="项目模拟集合为空" /><table v-else class="system-projects"><thead><tr><th>项目编号</th><th>项目名称</th><th>阶段</th><th>状态</th></tr></thead><tbody><tr v-for="(project, index) in projects" :key="index"><td>{{ project.projectNo || '编号缺失 · 待核对' }}</td><td>{{ project.shortName || project.name || '名称缺失 · 待核对' }}</td><td>{{ project.phase || '未提供' }}</td><td>{{ project.status || '未提供' }}</td></tr></tbody></table></section>
  </PageFrame></div>
</template>
<style scoped>
.system-home-scroll{height:100%;min-height:0;overflow:auto}.system-metrics{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px}.system-metric{min-width:0;min-height:118px;padding:16px;display:flex;flex-direction:column;align-items:flex-start;gap:8px;text-align:left;color:var(--ctms-text)}.system-metric strong{font-size:25px}.system-metric span,.system-metric small,.system-panel p{color:var(--ctms-text-2);line-height:1.55}.system-metric-action{cursor:pointer}.system-metric-action:focus-visible{outline:2px solid var(--ctms-primary);outline-offset:2px}.system-panel{padding:18px;min-width:0;overflow:auto}.system-panel h2{font-size:16px;margin:0}.system-panel p{font-size:13px}.system-status{font-size:16px!important;font-weight:600;color:var(--ctms-text)!important}.system-projects{width:100%;border-collapse:collapse;text-align:left;font-size:13px}.system-projects th,.system-projects td{padding:10px;border-bottom:1px solid var(--ctms-border);vertical-align:top}.system-projects th{color:var(--ctms-text-2)}@media(max-width:1023px){.system-metrics{grid-template-columns:repeat(3,minmax(0,1fr))}}@media(max-width:767px){.system-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}.system-projects,.system-projects tbody,.system-projects tr,.system-projects td{display:block}.system-projects thead{display:none}.system-projects tr{padding:10px 0;border-bottom:1px solid var(--ctms-border)}.system-projects td{border:0;padding:4px;overflow-wrap:anywhere}.system-projects td:nth-child(1)::before{content:'项目编号：'}.system-projects td:nth-child(2)::before{content:'项目名称：'}.system-projects td:nth-child(3)::before{content:'阶段：'}.system-projects td:nth-child(4)::before{content:'状态：'}}
</style>
