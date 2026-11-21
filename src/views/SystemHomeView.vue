<script setup>
import PageBackButton from '../components/common/PageBackButton.vue'
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageFrame from '../components/common/PageFrame.vue'
import PageHeader from '../components/common/PageHeader.vue'
import TableScrollRegion from '../components/common/TableScrollRegion.vue'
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
  <div class="system-home-scroll ctms-framed-route"><PageFrame>
    <PageHeader :title="detail ? '项目样本明细' : '系统首页'">
      <template #description><DemoScopeBadge label="模拟数据 · 只读" />{{ detail ? '与首页项目样本同一集合，按行展示。' : '当前页面载入的前端模拟集合，不代表实际平台规模。' }}</template>
      <template #back v-if="detail"><PageBackButton @click="back">返回系统首页</PageBackButton></template>
    </PageHeader>
    <template v-if="!detail">
      <div class="system-metrics">
        <el-card v-for="item in cards" :key="item.key" class="system-metric" shadow="never" :body-style="{ padding: 0 }">
          <el-button v-if="item.key === 'projects'" class="system-metric-action" type="primary" text @click="openProjects">
            <span class="system-metric-body"><span>{{ item.label }}</span><strong>{{ item.value }}</strong><small>{{ item.note }} · 查看明细</small></span>
          </el-button>
          <div v-else class="system-metric-body"><span>{{ item.label }}</span><strong>{{ item.value }}</strong><small>{{ item.note }}</small></div>
        </el-card>
      </div>
      <section class="ctms-surface system-panel"><h2>系统健康与监控</h2><p class="system-status">未接入</p><p>当前没有接入可核对的服务、数据库或缓存监控数据，无法判断运行状态。</p></section>
      <section class="ctms-surface system-panel"><h2>统计口径</h2><p>上述数字为各模拟集合的全部行数，不按状态筛选或去重；账号和角色包含停用记录，日志为样本条数。页面载入时读取现有前端数据，并非实时监控或实际业务规模。</p><p v-if="stats.missingProjectNumbers || stats.duplicateProjectRows">项目编号缺失 {{ stats.missingProjectNumbers }} 行，重复编号涉及 {{ stats.duplicateProjectRows }} 行；均计入样本行数，明细可核对。</p></section>
    </template>
    <el-empty v-else-if="!validDetail" description="无法定位该视图"><el-button @click="back">返回系统首页</el-button></el-empty>
    <section v-else class="ctms-surface system-panel"><h2>项目样本 · {{ stats.projects }} 行</h2><p>显示同一项目集合全部记录；重复或缺失编号不合并，不能据此判断真实项目数量。</p><p v-if="stats.missingProjectNumbers || stats.duplicateProjectRows">项目编号缺失 {{ stats.missingProjectNumbers }} 行，重复编号涉及 {{ stats.duplicateProjectRows }} 行，请核对。</p><el-empty v-if="!projects.length" description="项目模拟集合为空" /><TableScrollRegion v-else label="系统首页项目样本">
      <el-table data-ctms-table-id="system-project-samples" :data="projects" size="small">
        <el-table-column label="项目编号" min-width="140"><template #default="{ row }">{{ row.projectNo || '编号缺失 · 待核对' }}</template></el-table-column>
        <el-table-column label="项目名称" min-width="220"><template #default="{ row }">{{ row.shortName || row.name || '名称缺失 · 待核对' }}</template></el-table-column>
        <el-table-column label="阶段" min-width="112"><template #default="{ row }">{{ row.phase || '未提供' }}</template></el-table-column>
        <el-table-column label="状态" min-width="112"><template #default="{ row }">{{ row.status || '未提供' }}</template></el-table-column>
      </el-table>
    </TableScrollRegion></section>
  </PageFrame></div>
</template>
<style scoped>
.system-home-scroll { height: 100%; min-height: 0; overflow: auto; }
.system-metrics { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 145px), 1fr)); gap: var(--space-3); }
.system-metric { min-width: 0; }
.system-metric-body { display: grid; width: 100%; gap: var(--space-2); text-align: left; padding: var(--space-4); }
.system-metric-action { width: 100%; height: auto; padding: 0; white-space: normal; justify-content: flex-start; }
.system-metric strong { font-size: var(--ctms-fs-page-title); line-height: 32px; }
.system-metric small { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.system-panel { padding: var(--space-4); overflow-wrap: anywhere; }
.system-panel h2, .system-panel .system-status { font-size: var(--ctms-fs-section-title); line-height: 24px; margin: 0; font-weight: 600; }
.system-panel p { margin-block: var(--space-2); color: var(--ctms-text-2); }
</style>
