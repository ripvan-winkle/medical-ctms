<script setup>
import DemoScopeBadge from '../components/common/DemoScopeBadge.vue'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageFrame from '../components/common/PageFrame.vue'
import PageHeader from '../components/common/PageHeader.vue'
import TableScrollRegion from '../components/common/TableScrollRegion.vue'
import { projectRows } from '../data/projectManagement.js'
import { unifiedAuditSnapshots } from '../data/unifiedAuditSnapshots.js'
import { useRoleManagement } from '../composables/useRoleManagement.js'
import { roleChangeDestination } from '../utils/roleTransition.js'

const route = useRoute(), router = useRouter(), { role } = useRoleManagement()
const keyword = ref(''), project = ref(''), moduleFilter = ref(''), from = ref(''), to = ref('')
const text = value => typeof value === 'string' ? value : ''
const tab = computed(() => route.query.view === 'system' ? 'system' : 'business')
const detailOpen = computed(() => Object.hasOwn(route.query, 'record'))
const recordKey = row => `${row.source}:${row.id}`
watch(() => route.query, q => {
  keyword.value = text(q.q); project.value = text(q.project); moduleFilter.value = text(q.module); from.value = text(q.from); to.value = text(q.to)
}, { immediate: true })
const filterQuery = () => ({ ...(tab.value === 'system' ? { view: 'system' } : {}), ...(keyword.value.trim() ? { q: keyword.value.trim() } : {}), ...(project.value ? { project: project.value } : {}), ...(moduleFilter.value ? { module: moduleFilter.value } : {}), ...(from.value ? { from: from.value } : {}), ...(to.value ? { to: to.value } : {}) })
watch([keyword, project, moduleFilter, from, to], () => {
  if (route.path !== '/audit' || detailOpen.value) return
  const q = filterQuery()
  if (['q', 'project', 'module', 'from', 'to'].every(k => text(route.query[k]) === (q[k] || ''))) return
  router.replace({ path: '/audit', query: q })
}, { flush: 'post' })
const sourceLabel = row => row.source === 'quality' ? '质控管理' : row.source === 'visit' ? '访视管理' : '系统平台 → 日志管理'
const projectOf = row => projectRows.find(p => p.projectNo === row.projectNo)
const projectLabel = row => row.projectNo ? `${row.projectNo} · ${projectOf(row)?.shortName || projectOf(row)?.name || '项目未找到'}` : '未关联项目'
const matches = computed(() => {
  const q = keyword.value.trim().toLowerCase()
  return unifiedAuditSnapshots.filter(row => {
    if ((row.source === 'system') !== (tab.value === 'system')) return false
    if (tab.value === 'business' && ((project.value && row.projectNo !== project.value) || (moduleFilter.value && row.source !== moduleFilter.value))) return false
    const day = String(row.time || '').slice(0, 10)
    if ((from.value && day < from.value) || (to.value && day > to.value)) return false
    return !q || [row.id, row.operator, row.user, row.target, row.path].some(v => String(v || '').toLowerCase().includes(q))
  }).slice().sort((a, b) => b.time.localeCompare(a.time))
})
const selected = computed(() => {
  const key = text(route.query.record)
  return unifiedAuditSnapshots.find(row => recordKey(row) === key && (row.source === 'system') === (tab.value === 'system')) || null
})
function switchTab(value) { router.push({ path: '/audit', query: { ...filterQuery(), ...(value === 'system' ? { view: 'system' } : { view: undefined }) } }) }
function openDetail(row) { router.push({ path: '/audit', query: { ...filterQuery(), record: recordKey(row) } }) }
function closeDetail() { router.replace({ path: '/audit', query: filterQuery() }) }
function reset() { keyword.value = ''; project.value = ''; moduleFilter.value = ''; from.value = ''; to.value = '' }
const sourceRoute = computed(() => {
  if (!selected.value || selected.value.source === 'system') return null
  const projectRowsForNo = projectRows.filter(p => p.projectNo === selected.value.projectNo)
  if (projectRowsForNo.length !== 1) return null
  return { path: `/workspace/${projectRowsForNo[0].id}/${selected.value.source}`, query: { view: 'audit' } }
})
const sourceAllowed = computed(() => !!sourceRoute.value && !roleChangeDestination(router.resolve(sourceRoute.value), role.value))
function openSource() { if (sourceAllowed.value) router.push(sourceRoute.value) }
const present = value => value === null || value === undefined || value === '' ? '未记录' : String(value)
</script>

<template>
  <div class="unified-audit-scroll"><PageFrame>
    <PageHeader :title="detailOpen ? '留痕详情' : '审计留痕'">
      <template #description><DemoScopeBadge label="固定快照 · 只读" />仅展示前端模拟快照，不提供真实日志采集、访问控制、归档留存或防篡改保证；业务操作不会更新此页。</template>
      <template v-if="detailOpen" #actions><el-button @click="closeDetail">返回列表</el-button></template>
    </PageHeader>
    <template v-if="!detailOpen">
      <div class="audit-tabs" role="tablist" aria-label="留痕类型"><button role="tab" :aria-selected="tab === 'business'" :class="{ active: tab === 'business' }" @click="switchTab('business')">业务留痕</button><button role="tab" :aria-selected="tab === 'system'" :class="{ active: tab === 'system' }" @click="switchTab('system')">系统操作日志</button></div>
      <div class="audit-filters ctms-surface" aria-label="留痕筛选">
        <el-input v-model="keyword" clearable placeholder="记录编号 / 操作人 / 对象" aria-label="记录编号、操作人或对象" />
        <el-select v-if="tab === 'business'" v-model="project" aria-label="所属项目" placeholder="全部项目"><el-option label="全部项目" value="" /><el-option v-for="p in projectRows.filter(p => ['CTMS-2026-001','CTMS-2026-003'].includes(p.projectNo))" :key="p.id" :label="`${p.projectNo} · ${p.shortName || p.name}`" :value="p.projectNo" /></el-select>
        <el-select v-if="tab === 'business'" v-model="moduleFilter" aria-label="来源模块" placeholder="全部来源"><el-option label="全部来源" value="" /><el-option label="质控管理" value="quality" /><el-option label="访视管理" value="visit" /></el-select>
        <el-date-picker v-model="from" type="date" value-format="YYYY-MM-DD" placeholder="开始日期" aria-label="开始日期" /><el-date-picker v-model="to" type="date" value-format="YYYY-MM-DD" placeholder="结束日期" aria-label="结束日期" />
        <el-button @click="reset">重置</el-button>
      </div>
      <div class="ctms-surface audit-list"><div class="audit-list-head"><strong>{{ tab === 'business' ? '业务留痕' : '系统操作日志' }}</strong><span>共 {{ matches.length }} 条</span></div>
        <TableScrollRegion class="audit-table" label="统一审计查询表"><el-table data-ctms-table-id="unified-audit-v1" :data="matches" :row-key="recordKey" empty-text="没有符合条件的记录" class="project-display-table">
          <el-table-column prop="time" label="时间" min-width="160" />
          <el-table-column v-if="tab === 'business'" label="所属项目" min-width="220"><template #default="{ row }">{{ projectLabel(row) }}</template></el-table-column>
          <el-table-column :label="tab === 'business' ? '来源模块' : '模块'" min-width="120"><template #default="{ row }">{{ tab === 'business' ? sourceLabel(row) : row.module }}</template></el-table-column>
          <el-table-column label="操作人" min-width="130"><template #default="{ row }">{{ row.operator || row.user }}</template></el-table-column>
          <el-table-column prop="action" :label="tab === 'business' ? '动作' : '操作'" min-width="130" />
          <el-table-column v-if="tab === 'business'" prop="target" label="对象" min-width="220" />
          <el-table-column v-if="tab === 'system'" label="结果" width="90"><template #default="{ row }"><el-tag :type="row.status === '成功' ? 'success' : 'danger'" effect="plain">{{ row.status }}</el-tag></template></el-table-column>
          <el-table-column v-if="tab === 'system'" label="耗时" width="100"><template #default="{ row }">{{ row.elapsed }} ms</template></el-table-column>
          <el-table-column label="操作" width="90" fixed="right"><template #default="{ row }"><el-button link type="primary" :aria-label="`查看详情 ${row.id}`" @click="openDetail(row)">详情</el-button></template></el-table-column>
        </el-table></TableScrollRegion>
        <div class="audit-cards"><el-empty v-if="!matches.length" description="没有符合条件的记录" /><article v-for="row in matches" :key="recordKey(row)" class="audit-card"><strong>{{ row.id }} · {{ row.action }}</strong><p>{{ row.time }} · {{ row.operator || row.user }}</p><p>{{ tab === 'business' ? projectLabel(row) : `${row.module} · ${row.status} · ${row.elapsed} ms` }}</p><p v-if="tab === 'business'">{{ sourceLabel(row) }} · {{ row.target }}</p><el-button link type="primary" :aria-label="`查看详情 ${row.id}`" @click="openDetail(row)">详情</el-button></article></div>
      </div>
    </template>
    <section v-else-if="selected" class="ctms-surface audit-detail">
      <h2>{{ selected.action }}</h2><dl>
        <div><dt>记录编号</dt><dd>{{ selected.id }}</dd></div><div><dt>时间</dt><dd>{{ selected.time }}</dd></div><div><dt>所属项目</dt><dd>{{ projectLabel(selected) }}</dd></div><div><dt>来源</dt><dd>{{ sourceLabel(selected) }}</dd></div><div><dt>操作人</dt><dd>{{ selected.operator || selected.user }}</dd></div><div><dt>角色</dt><dd>{{ present(selected.role) }}</dd></div>
        <template v-if="selected.source !== 'system'"><div><dt>对象</dt><dd>{{ present(selected.target) }}</dd></div><div><dt>说明</dt><dd>{{ present(selected.detail) }}</dd></div><div><dt>修改前</dt><dd>{{ present(selected.before) }}</dd></div><div><dt>修改后</dt><dd>{{ present(selected.after) }}</dd></div></template>
        <template v-else><div><dt>模块</dt><dd>{{ selected.module }}</dd></div><div><dt>结果</dt><dd>{{ selected.status }}</dd></div><div><dt>耗时</dt><dd>{{ selected.elapsed }} ms</dd></div><div><dt>请求方法</dt><dd>{{ present(selected.method) }}</dd></div><div><dt>模拟路径</dt><dd>{{ present(selected.path) }}</dd></div><div><dt>错误说明</dt><dd>{{ present(selected.error) }}</dd></div></template>
      </dl><template v-if="selected.source !== 'system'"><el-button type="primary" :disabled="!sourceAllowed" @click="openSource">查看来源页</el-button><p v-if="!sourceAllowed" class="audit-note">当前角色无法访问对应来源页，或项目无法确认。</p><p v-else class="audit-note">进入来源页后可按记录编号手工核对。</p></template>
    </section>
    <el-empty v-else description="无法定位该记录"><el-button @click="closeDetail">返回列表</el-button></el-empty>
  </PageFrame></div>
</template>

<style scoped>
.unified-audit-scroll { height: 100%; min-height: 0; overflow: auto; }
.audit-tabs { display: flex; gap: 20px; border-bottom: 1px solid var(--ctms-border); }
.audit-tabs button { border: 0; border-bottom: 2px solid transparent; padding: 10px 2px; background: transparent; color: var(--ctms-text-2); cursor: pointer; }
.audit-tabs button.active { color: var(--ctms-primary); border-color: var(--ctms-primary); font-weight: 600; }
.audit-filters { display: flex; flex-wrap: wrap; gap: 12px; padding: 16px; align-items: center; }
.audit-filters :deep(.el-input), .audit-filters :deep(.el-select), .audit-filters :deep(.el-date-editor) { width: 190px; max-width: 100%; }
.audit-list { min-width: 0; overflow: hidden; }.audit-list-head { display: flex; gap: 10px; padding: 14px 16px; }.audit-list-head span,.audit-note { color: var(--ctms-text-2); font-size: 12px; }
.audit-cards { display: none; }.audit-detail { padding: 24px; }.audit-detail h2 { margin: 0 0 20px; font-size: 18px; }.audit-detail dl { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 18px; margin: 0 0 24px; }.audit-detail dt { color: var(--ctms-text-2); font-size: 12px; }.audit-detail dd { margin: 6px 0 0; overflow-wrap: anywhere; }
@media (max-width: 767px) { .audit-filters :deep(.el-input), .audit-filters :deep(.el-select), .audit-filters :deep(.el-date-editor) { width: 100%; }.audit-table { display: none; }.audit-cards { display: block; }.audit-card { padding: 14px 16px; border-top: 1px solid var(--ctms-border); }.audit-card strong,.audit-card p { overflow-wrap: anywhere; }.audit-card p { color: var(--ctms-text-2); font-size: 12px; margin: 8px 0; }.audit-detail { padding: 16px; }.audit-detail dl { grid-template-columns: 1fr; } }
</style>
