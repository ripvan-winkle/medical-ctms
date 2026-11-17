<template>
  <div class="plv">
    <div v-show="!detailOpen" class="plv-list">
    <!-- 指标 -->
    <div class="plv-kpis">
      <div class="plv-kpi">
        <span>筛选结果</span>
        <b>{{ rows.length }}<em>条</em></b>
        <small>含系统任务 {{ systemCount }} 条</small>
      </div>
      <div class="plv-kpi" :class="{ danger: failCount > 0 }">
        <span>失败请求</span>
        <b>{{ failCount }}<em>条</em></b>
        <small>登录失败 / 越权 / 5xx</small>
      </div>
      <div class="plv-kpi">
        <span>活跃用户</span>
        <b>{{ activeUsers }}<em>人</em></b>
        <small>去重后的操作人</small>
      </div>
      <div class="plv-kpi">
        <span>最活跃模块</span>
        <b class="plv-kpi-text">{{ topModule }}<em>{{ topModuleCount }} 次</em></b>
        <small>按操作次数统计</small>
      </div>
      <div class="plv-kpi">
        <span>平均耗时</span>
        <b>{{ avgElapsed }}<em>ms</em></b>
        <small>接口响应时间</small>
      </div>
    </div>

    <!-- 与审计留痕的区别（这页的定位） -->
    <div class="plv-note">
      <el-icon><InfoFilled /></el-icon>
      <div>
        <b>本页展示系统级技术日志模拟数据</b>：示例包含接口、耗时、结果和错误信息，不代表实际请求记录。
        面向系统管理员 / 安全审计员，用于排障与安全事件追踪。
        <br />
        业务数据变更（改前改后、审批依据、业务对象）请看各模块的「<b>审计留痕</b>」—— 那边是<b>业务事件级</b>记录，面向质控与稽查。
      </div>
    </div>

    <!-- 筛选 -->
    <div class="plv-filters">
      <el-input v-model="filter.keyword" clearable placeholder="操作人 / 操作 / 接口路径" :prefix-icon="Search" style="width: 230px" />
      <el-select v-model="filter.module" clearable placeholder="模块" style="width: 140px">
        <el-option v-for="m in LOG_MODULES" :key="m" :label="m" :value="m" />
      </el-select>
      <el-select v-model="filter.method" clearable placeholder="请求方法" style="width: 120px">
        <el-option v-for="m in METHODS" :key="m" :label="m" :value="m" />
      </el-select>
      <el-select v-model="filter.status" clearable placeholder="结果" style="width: 110px">
        <el-option label="成功" value="成功" />
        <el-option label="失败" value="失败" />
      </el-select>
      <el-date-picker v-model="filter.range" type="daterange" value-format="YYYY-MM-DD" start-placeholder="开始日期" end-placeholder="结束日期" style="width: 250px" />
      <el-button :icon="Refresh" @click="resetFilter">重置</el-button>
      <div class="plv-spacer"></div>
      <el-button type="primary" :icon="Download" @click="doExport">导出日志</el-button>
    </div>

    <!-- 列表 -->
    <TableScrollRegion class="plv-table" label="平台操作日志">
      <el-table data-ctms-table-id="ed4cd7e7-1" :data="rows" border stripe size="small" height="100%" empty-text="没有符合条件的日志">
        <el-table-column prop="time" label="操作时间" width="150" fixed="left" />
        <el-table-column label="操作人" width="128">
          <template #default="s">
            <div class="plv-user">{{ s.row.user }}</div>
            <div class="plv-sub">{{ s.row.role }}</div>
          </template>
        </el-table-column>
        <el-table-column prop="module" label="模块" width="112" show-overflow-tooltip />
        <el-table-column prop="action" label="操作" min-width="150" show-overflow-tooltip />
        <el-table-column label="方法" width="80" align="center">
          <template #default="s">
            <el-tag :type="methodType(s.row.method)" effect="plain" size="small">{{ s.row.method }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="path" label="接口路径" min-width="230" show-overflow-tooltip>
          <template #default="s"><code class="plv-path">{{ s.row.path }}</code></template>
        </el-table-column>
        <el-table-column prop="ip" label="来源 IP" width="116" />
        <el-table-column prop="browser" label="终端 / 浏览器" width="170" show-overflow-tooltip />
        <el-table-column label="结果" width="80" align="center" fixed="right">
          <template #default="s">
            <el-tag :type="s.row.status === '成功' ? 'success' : 'danger'" effect="plain" size="small">{{ s.row.status }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="耗时" width="86" align="right" fixed="right">
          <template #default="s"><span :class="{ 'plv-slow': s.row.elapsed > 1000 }">{{ s.row.elapsed }} ms</span></template>
        </el-table-column>
        <el-table-column label="操作" width="76" align="center" fixed="right">
          <template #default="s"><el-button type="primary" text   size="small" @click="openDetail(s.row)">详情</el-button></template>
        </el-table-column>
      </el-table>
    </TableScrollRegion>

    </div>
    <section v-if="detailOpen" class="plv-detail">
      <header><el-button link type="primary" @click="closeDetail">← 返回日志列表</el-button><h1>操作日志详情</h1></header>
      <el-alert title="以下为模拟技术日志，不代表实际接口请求记录。" type="info" :closable="false" show-icon />
      <template v-if="detail">
        <el-descriptions :column="1" border size="small">
          <el-descriptions-item label="操作时间">{{ detail.time }}</el-descriptions-item>
          <el-descriptions-item label="操作人">{{ detail.user }}（{{ detail.role }}）</el-descriptions-item>
          <el-descriptions-item label="模块 / 操作">{{ detail.module }} · {{ detail.action }}</el-descriptions-item>
          <el-descriptions-item label="请求">{{ detail.method }} {{ detail.path }}</el-descriptions-item>
          <el-descriptions-item label="来源">{{ detail.ip }} · {{ detail.browser }}</el-descriptions-item>
          <el-descriptions-item label="结果">
            <el-tag :type="detail.status === '成功' ? 'success' : 'danger'" effect="plain" size="small">{{ detail.status }}</el-tag>
            <span class="plv-sub" style="margin-left: 8px">耗时 {{ detail.elapsed }} ms</span>
          </el-descriptions-item>
        </el-descriptions>

        <div class="plv-block-title">请求参数</div>
        <pre class="plv-code">{{ detail.params || '（无）' }}</pre>

        <div class="plv-block-title">响应结果</div>
        <pre class="plv-code">{{ detail.response || '（无）' }}</pre>

        <template v-if="detail.error">
          <div class="plv-block-title">错误信息</div>
          <el-alert :title="detail.error" type="error" :closable="false" show-icon />
        </template>

        <div class="plv-detail-tip">
          技术日志只保留请求/响应，不记录业务字段的改前改后值 —— 业务变更请看对应模块的「审计留痕」。
        </div>
      </template>
      <el-empty v-if="!detail" description="日志不存在或编号不唯一" />
    </section>
  </div>
</template>

<script setup>
import TableScrollRegion from '../../common/TableScrollRegion.vue'
/**
 * 系统平台 · 日志管理（系统级技术日志）
 *
 * 与各模块「审计留痕」的分工：
 *   · 本页：请求级事实（接口 / 方法 / 耗时 / 结果 / 报错 / 终端）→ 排障、安全审计
 *   · 审计留痕：业务事件级事实（业务对象 / 改前改后 / 依据）→ GCP 稽查、数据溯源
 * 所以本页**刻意不展示 before/after**，避免和审计留痕重复 ✓
 */
import { computed, reactive, toRefs } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Search, Download, Refresh, InfoFilled } from '@element-plus/icons-vue'
import { currentAccount, logRows, LOG_MODULES } from '../../../data/platformManagement.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { useRoleListState } from '../../../composables/useRoleListState.js'
import { downloadCsv } from '../../../utils/csvExport.js'

const METHODS = ['GET', 'POST', 'PUT', 'DELETE']

const filter = reactive({ keyword: '', module: '', method: '', status: '', range: null })
const { role } = useRoleManagement()
useRoleListState(role, JSON.stringify([currentAccount, 'platform-log']), toRefs(filter))

function resetFilter() {
  Object.assign(filter, { keyword: '', module: '', method: '', status: '', range: null })
}

const rows = computed(() => {
  const key = filter.keyword.trim().toLowerCase()
  return logRows.filter(r => {
    if (filter.module && r.module !== filter.module) return false
    if (filter.method && r.method !== filter.method) return false
    if (filter.status && r.status !== filter.status) return false
    if (filter.range && filter.range.length === 2) {
      const d = r.time.slice(0, 10)
      const [a, b] = filter.range
      if (d < a || d > b) return false
    }
    if (key && ![r.user, r.action, r.path, r.module, r.ip].some(v => String(v || '').toLowerCase().includes(key))) return false
    return true
  })
})

const failCount = computed(() => rows.value.filter(r => r.status === '失败').length)
const systemCount = computed(() => rows.value.filter(r => r.user === '系统').length)
const activeUsers = computed(() => new Set(rows.value.filter(r => r.user !== '系统' && r.user !== '未知').map(r => r.user)).size)
const avgElapsed = computed(() => {
  if (!rows.value.length) return 0
  return Math.round(rows.value.reduce((s, r) => s + (Number(r.elapsed) || 0), 0) / rows.value.length)
})
const moduleStat = computed(() => {
  const m = new Map()
  for (const r of rows.value) m.set(r.module, (m.get(r.module) || 0) + 1)
  return [...m.entries()].sort((a, b) => b[1] - a[1])
})
const topModule = computed(() => (moduleStat.value[0] || ['—'])[0])
const topModuleCount = computed(() => (moduleStat.value[0] || [0, 0])[1])

function methodType(m) {
  return { GET: 'info', POST: 'primary', PUT: 'warning', DELETE: 'danger' }[m] || 'info'
}

const route = useRoute()
const router = useRouter()
const detailOpen = computed(() => route.query.detail === 'platform-log')
const detail = computed(() => {
  const id = route.query.record
  if (!id || Array.isArray(id)) return null
  const matches = logRows.filter(row => String(row.id) === String(id))
  return matches.length === 1 ? matches[0] : null
})
function openDetail(row) {
  if (!row.id || logRows.filter(item => item.id === row.id).length !== 1) return ElMessage.warning('日志编号不存在或不唯一')
  router.push({ query: { ...route.query, detail: 'platform-log', record: String(row.id) } })
}
function closeDetail() { const { detail, record, tab, mode, ...query } = route.query; router.replace({ query }) }

function doExport() {
  if (!rows.value.length) return ElMessage.warning('没有可导出的日志')
  const header = ['操作时间', '操作人', '角色', '模块', '操作', '请求方法', '接口路径', '来源IP', '终端/浏览器', '结果', '耗时(ms)', '错误信息']
  const body = rows.value.map(r => [r.time, r.user, r.role, r.module, r.action, r.method, r.path, r.ip, r.browser, r.status, r.elapsed, r.error || ''])
  downloadCsv(`系统操作日志_${new Date().toISOString().slice(0, 10)}.csv`, header, body)
  ElMessage.success(`已导出 ${rows.value.length} 条日志（CSV）`)
}
</script>

<style scoped>
.plv { display: flex; flex-direction: column; gap: 10px; height: 100%; min-height: 0; padding: 2px; }
.plv-list { display: flex; flex-direction: column; gap: 10px; flex: 1; min-height: 0; }
.plv-detail { min-width: 0; overflow: auto; padding: 16px; background: #fff; }
.plv-detail header { display: flex; align-items: center; gap: 16px; margin-bottom: 16px; flex-wrap: wrap; }
.plv-detail h1 { margin: 0; font-size: var(--ctms-fs-page-title); }
.plv-kpis { display: grid; grid-template-columns: repeat(5, 1fr); gap: 10px; }
.plv-kpi { background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; padding: 10px 14px; }
.plv-kpi span { font-size: 11.5px; color: #898c95; }
.plv-kpi b { display: block; margin-top: 4px; font-size: 21px; color: #24242d; font-weight: 600; }
.plv-kpi b em { font-style: normal; font-size: 11.5px; color: #898c95; margin-left: 3px; font-weight: 400; }
.plv-kpi small { display: block; margin-top: 2px; font-size: 11px; color: #b4b7be; }
.plv-kpi.danger b { color: #c45656; }
.plv-kpi-text { font-size: 16px !important; line-height: 1.9; }

.plv-note {
  display: flex; gap: 9px; padding: 10px 13px; border-radius: 6px;
  background: #eef4fe; border: 1px solid #d6e2f8; color: #2f5d9e;
  font-size: 12.5px; line-height: 1.8;
}
.plv-note .el-icon { margin-top: 3px; flex: none; }

.plv-filters { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.plv-spacer { flex: 1; }

.plv-table { flex: 1; min-height: 0; }
.plv-user { font-size: 12.5px; color: #24242d; }
.plv-sub { font-size: 11px; color: #898c95; }
.plv-path { font-size: 11.5px; color: #3c4450; background: #f5f6f8; padding: 1px 5px; border-radius: 3px; }
.plv-slow { color: #d69e00; }

.plv-block-title { margin: 14px 0 6px; font-size: 12.5px; font-weight: 600; color: #3c4450; }
.plv-code {
  margin: 0; padding: 10px 12px; border-radius: 6px; background: #f7f8fa;
  border: 1px solid #eceef2; font-size: 12px; line-height: 1.7; color: #3c4450;
  white-space: pre-wrap; word-break: break-all;
}
.plv-detail-tip { margin-top: 16px; font-size: 12px; color: #898c95; line-height: 1.7; }

@media (max-width: 1280px) { .plv-kpis { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 767px) { .plv-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
