<script setup>
import PageFrame from '../../common/PageFrame.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Download, Search, DataAnalysis } from '@element-plus/icons-vue'
import PmSectionHeader from '../common/PmSectionHeader.vue'
import PmStatusTag from '../common/PmStatusTag.vue'
import ReportChart from '../../report-designer/ReportChart.vue'
import ReportDesignerDialog from '../dialogs/ReportDesignerDialog.vue'
import { loadReportDesign, sourceById } from '../../../data/reportDesigner.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { keepItem } from '../../../composables/useMenuAccess.js'

const props = defineProps({
  rows: { type: Array, default: () => [] },
  filter: { type: Object, required: true }
})
const emit = defineEmits(['export'])

/* ---------- 自定义报表（设计器产出，localStorage 持久化） ---------- */
const reportBlocks = ref(loadReportDesign())
const route = useRoute()
const router = useRouter()
const { role } = useRoleManagement()
const designerVisible = computed(() => route.query.detail === 'report-designer')
const designerAllowed = computed(() => keepItem(role.value, 'project', { key: 'report' }))
const designerContext = ref(null)
watch([designerVisible, designerAllowed], ([open, allowed]) => {
  if (!open) { designerContext.value = null; return }
  if (!designerContext.value && allowed) {
    reportBlocks.value = loadReportDesign()
    designerContext.value = { role: role.value, snapshot: JSON.stringify(reportBlocks.value) }
  }
}, { immediate: true, flush: 'sync' })
const designerAvailable = computed(() => !!designerContext.value && designerAllowed.value && designerContext.value.role === role.value)
function canSaveDesigner() {
  return designerVisible.value && designerAvailable.value && designerContext.value.snapshot === JSON.stringify(loadReportDesign())
}
function openDesigner() { if (designerAllowed.value) router.push({ query: { ...route.query, detail: 'report-designer', mode: 'edit' } }) }
function closeDesigner() {
  const { detail, record, tab, mode, ...query } = route.query
  router.replace({ query })
}

function onDesignerSave(blocks) {
  reportBlocks.value = blocks
}

/** 明细表数据源用统计页实时行，其余为静态 mock */
function sourceFor(sourceId) {
  const s = sourceById(sourceId)
  if (!s) return null
  if (sourceId === 'project-list') {
    return { ...s, rows: props.rows.map(r => ({
      applicationId: r.applicationId, projectName: r.projectName,
      sponsor: r.sponsor, department: r.department, status: r.status
    })) }
  }
  return s
}

/**
 * 显式统计模式：筛选项先落草稿，点「统计」才写回 filter 触发重算。
 * 原先为实时筛选，「统计」按钮点了不生效（死交互）。
 */
const draft = reactive({
  dateRange: props.filter.dateRange || null,
  department: props.filter.department || '',
  status: props.filter.status || ''
})

watch(() => props.filter, f => {
  draft.dateRange = f.dateRange || null
  draft.department = f.department || ''
  draft.status = f.status || ''
}, { deep: true })

async function runStat() {
  props.filter.dateRange = draft.dateRange
  props.filter.department = draft.department
  props.filter.status = draft.status
  const parts = []
  if (draft.dateRange && draft.dateRange.length === 2) parts.push(`${draft.dateRange[0]} ~ ${draft.dateRange[1]}`)
  if (draft.department) parts.push(`科室：${draft.department}`)
  if (draft.status) parts.push(`状态：${draft.status}`)
  await nextTick()
  ElMessage.success(`已按${parts.length ? parts.join('、') : '全部条件'}统计，共 ${props.rows.length} 个项目`)
}
</script>

<template>
  <PageFrame v-show="!designerVisible" id="report" class="pm-block">
    <PmSectionHeader title="立项统计导出" description="实时查看和导出待受理/审批项目统计表，支持按科室、状态和时间筛选。">
      <template #actions>
        <el-button :icon="DataAnalysis" @click="openDesigner">设计报表</el-button>
        <el-button type="primary" :icon="Download" @click="emit('export')">导出统计表</el-button>
      </template>
    </PmSectionHeader>

    <div class="report-filter">
      <el-date-picker v-model="draft.dateRange" type="daterange" value-format="YYYY-MM-DD" start-placeholder="提交开始日期" end-placeholder="提交结束日期" />
      <el-select v-model="draft.department" placeholder="专业科室" clearable>
        <el-option v-for="d in ['肿瘤科','血液科','心内科','感染科','内分泌科']" :key="d" :label="d" :value="d" />
      </el-select>
      <el-select v-model="draft.status" placeholder="状态" clearable>
        <el-option v-for="s in ['待受理','审批中','已退回','已通过']" :key="s" :label="s" :value="s" />
      </el-select>
      <el-button type="primary" :icon="Search" @click="runStat">统计</el-button>
    </div>

    <div class="report-cards">
      <div><span>当前结果</span><b>{{ rows.length }}</b><small>个项目</small></div>
      <div><span>平均受理耗时（演示）</span><b>6.8</b><small>小时</small></div>
      <div><span>平均审批周期（演示）</span><b>1.9</b><small>工作日</small></div>
      <div><span>一次通过率（演示）</span><b>86.7%</b><small>近30天</small></div>
    </div>

    <!-- 自定义报表（设计器产出） -->
    <div v-if="reportBlocks.length" class="report-design">
      <div class="report-design-head">
        <span>自定义报表</span>
        <small>共 {{ reportBlocks.length }} 个图表块 · <el-button link type="primary" size="small" @click="openDesigner">调整布局</el-button></small>
      </div>
      <div class="report-design-grid">
        <div v-for="blk in reportBlocks" :key="blk.id" class="report-design-blk" :class="{ span2: blk.span === 2 }">
          <div class="report-design-blk-head"><b>{{ blk.title }}</b></div>
          <ReportChart :type="blk.type" :source="sourceFor(blk.sourceId)" />
        </div>
      </div>
    </div>

    <div class="panel no-top-margin">
      <TableScrollRegion label="立项统计明细">
      <el-table data-ctms-table-id="6b973aac-1" :data="rows" border size="small" max-height="420">
        <el-table-column prop="applicationId" label="申请编号" width="135" />
        <el-table-column prop="projectName" label="项目名称" min-width="270" />
        <el-table-column prop="sponsor" label="申办方" width="145" />
        <el-table-column prop="department" label="科室" width="95" />
        <el-table-column prop="pi" label="PI" width="80" />
        <el-table-column prop="submittedAt" label="提交日期" width="115" />
        <el-table-column prop="currentNode" label="当前节点" width="170" />
        <el-table-column prop="elapsed" label="流转耗时" width="105" />
        <el-table-column prop="status" label="状态" width="100"><template #default="scope"><PmStatusTag :value="scope.row.status" /></template></el-table-column>
      </el-table>
      </TableScrollRegion>
    </div>

  </PageFrame>
  <section v-if="designerVisible" class="report-designer-page">
    <ReportDesignerDialog v-if="designerContext" v-show="designerAvailable" :inert="!designerAvailable || undefined" :model-value="true" :blocks="reportBlocks" :stat-rows="rows" :can-save="canSaveDesigner" @update:model-value="closeDesigner" @save="onDesignerSave" />
    <div v-if="!designerAvailable"><el-button link type="primary" @click="closeDesigner">← 返回统计报表</el-button><el-empty description="角色或权限已变化，恢复原角色后可继续编辑" /></div>
  </section>
</template>

<style scoped>
.report-cards small { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.report-design { margin-top: 16px; }
.report-design-head { display: flex; align-items: baseline; gap: 10px; margin-bottom: 10px; }
.report-design-head span { font-size: 14px; font-weight: 600; color: #24242d; }
.report-design-head small { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.report-design-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.report-design-blk {
  border: 1px solid #e6e6e7; border-radius: 6px; padding: 10px 12px; background: #fff;
}
.report-design-blk.span2 { grid-column: span 2; }
.report-design-blk-head { margin-bottom: 4px; }
.report-design-blk-head b { font-size: 13px; color: #24242d; }
@media (max-width: 1100px) {
  .report-design-grid { grid-template-columns: 1fr; }
  .report-design-blk.span2 { grid-column: span 1; }
}
</style>
