<script setup>
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import PaginationScrollRegion from '../../common/PaginationScrollRegion.vue'
import { downloadCsv } from '../../../utils/csvExport.js'
import { computed } from 'vue'
import { ElMessage } from 'element-plus'
import { Download } from '@element-plus/icons-vue'
import { useSubjectManagement } from '../../../composables/useSubjectManagement.js'
import { useListPagination } from '../../../composables/useListPagination.js'
import TableScrollRegion from '../../common/TableScrollRegion.vue'

const emit = defineEmits(['view-detail'])

const {
  kpis, funnel, funnelMax, statusStats, centerStats, riskRows, blinded, blindType,
  statusType, workspaceProjectNo,
  
} = useSubjectManagement()

const { currentPage, pageSize, pagedRows } = useListPagination(riskRows)

const riskText = computed(() => {
  const a = riskRows.value.filter(s => s.status === '筛选中').length
  const b = riskRows.value.filter(s => ['退出', '筛选失败'].includes(s.status)).length
  return { screening: a, exited: b }
})

function exportRisk() {
  if (!riskRows.value.length) return ElMessage.warning('当前没有需关注的试验参与者')
  const header = ['筛选号', '姓名', '状态', '当前访视', '入组日期', '最后更新']
  downloadCsv(`试验参与者风险清单_${workspaceProjectNo.value || '项目'}.csv`, header, riskRows.value.map(s => [s.screenNo, s.name, s.status, s.currentVisit || '—', s.enrolledAt || '—', s.updatedAt || '—']))
  ElMessage.success(`已导出 ${riskRows.value.length} 条记录（CSV）`)
}
</script>

<template>
  <PageFrame kind="overview" class="management-table-wrap subj-overview-view">
    <PageHeader title="试验参与者总览" />
    <div v-if="blinded" class="subj-blind-banner">
      <el-tag type="warning" effect="plain" size="small">盲态保护</el-tag>
      <span>本项目为<b>{{ blindType || '盲法' }}</b>项目：分组信息已做盲态保护，列表与详情均不展示具体分组；查看盲底须走揭盲流程并留痕。</span>
    </div>

    <div class="subj-overview">
      <div class="subj-kpis">
        <div class="subj-kpi"><span>筛选登记</span><b>{{ kpis.screened }}<em>例</em></b></div>
        <div class="subj-kpi"><span>随机入组</span><b>{{ kpis.randomized }}<em>例</em></b></div>
        <div class="subj-kpi ok"><span>在研</span><b>{{ kpis.active }}<em>例</em></b></div>
        <div class="subj-kpi"><span>研究结束</span><b>{{ kpis.finished }}<em>例</em></b></div>
        <div class="subj-kpi danger"><span>筛选失败</span><b>{{ kpis.screenFail }}<em>例</em></b></div>
        <div class="subj-kpi danger"><span>脱落/退出</span><b>{{ kpis.dropOut }}<em>例</em></b></div>
        <div class="subj-kpi"><span>入组率（已决策）</span><b>{{ kpis.enrollRate }}<em>%</em></b></div>
      </div>

      <div class="subj-funnel">
        <div class="subj-funnel-title">入组漏斗</div>
        <div v-for="f in funnel" :key="f.name" class="subj-funnel-row">
          <span class="subj-funnel-name">{{ f.name }}</span>
          <div class="subj-funnel-bar">
            <i :style="{ width: (f.value / funnelMax * 100) + '%', background: f.color }">{{ f.value }}</i>
          </div>
          <span class="subj-funnel-conv">{{ kpis.screened ? Math.round(f.value / kpis.screened * 100) + '%' : '0%' }}</span>
        </div>
      </div>
    </div>

    <div class="panel subj-ov-panel">
      <div class="subj-ov-head">
        <strong>需关注试验参与者</strong>
        <span>筛选中未决策 {{ riskText.screening }} 例 · 退出/筛败未记录原因 {{ riskText.exited }} 例</span>
        <el-button size="small" :icon="Download" @click="exportRisk">导出</el-button>
        <!-- 列配置按钮由全局 TableColumnConfigurator 注入到这个槽位，避免多出一行 -->
        <span class="subj-ov-tools" data-ctms-tools-slot></span>
      </div>
      <TableScrollRegion label="需关注试验参与者">
        <el-table data-ctms-table-id="1ee5f592-1" :data="pagedRows" border stripe size="small" class="project-display-table" max-height="300" empty-text="当前没有需关注的试验参与者">
        <el-table-column prop="screenNo" label="筛选号" width="130" fixed="left" />
        <el-table-column prop="name" label="姓名" width="100" />
        <el-table-column prop="currentVisit" label="当前访视" min-width="200" />
        <el-table-column prop="updatedAt" label="最后更新" min-width="220" />
        <el-table-column label="状态" width="110" align="center" fixed="right">
          <template #default="s">
            <el-tag :type="statusType(s.row.status)" effect="plain" size="small">{{ s.row.status }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="90" fixed="right">
          <template #default="s">
            <el-button type="primary" text   :aria-label="`查看试验参与者 ${s.row.screenNo}`" @click="emit('view-detail', s.row)">查看</el-button>
          </template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>
      <PaginationScrollRegion v-if="riskRows.length > 5" label="参与者关注">
      <el-pagination v-model:current-page="currentPage" v-model:page-size="pageSize" :page-sizes="[5, 10, 20]" :total="riskRows.length" layout="total, sizes, prev, pager, next" small background />
    </PaginationScrollRegion>
    </div>

    <div class="subj-ov-grid">
      <div class="panel">
        <div class="subj-ov-head"><strong>状态分布</strong><span>共 {{ kpis.screened }} 例</span><span class="subj-ov-tools" data-ctms-tools-slot></span></div>
        <TableScrollRegion label="参与者状态分布">
        <el-table data-ctms-table-id="1ee5f592-2" :data="statusStats" border stripe size="small" class="project-display-table" max-height="260" empty-text="暂无数据">
          <el-table-column label="状态" width="110">
            <template #default="s"><el-tag :type="statusType(s.row.status)" effect="plain" size="small">{{ s.row.status }}</el-tag></template>
          </el-table-column>
          <el-table-column prop="count" label="数量" width="76" align="center" />
          <el-table-column label="占比" min-width="140">
            <template #default="s">
              <div class="subj-rate"><el-progress :percentage="s.row.pct" :stroke-width="6" :show-text="false" /><span>{{ s.row.pct }}%</span></div>
            </template>
          </el-table-column>
        </el-table>
      </TableScrollRegion>
      </div>

      <div class="panel">
        <div class="subj-ov-head"><strong>入组进度</strong><span>计划 {{ (centerStats[0] || {}).planned || 0 }} 例</span><span class="subj-ov-tools" data-ctms-tools-slot></span></div>
        <TableScrollRegion label="参与者入组进度">
        <el-table data-ctms-table-id="1ee5f592-3" :data="centerStats" border stripe size="small" class="project-display-table" max-height="260" empty-text="当前项目暂无入组计划">
          <el-table-column prop="centerName" label="范围" width="80" align="center" />
          <el-table-column prop="planned" label="计划" width="64" align="center" />
          <el-table-column prop="enrolled" label="已入组" width="74" align="center" />
          <el-table-column label="缺口 / 超额" width="96" align="center">
            <template #default="s">
              <span v-if="s.row.over" class="subj-over-text">超 {{ s.row.over }}</span>
              <span v-else-if="s.row.gap" class="subj-gap-text">差 {{ s.row.gap }}</span>
              <span v-else-if="s.row.rate !== null" class="subj-ok-text">已达标</span>
              <span v-else>—</span>
            </template>
          </el-table-column>
          <el-table-column label="完成率" min-width="140">
            <template #default="s">
              <div class="subj-rate">
                <el-progress v-if="s.row.rate !== null" :percentage="s.row.barRate" :stroke-width="6" :show-text="false" :color="s.row.rate > 100 ? '#e6a23c' : s.row.rate >= 100 ? '#67c23a' : '#0065f2'" />
                <span :class="{ 'subj-over-text': s.row.rate > 100 }">{{ s.row.rate === null ? '—' : `${s.row.rate}%` }}</span>
              </div>
            </template>
          </el-table-column>
        </el-table>
      </TableScrollRegion>
      </div>
    </div>

  </PageFrame>
</template>

<style scoped>
.subj-over-text { color: #a01838; font-weight: 600; }
.subj-ok-text { color: var(--el-color-success); }
/* 表头工具行：说明 + 导出 + 列配置**同一行**（列配置按钮注入到 .subj-ov-tools 槽位） */
.subj-ov-head {
  display: flex; align-items: center; gap: 10px;
  min-height: 42px; padding: 8px 12px;
}
.subj-ov-head strong { font-size: 13px; color: var(--ctms-text-1); white-space: nowrap; }
.subj-ov-head > span:not(.subj-ov-tools) {
  font-size: 12px; color: var(--ctms-text-3);
  min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.subj-ov-tools { margin-left: auto; display: inline-flex; align-items: center; gap: 6px; }
</style>
