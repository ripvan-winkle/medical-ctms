<script setup>
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { computed } from 'vue'
import { candidateInScope } from '../../../utils/recruitmentScope.js'
import { candidates } from '../../../composables/useRecruitmentCandidates.js'

const props = defineProps({ projectNo: { type: String, default: 'CTMS-2026-001' }, standalone: Boolean })

/** 与筛选工作台、待我审核共用同一份候选数据 —— 审核结果会实时反映在这里 */
const rows = computed(() => candidates.value.filter(r => candidateInScope(r, props.projectNo, props.standalone)))

const kpis = computed(() => {
  const list = rows.value
  return [
    { label: '已推荐', value: list.length, unit: '例' },
    { label: '待审核', value: list.filter(r => r.status === '待审核').length, unit: '例' },
    { label: '已转入试验参与者', value: list.filter(r => r.subjectScreenNo).length, unit: '例' },
    { label: '已驳回', value: list.filter(r => r.status === '已驳回').length, unit: '例' }
  ]
})

function stageType(status) {
  if (status === '已通过') return 'success'
  if (status === '已驳回') return 'danger'
  if (status === '待审核') return 'warning'
  return 'info'
}

/** 下一步说明：把「审核结果」与「是否已转入试验参与者管理」讲清楚 */
function nextStep(row) {
  if (row.status === '已通过') {
    return row.subjectScreenNo
      ? `已转入 ${row.enrolledProjectNo || row.projectNo || '已选项目'} · 筛选号 ${row.subjectScreenNo}`
      : '审核通过（历史记录，未经本链路转入）'
  }
  if (row.status === '已驳回') return row.reviewOpinion || '审核驳回'
  return '等待 PI 审核，通过后自动转入试验参与者管理'
}
</script>

<template>
  <PageFrame class="mr-view">
    <PageHeader title="我的推荐" />
    <div class="mr-kpis">
      <div v-for="k in kpis" :key="k.label" class="mr-kpi">
        <span>{{ k.label }}</span>
        <b>{{ k.value }}<em>{{ k.unit }}</em></b>
      </div>
    </div>

    <div class="mr-card">
      <div class="mr-card-head"><strong>推荐与入组跟进</strong><span>共 {{ rows.length }} 例</span></div>
      <TableScrollRegion label="推荐与入组跟进">
      <el-table data-ctms-table-id="219c691f-1" :data="rows" border stripe size="small" class="project-display-table" max-height="max(240px, calc(100vh - 300px))">
        <el-table-column type="index" label="序号" width="58" align="center" />
        <el-table-column prop="candidateNo" label="候选编号" width="150" />
        <el-table-column prop="maskedName" label="患者" width="82" align="center" />
        <el-table-column label="基本信息" width="140">
          <template #default="scope">{{ scope.row.age }}岁/{{ scope.row.sex }} · {{ scope.row.source }}</template>
        </el-table-column>
        <el-table-column prop="diagnosis" label="主要诊断" min-width="150" show-overflow-tooltip />
        <el-table-column prop="criteriaGroupName" label="匹配条件组" min-width="170" show-overflow-tooltip />
        <el-table-column label="匹配度" width="88" align="center">
          <template #default="scope"><strong>{{ scope.row.score }}%</strong></template>
        </el-table-column>
        <el-table-column prop="addedAt" label="推荐时间" width="150" />
        <el-table-column prop="pi" label="PI" width="88" align="center" />
        <el-table-column label="试验参与者" width="118" align="center">
          <template #default="scope">
            <el-tag v-if="scope.row.subjectScreenNo" type="success" effect="plain" size="small">
              {{ scope.row.subjectScreenNo }}
            </el-tag>
            <span v-else>—</span>
          </template>
        </el-table-column>
        <el-table-column label="当前阶段" width="106" align="center" fixed="right">
          <template #default="scope">
            <el-tag :type="stageType(scope.row.status)" effect="plain" size="small">{{ scope.row.status }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="下一步" min-width="210" show-overflow-tooltip fixed="right">
          <template #default="scope">{{ nextStep(scope.row) }}</template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>
    </div>
  </PageFrame>
</template>

<style scoped>
.mr-view { height: 100%; min-height: 0; overflow: auto; display: flex; flex-direction: column; gap: 12px; }
.mr-kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
.mr-kpi { background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; padding: 12px 14px; }
.mr-kpi span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.mr-kpi b { display: block; margin-top: 6px; font-size: 22px; color: #24242d; }
.mr-kpi b em { font-style: normal; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); margin-left: 3px; font-weight: 400; }
.mr-card { background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; overflow: hidden; }
.mr-card-head { display: flex; align-items: center; gap: 10px; padding: 10px 13px; border-bottom: 1px solid #e6e6e7; }
.mr-card-head strong { font-size: 13px; color: #24242d; }
.mr-card-head span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }

@media (max-width: 1280px) { .mr-kpis { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 767px) { .mr-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
