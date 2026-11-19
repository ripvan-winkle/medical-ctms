<script setup>
import PageFrame from '../../common/PageFrame.vue'
import InterviewEvidencePanel from '../common/InterviewEvidencePanel.vue'
import { useRouter } from 'vue-router'
const router = useRouter()
import ReturnedEvidenceDemo from '../common/ReturnedEvidenceDemo.vue'
import { useRoute } from 'vue-router'
const route = useRoute()
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { Plus } from '@element-plus/icons-vue'
import PmSectionHeader from '../common/PmSectionHeader.vue'
import PmFilterBar from '../common/PmFilterBar.vue'
import PmStatusTag from '../common/PmStatusTag.vue'

const props = defineProps({
  rows: { type: Array, default: () => [] },
  keyword: { type: String, default: '' },
  status: { type: String, default: '' },
  canEdit: { type: Boolean, default: true },
  returnedAllowed: { type: Boolean, default: false }
})
const emit = defineEmits(['update:keyword', 'update:status', 'reset', 'create', 'show-detail', 'scroll-to', 'view', 'edit', 'accept'])
</script>

<template>
  <ReturnedEvidenceDemo v-if="returnedAllowed && route.query.detail !== 'interview-case'" :allowed="returnedAllowed" :application-allowed="true" origin="application" />
  <InterviewEvidencePanel v-if="route.query.detail === 'interview-case'" />
  <PageFrame v-show="route.query.detail !== 'interview-case' && (!(route.query.detail === 'returned-evidence-demo' || (Array.isArray(route.query.detail) && route.query.detail.includes('returned-evidence-demo'))) || !returnedAllowed)" id="application" class="pm-block">
    <PmSectionHeader title="立项申请" description="支持外网线上递交；登记注册类药物临床试验立项信息并进入机构受理。">
      <template #actions><el-button v-if="canEdit" type="primary" :icon="Plus" @click="emit('create')">新建立项申请</el-button></template>
    </PmSectionHeader>
    <div class="panel" style="padding:12px"><span>合成演示 · CTMS-2026-001</span> <el-button link type="primary" @click="router.push({ query: { ...route.query, detail: 'interview-case', record: 'DEMO-APP-001' } })">查看 DEMO-APP-001 立项与启动证据</el-button></div>
    <div class="panel no-top-margin ctms-filter-table">
      <PmFilterBar
      :keyword="keyword"
      :status="status"
      keyword-placeholder="申请编号 / 项目名称 / 申办方"
      status-placeholder="申请状态"
      :status-options="['草稿','待受理','审批中','已退回','已通过']"
      @update:keyword="emit('update:keyword', $event)"
      @update:status="emit('update:status', $event)"
      @reset="emit('reset')"
    />
      <TableScrollRegion label="立项申请列表">
      <el-table data-ctms-table-id="a28b55a8-1" :data="rows" border size="small">
        <!-- 列宽合计需 ≤ 表格可用宽（1600 视口下约 1330px），
             否则固定右侧的「操作」列会压住「完整度」「状态」，导致百分比与状态看不见。 -->
        <el-table-column prop="id" label="申请编号" width="124" />
        <el-table-column prop="projectNo" label="项目编号" width="124" />
        <el-table-column prop="projectName" label="项目名称" min-width="196" show-overflow-tooltip />
        <el-table-column prop="sponsor" label="申办方" width="132" />
        <el-table-column prop="projectType" label="项目类型" width="134" show-overflow-tooltip />
        <el-table-column prop="phase" label="分期" width="74" />
        <el-table-column prop="department" label="专业科室" width="90" />
        <el-table-column prop="pi" label="PI" width="74" />
        <el-table-column prop="source" label="来源" width="98" />
        <el-table-column label="完整度" width="112" fixed="right"><template #default="scope"><el-progress :percentage="scope.row.completeness" :stroke-width="7"><span class="ctms-progress-value">{{ scope.row.completeness }}%</span></el-progress></template></el-table-column>
        <el-table-column prop="status" label="状态" width="90" fixed="right"><template #default="scope"><PmStatusTag :value="scope.row.status" /></template></el-table-column>
        <el-table-column label="操作" width="180" fixed="right">
          <template #default="scope">
            <el-button type="primary" text
              v-if="canEdit && scope.row.status === '待受理'"
              @click="emit('accept', scope.row)"
            >受理</el-button>
            <el-button type="primary" text   @click="emit('view', scope.row)">查看</el-button>
            <el-button type="primary" text
              v-if="canEdit"
              @click="emit('edit', scope.row)"
            >修改</el-button>
          </template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>
    </div>
  </PageFrame>
</template>
