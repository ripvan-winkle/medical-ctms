<script setup>
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { computed, onMounted, ref, watch } from 'vue'
import { Refresh, Clock, ArrowRight, DataAnalysis, List, Document } from '@element-plus/icons-vue'
import flowableApi from '../../../api/flowableApi.js'
import { PROJECT_STAGES } from '../../../data/projectManagement.js'
import PmStatusTag from '../common/PmStatusTag.vue'

/**
 * 项目概览
 *
 * 「待办与审批」直接取自 Flowable 引擎（与「立项审批」页同源），
 * 而非另维护一份静态待办队列 —— 避免同一业务概念出现两套数据，
 * 也保证点击待办能真正进入引擎审批。
 */
const props = defineProps({
  stats: { type: Array, default: () => [] },
  projects: { type: Array, default: () => [] },
  keyword: { type: String, default: '' },
  audits: { type: Array, default: () => [] },
  canViewApplication: Boolean
})

const emit = defineEmits([
  'update:keyword',
  'reset',
  'show-detail',
  'open-approval',
  'open-interview-evidence',
  'goto-approval'
])

const PROCESS_KEY = 'CTMS_ProjectApproval'
const engineTasks = ref([])
const loading = ref(false)

async function loadTasks() {
  loading.value = true
  try {
    const res = await flowableApi.listTasks({ processDefinitionKey: PROCESS_KEY })
    engineTasks.value = res.data || []
  } catch (e) {
    engineTasks.value = []
  } finally {
    loading.value = false
  }
}
onMounted(loadTasks)

/** 引擎任务 → 概览待办展示结构 */
const draftKeyword = ref(props.keyword)
watch(() => props.keyword, value => { draftKeyword.value = value })

const todos = computed(() => engineTasks.value
  .filter(t => t.status !== '已完成')
  .slice(0, 3)
  .map(t => ({
    id: t.id,
    projectName: t.businessName || t.businessKey,
    currentNode: t.name,
    status: t.status,
    waitingHours: waitingHours(t.createTime),
    raw: t
  })))

/** 已等待小时数（按任务创建时间推算） */
function waitingHours(createTime) {
  if (!createTime) return 0
  const d = new Date(String(createTime).replace(/-/g, '/'))
  if (isNaN(d.getTime())) return 0
  return Math.max(0, Math.round((Date.now() - d.getTime()) / 3600000 * 10) / 10)
}

/**
 * 顶部指标
 *
 * 「待审批」用**流程引擎的待办数**覆盖 —— 「立项审批」页与下方「待办与审批」面板都读引擎，
 * 统计若另取一份数据源就又会不一致（原先写死的 42/7/9/13 正是这么来的）。
 */
const metrics = computed(() => props.stats.map(item =>
  item.label === '待审批'
    ? { ...item, value: engineTasks.value.filter(t => t.status !== '已完成').length }
    : item
))

/**
 * 表格里的迷你阶段流程条：该项目在三个阶段上的位置
 *
 * 原「阶段跟踪」菜单已并入本页 —— 阶段统计进上方指标，阶段流程进这张表。
 */
function stageSteps(phase) {
  const cur = PROJECT_STAGES.findIndex(s => s.key === phase)
  return PROJECT_STAGES.map((s, i) => ({
    key: s.key,
    status: i < cur ? 'passed' : (i === cur ? 'current' : 'pending')
  }))
}
</script>

<template>
  <PageFrame kind="overview" id="overview" class="pm-block">
    <PageHeader title="项目概览">
      <template v-if="canViewApplication" #actions>
        <el-button type="primary" @click="emit('open-interview-evidence')">查看 001 合成立项证据</el-button>
      </template>
    </PageHeader>
    <div class="pm-metrics">
      <el-card v-for="item in metrics" :key="item.label" class="metric-box" shadow="always" :body-style="{ padding: '12px 16px' }">
        <div class="metric-label">{{ item.label }}</div>
        <div class="metric-value">{{ item.value }}</div>
        <div class="metric-note">{{ item.note }}</div>
      </el-card>
    </div>

    <div class="overview-grid">
      <div class="panel project-list-panel">
        <div class="panel-head">
          <div class="overview-title">
            <el-icon><DataAnalysis /></el-icon>
            <strong>项目运行总览</strong>
            <span class="panel-note">统一查看立项、实施与关中心项目</span>
          </div>
          <div class="compact-actions">
            <el-input
              v-model="draftKeyword"
              placeholder="项目名称/编号/申办方"
              clearable
              style="width:240px"
            />
            <el-button type="primary" @click="emit('update:keyword', draftKeyword)">确定</el-button>
            <el-button :icon="Refresh" @click="draftKeyword = ''; emit('reset')">重置</el-button>
          </div>
        </div>
        <TableScrollRegion class="overview-content" label="项目概览列表">
        <el-table data-ctms-table-id="2561181d-1"
          :data="projects"
          border
          size="small"
          max-height="330"
          highlight-current-row
        >
          <el-table-column prop="projectNo" label="项目编号" width="118" />
          <el-table-column prop="name" label="项目名称" min-width="210" show-overflow-tooltip />
          <el-table-column prop="sponsor" label="申办方" min-width="140" show-overflow-tooltip />
          <el-table-column prop="department" label="专业科室" width="92" />
          <el-table-column prop="pi" label="PI" width="78" />
          <el-table-column label="阶段流程" width="176">
            <template #default="scope">
              <!-- 阶段条与阶段名同一行：分两行会把行高撑到 69px，超出设计规范的 48px -->
              <div class="stage-mini">
                <template v-for="(st, i) in stageSteps(scope.row.phase)" :key="st.key">
                  <span class="stage-mini-dot" :class="`is-${st.status}`" :title="st.key">{{ i + 1 }}</span>
                  <span v-if="i < 2" class="stage-mini-line" :class="{ on: st.status === 'passed' }"></span>
                </template>
                <span class="stage-mini-label">{{ scope.row.phase }}</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="进度" width="130">
            <template #default="scope"><el-progress :percentage="scope.row.progress" :stroke-width="8"><span class="ctms-progress-value">{{ scope.row.progress }}%</span></el-progress></template>
          </el-table-column>
          <el-table-column label="操作" width="96" fixed="right">
            <template #default="scope">
              <el-button type="primary" text   @click="emit('show-detail', '项目详情', scope.row)">查看</el-button>
            </template>
          </el-table-column>
        </el-table>
        </TableScrollRegion>
      </div>
    </div>

    <div class="overview-grid bottom-grid">
      <div class="panel">
        <div class="panel-head">
          <div class="overview-title"><el-icon><List /></el-icon><strong>待办与审批</strong></div>
          <el-button link type="primary" @click="emit('goto-approval')">进入审批中心</el-button>
        </div>
        <div v-loading="loading" class="todo-list overview-content">
          <div
            v-for="item in todos"
            :key="item.id"
            class="todo-row"
            @click="emit('open-approval', item.raw)"
          >
            <el-icon><Clock /></el-icon>
            <div>
              <b>{{ item.projectName }}</b>
              <span>{{ item.currentNode }} · 已等待 {{ item.waitingHours }} 小时</span>
            </div>
            <PmStatusTag :value="item.status" />
            <el-icon><ArrowRight /></el-icon>
          </div>
          <el-empty v-if="!loading && !todos.length" description="暂无待办审批" :image-size="60" />
        </div>
      </div>

      <div class="panel">
        <div class="panel-head">
          <div class="overview-title"><el-icon><Document /></el-icon><strong>最近操作留痕</strong></div>
          <span class="panel-note">关键操作审计示例</span>
        </div>
        <TableScrollRegion class="overview-content" label="项目操作审计">
        <el-table data-ctms-table-id="2561181d-2" :data="audits.slice(0, 4)" size="small" max-height="190">
          <el-table-column prop="time" label="时间" width="150" />
          <el-table-column prop="user" label="操作人" width="90" />
          <el-table-column prop="action" label="操作" min-width="145" />
          <el-table-column prop="object" label="对象" min-width="150" show-overflow-tooltip />
        </el-table>
        </TableScrollRegion>
      </div>
    </div>
  </PageFrame>
</template>

<style scoped>
#overview { padding-bottom: 20px; }
.bottom-grid .panel { display: grid; grid-template-rows: subgrid; grid-row: span 2; }
.bottom-grid .overview-content { align-self: stretch; }
.overview-grid .panel { min-width: 0; margin-top: 0; border: 0; background: transparent; }
.overview-grid.bottom-grid { margin-top: 24px; }
.overview-grid .panel-head { min-height: 54px; padding: 0 0 12px; border: 0; background: transparent; flex-wrap: wrap; }
.overview-title { display: flex; align-items: center; gap: 9px; color: var(--ctms-text-1); }
.overview-title > .el-icon { color: #91a3ba; font-size: 20px; }
.overview-title strong { font-size: 16px; }
.overview-grid .panel-note { margin-left: 0; }
.overview-content { overflow: hidden; border: 1px solid var(--ctms-border); border-radius: 10px; background: #fff; }
.todo-list.overview-content { padding: 0; min-height: 190px; }
.todo-list :deep(.todo-row) { min-height: 62px; padding: 10px 16px; }
@media (max-width: 767px) {
  .overview-grid .panel-head { align-items: flex-start; }
  .overview-title { flex-wrap: wrap; }
  .overview-grid .compact-actions { flex-wrap: wrap; }
  .overview-grid .compact-actions :deep(.el-input) { max-width: 100%; }
  .overview-grid.bottom-grid { grid-template-columns: minmax(0, 1fr); }
}
</style>
