<script setup>
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { MagicStick, InfoFilled, Warning } from '@element-plus/icons-vue'
import { AI_OVERVIEW_KPIS, AI_FUNNEL, AI_SITE_STATS } from '../../../data/recruitmentAi.js'

const funnelMax = AI_FUNNEL[0].value

function conv(index) {
  if (index === 0) return '—'
  return ((AI_FUNNEL[index].value / AI_FUNNEL[index - 1].value) * 100).toFixed(1) + '%'
}
function adoptRate(row) {
  return row.hit > 0 ? Math.round((row.adopt / row.hit) * 100) : null
}
function statusType(s) {
  if (s === '招募中') return 'success'
  if (s === '预警') return 'warning'
  return 'info'
}
</script>

<template>
  <PageFrame kind="overview" class="ov-view">
    <PageHeader title="招募总览" />
    <el-alert title="以下为虚构演示样例，非实时、实测或真实临床统计；未连接真实病历或模型" type="info" :closable="false" show-icon />
    <div class="ov-kpis">
      <div v-for="k in AI_OVERVIEW_KPIS" :key="k.label" class="ov-kpi">
        <span class="ov-kpi-label"><el-icon><MagicStick /></el-icon>{{ k.label }}</span>
        <b>{{ k.value }}<em>{{ k.unit }}</em></b>
        <span class="ov-kpi-delta">{{ k.delta }}</span>
      </div>
    </div>

    <div class="ov-grid">
      <div class="ov-card">
        <div class="ov-card-head">
          <strong>筛查漏斗</strong>
          <span>自动筛查 → 命中 → 推荐 → 入组</span>
          <el-tag type="success" effect="plain" size="small" class="ov-head-tag">整体命中率 6.1%</el-tag>
        </div>
        <div class="ov-card-body">
          <div v-for="(step, index) in AI_FUNNEL" :key="step.name" class="ov-funnel-row">
            <span class="ov-funnel-name">{{ step.name }}</span>
            <div class="ov-funnel-bar">
              <i :style="{ width: (step.value / funnelMax * 100) + '%', background: step.color }">
                {{ step.value.toLocaleString('zh-CN') }}
              </i>
            </div>
            <span class="ov-funnel-conv">{{ conv(index) }}</span>
          </div>
        </div>
      </div>

      <div class="ov-card">
        <div class="ov-card-head"><strong>示例说明（未经评估）</strong></div>
        <div class="ov-card-body ov-notes">
          <div class="ov-note ai">
            <el-icon><MagicStick /></el-icon>
            <div>筛选耗时与效率尚未实测，无法给出效率增益。</div>
          </div>
          <div class="ov-note blue">
            <el-icon><InfoFilled /></el-icon>
            <div>下方漏斗与中心数量为虚构样例，不代表实际病历处理量。</div>
          </div>
          <div class="ov-note blue">
            <el-icon><InfoFilled /></el-icon>
            <div>人工采纳率为虚构展示，未评估模型，也没有样本回流。</div>
          </div>
          <div class="ov-note warn">
            <el-icon><Warning /></el-icon>
            <div>中心表为虚构示例，不作为资源安排或临床决策依据。</div>
          </div>
        </div>
      </div>
    </div>

    <div class="ov-card">
      <div class="ov-card-head"><strong>各中心筛查成效</strong><span>{{ AI_SITE_STATS.length }} 家中心</span></div>
      <TableScrollRegion label="各中心筛查成效">
      <el-table data-ctms-table-id="62beea1c-1" :data="AI_SITE_STATS" border stripe size="small" class="project-display-table">
        <el-table-column prop="name" label="研究中心" min-width="180" />
        <el-table-column prop="screen" label="筛查例数" width="110" align="right" />
        <el-table-column prop="hit" label="命中" width="100" align="right" />
        <el-table-column prop="adopt" label="人工采纳" width="100" align="right" />
        <el-table-column prop="enroll" label="入组" width="90" align="right" />
        <el-table-column label="采纳率（人工采纳 / 命中）" min-width="200">
          <template #default="scope">
            <div v-if="adoptRate(scope.row) !== null" class="ov-rate">
              <el-progress :percentage="adoptRate(scope.row)" :stroke-width="8" :show-text="false" />
              <span>{{ adoptRate(scope.row) }}%</span>
            </div>
            <span v-else>—（无命中）</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="100" align="center">
          <template #default="scope">
            <el-tag :type="statusType(scope.row.status)" effect="plain" size="small">{{ scope.row.status }}</el-tag>
          </template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>
    </div>
  </PageFrame>
</template>

<style scoped>
.ov-view { height: 100%; min-height: 0; overflow: auto; display: flex; flex-direction: column; gap: 12px; }
.ov-kpis { display: grid; grid-template-columns: repeat(5, 1fr); gap: 12px; }
.ov-kpi { background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; padding: 12px 14px; }
.ov-kpi-label { display: flex; align-items: center; gap: 6px; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.ov-kpi-label .el-icon { color: #7c5cf0; }
.ov-kpi b { display: block; margin: 7px 0 3px; font-size: 24px; color: #24242d; }
.ov-kpi b em { font-style: normal; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); margin-left: 3px; font-weight: 400; }
.ov-kpi-delta { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--el-color-success); }

.ov-grid { display: grid; grid-template-columns: 1.6fr 1fr; gap: 12px; }
.ov-card { background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; overflow: hidden; }
.ov-card-head {
  display: flex; align-items: center; gap: 10px;
  padding: 10px 13px; border-bottom: 1px solid #e6e6e7;
}
.ov-card-head strong { font-size: 13px; color: #24242d; }
.ov-card-head span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.ov-head-tag { margin-left: auto; }
.ov-card-body { padding: 13px; }

.ov-funnel-row { display: grid; grid-template-columns: 96px 1fr 62px; align-items: center; gap: 11px; margin-bottom: 9px; }
.ov-funnel-name { font-size: 12px; color: #50505b; text-align: right; }
.ov-funnel-bar { height: 26px; border-radius: 6px; background: #f1f1f2; overflow: hidden; }
.ov-funnel-bar i {
  display: flex; align-items: center; height: 100%; padding-left: 9px;
  border-radius: 6px; color: #fff; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); font-weight: 600; font-style: normal;
  transition: width 0.8s ease;
}
.ov-funnel-conv { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }

.ov-notes { display: flex; flex-direction: column; gap: 10px; }
.ov-note { display: flex; gap: 9px; padding: 10px 12px; border-radius: 6px; font-size: 12px; line-height: 1.65; }
.ov-note .el-icon { margin-top: 3px; }
.ov-note.ai { background: rgba(124, 92, 240, 0.08); color: #4a3f7a; }
.ov-note.blue { background: #f0f6ff; color: #0066f2; }
.ov-note.warn { background: #fbf4e2; color: #8a6a00; }

.ov-rate { display: flex; align-items: center; gap: 8px; }
.ov-rate :deep(.el-progress) { flex: 1; }
.ov-rate span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #50505b; width: 34px; text-align: right; }

@media (max-width: 1280px) { .ov-kpis { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 767px) { .ov-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } .ov-grid { grid-template-columns: minmax(0, 1fr); } }
</style>
