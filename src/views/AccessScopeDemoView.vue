<script setup>
import PageBackButton from '../components/common/PageBackButton.vue'
import DemoScopeBadge from '../components/common/DemoScopeBadge.vue'
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageFrame from '../components/common/PageFrame.vue'
import PageHeader from '../components/common/PageHeader.vue'
import { MENUS, canView, canEdit } from '../data/roleMenuMatrix.js'
import { demoGrant, demoRecordsForGrant, demoScopedRecord } from '../data/accessScopeDemo.js'
const route = useRoute(), router = useRouter()
const identity = computed(() => Object.hasOwn(route.query, 'identity') ? route.query.identity : 'DEMO-CRA-A')
const validIdentity = computed(() => typeof identity.value === 'string' && ['DEMO-CRA-A','DEMO-CRA-B'].includes(identity.value))
const validParams = computed(() => ['identity','missing','q','project','record'].every(k => !Object.hasOwn(route.query,k) || typeof route.query[k] === 'string') && (!Object.hasOwn(route.query,'missing') || ['0','1'].includes(route.query.missing)))
const missing = computed(() => route.query.missing === '1')
const grant = computed(() => validParams.value && validIdentity.value ? demoGrant(identity.value, missing.value) : null)
const keyword = computed({ get: () => typeof route.query.q === 'string' ? route.query.q : '', set: q => replace({ ...route.query, q: q || undefined }) })
const detail = computed(() => Object.hasOwn(route.query, 'project') || Object.hasOwn(route.query, 'record'))
const selected = computed(() => validParams.value ? demoScopedRecord(grant.value, route.query.project, route.query.record) : null)
const rows = computed(() => demoRecordsForGrant(grant.value).filter(r => r.id.toLowerCase().includes(keyword.value.trim().toLowerCase())))
const features = ['subject.subjects','visit.schedule'].map(key => ({ key, name: MENUS.find(m => m.key === key)?.menu || key, view: canView(key,'CRA'), edit: canEdit(key,'CRA') }))
function replace(query) { router.replace({ path: '/access-scope-demo', query }) }
function switchIdentity(value) { replace({ identity: value, ...(missing.value ? { missing: '1' } : {}) }) }
function toggleMissing(value) { replace({ ...route.query, missing: value ? '1' : undefined }) }
function open(row) { router.push({ path:'/access-scope-demo', query:{ ...route.query, project:row.projectNo, record:row.id } }) }
function back() { const { project, record, ...query } = route.query; const target = router.resolve({path:'/access-scope-demo',query}).fullPath; if (window.history.state?.back === target) router.back(); else replace(query) }
</script>
<template>
  <div class="scope-scroll ctms-framed-route"><PageFrame>
    <PageHeader title="权限与数据范围对照"><template #description><DemoScopeBadge label="固定样本 · 只读" />合成身份 · 只读范围演示。仅为前端模拟过滤，不改变当前登录身份，也不提供服务端访问控制保障。</template><template #back v-if="detail"><PageBackButton @click="back">返回范围列表</PageBackButton></template></PageHeader>
    <div class="ctms-surface scope-identities"><span>合成身份</span><el-button v-for="id in ['DEMO-CRA-A','DEMO-CRA-B']" :key="id" :type="identity === id ? 'primary' : 'default'" :aria-pressed="identity === id" @click="switchIdentity(id)">{{ id }}</el-button><span v-if="!validIdentity || !validParams" class="scope-warning">身份或参数无效，请选择合成身份。</span></div>
    <div class="scope-panels"><section class="ctms-surface scope-panel"><h2>功能范围 · CRA</h2><p>来源：现有角色菜单权限矩阵</p><div v-for="feature in features" :key="feature.key" class="scope-feature"><strong>{{ feature.name }}</strong><span>查看：{{ feature.view ? '允许' : '不允许' }} · 编辑：{{ feature.edit ? '允许' : '不允许' }}</span></div></section>
      <section class="ctms-surface scope-panel"><h2>数据范围 · 合成授权</h2><p v-if="grant">项目：{{ grant.projectNo }}</p><p v-if="grant">合成授权来源：{{ grant.grant }}</p><p v-else class="scope-warning">{{ missing && validIdentity && validParams ? '项目范围：待确认 · 缺少授权来源' : '项目范围：待确认 · 身份或参数无效' }}</p><p>中心范围：待确认 · 无依据</p><p>字段可见性：待确认 · 无依据</p><p>导出策略：待确认 · 无依据</p></section></div>
    <template v-if="!detail"><div class="ctms-surface scope-filter ctms-filter-strip"><el-input v-model="keyword" clearable placeholder="搜索合成编号" aria-label="搜索合成编号" /><el-button @click="keyword = ''">重置</el-button><div class="scope-toggle"><span>演示授权来源缺失</span><el-switch :model-value="missing" aria-label="演示授权来源缺失" @update:model-value="toggleMissing" /></div></div>
      <section class="ctms-surface scope-panel"><h2>可见合成记录</h2><el-empty v-if="!grant" description="授权来源不可用，无法展示演示记录" /><el-empty v-else-if="!rows.length" description="没有符合搜索条件的合成记录" /><div v-for="item in rows" :key="`${item.projectNo}:${item.id}`" class="scope-row"><div><strong>{{ item.id }}</strong><p>{{ item.projectNo }} · {{ item.type }}</p><p>合成来源：{{ item.source }}</p></div><el-button link type="primary" :aria-label="`查看 ${item.projectNo} ${item.id}`" @click="open(item)">查看详情</el-button></div></section>
    </template>
    <section v-else-if="selected" class="ctms-surface scope-panel"><h2>{{ selected.id }}</h2><p>所属项目：{{ selected.projectNo }}</p><p>记录类型：{{ selected.type }}</p><p>合成记录来源：{{ selected.source }}</p><p>合成授权来源：{{ grant.grant }}</p><p>{{ selected.description }}</p></section>
    <el-empty v-else description="无法查看该演示记录"><el-button @click="back">返回范围列表</el-button></el-empty>
  </PageFrame></div>
</template>
<style scoped>
.scope-scroll{height:100%;min-height:0;overflow:auto}.scope-identities,.scope-filter{padding:16px;display:flex;align-items:center;flex-wrap:wrap;gap:10px}.scope-identities :deep(.el-button){margin:0}.scope-filter :deep(.el-input){width:220px}.scope-toggle{display:flex;align-items:center;gap:8px}.scope-panels{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.scope-panel{padding:var(--space-4);min-width:0;overflow-wrap:anywhere}.scope-panel h2{font-size:var(--ctms-fs-section-title);line-height:24px;margin:0 0 var(--space-2)}.scope-panel p{color:var(--ctms-text-2);margin:var(--space-2) 0}.scope-feature,.scope-row{display:flex;justify-content:space-between;align-items:start;flex-wrap:wrap;gap:10px;padding:12px 0;border-top:1px solid var(--ctms-border)}.scope-feature span{color:var(--ctms-text-2);font-size:13px}.scope-panel .scope-warning,.scope-identities .scope-warning{color:var(--ctms-warning)}@media(max-width:767px){.scope-panels{grid-template-columns:1fr}.scope-filter :deep(.el-input){width:100%}.scope-panel{padding:16px}}
</style>
