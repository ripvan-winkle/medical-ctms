<script setup>
import PageHeader from '../../components/common/PageHeader.vue'
import PageFrame from '../../components/common/PageFrame.vue'
import PaginationScrollRegion from '../common/PaginationScrollRegion.vue'
import { computed, reactive, ref, toRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Search, Plus, Grid, List } from '@element-plus/icons-vue'
import { projectRows } from '../../data/projectManagement.js'
import { milestonesOf as computeMilestones } from '../../data/milestones.js'
import { findProjectById } from '../../utils/projectRecord.js'
import ProjectDetailPanel from './ProjectDetailPanel.vue'
import SearchPanel from '../common/SearchPanel.vue'
import TableScrollRegion from '../common/TableScrollRegion.vue'
import { useListPagination } from '../../composables/useListPagination.js'
import { useRoleListState } from '../../composables/useRoleListState.js'
import { useRoleManagement } from '../../composables/useRoleManagement.js'
import { currentAccount, defaultRolePermissionKeys } from '../../data/platformManagement.js'

/**
 * 审批入口统一到「立项审批」页（由 Flowable 引擎驱动）。
 * 本页不再维护一份本地审批流——此前 row.approvalFlow 是静态数据、
 * 完全不调用引擎，与立项审批页的待办互不同步。
 */
const props = defineProps({ allowed: { type: Boolean, default: true }, canCreateApplication: { type: Boolean, default: true } })
defineEmits(['create-application', 'enter-project', 'open-approval'])

/**
 * 筛选：**草稿 + 已应用** 两段式（对齐规范 p6 的显式提交）
 * 面板里改的是 draft，点「查询」才写进 applied；「重置」清空两者。
 * 原来是直接绑定 keyword/phase/status（输入即筛选）—— 与规范的「查询」按钮语义不符。
 */
const EMPTY_FILTER = { keyword: '', phase: '', status: '' }
const applied = reactive({ ...EMPTY_FILTER })
const draft = reactive({ ...EMPTY_FILTER })

/** 搜索面板默认展开（规范 p6 展示的就是展开态），可折叠 */
const searchOpen = ref(true)

function applyFilter() { Object.assign(applied, draft) }
function resetFilter() {
  Object.assign(draft, EMPTY_FILTER)
  Object.assign(applied, EMPTY_FILTER)
}

/**
 * 视图模式：表格 / 卡片（规范「课题管理」两种视图，默认表格）
 * 存 localStorage，刷新后保持。
 */
const VIEW_KEY = 'ctms_project_view_mode'
const viewMode = ref(localStorage.getItem(VIEW_KEY) || 'table')
function switchView(mode) {
  viewMode.value = mode
  try { localStorage.setItem(VIEW_KEY, mode) } catch { /* ignore */ }
}
/**
 * 直接引用响应式的 projectRows（模块级单例），**不要再 map 复制一份** ——
 * 复制会让「项目列表」与其它页面（工作区 / 工作台 / 项目档案…）变成两套数据，
 * 新建的项目只在列表页可见、点进去却找不到。
 */
const projects = projectRows

const phaseOptions = ['立项阶段', '实施阶段', '关中心阶段']
const statusOptions = ['待审批', '审批通过', '已驳回', '进行中', '关中心']

const rows = computed(() => {
  const key = applied.keyword.trim().toLowerCase()
  return projects.filter((item) => {
    const matchKeyword = !key || [
      item.projectNo,
      item.name,
      item.shortName,
      item.sponsor,
      item.cro,
      item.pi,
      item.department
    ].some((value) => String(value || '').toLowerCase().includes(key))

    const matchPhase = !applied.phase || item.phase === applied.phase
    const matchStatus = !applied.status || item.status === applied.status
    return matchKeyword && matchPhase && matchStatus
  })
})

const { currentPage, pageSize, pagedRows, total } = useListPagination(rows)
const { role } = useRoleManagement()
useRoleListState(role, JSON.stringify([currentAccount, 'hospital', 'project', 'project']), {
  ...Object.fromEntries(Object.keys(EMPTY_FILTER).map(key => [`applied.${key}`, toRef(applied, key)])),
  ...Object.fromEntries(Object.keys(EMPTY_FILTER).map(key => [`draft.${key}`, toRef(draft, key)])),
  searchOpen, currentPage, pageSize
}, total)

/* ---------- 里程碑 ---------- */
/** 基准日（Mock 固定，避免每次渲染结果漂移） */
const TODAY = '2026-09-18'
/** 里程碑确认人（原型固定为机构办当前用户） */
const CURRENT_OPERATOR = '钱某（机构办）'

/**
 * 由「计划 / 实际 / 已完成数」推导每个节点的状态。
 * 区分两种偏差，避免把「晚几天完成」误报成项目延期：
 *   · overdue（逾期）：计划日期已过但**尚未完成** —— 需重点跟进
 *   · slipped（滞后完成）：已完成但实际晚于计划 —— 记录偏差，不告警
 */
/**
 * 里程碑由「规则注册表 + 入组数据」推导（见 data/milestones.js）
 *
 * 状态可能是：已完成 / 待确认 / 进行中 / 未开始。
 * 「待确认」= 已达阈值但需责任人确认才落定（末例入组属此类）。
 */
function milestonesOf(projectNo) {
  return computeMilestones(projectNo)
}


/** 逾期（未完成且已过期）的节点数 —— KPI 与列表列用这个 */
function overdueCount(projectNo) {
  return milestonesOf(projectNo).filter(m => m.overdue).length
}

/* ---------- 概览指标 ---------- */
const kpis = computed(() => {
  const list = projects
  const overdueProjects = list.filter(p => overdueCount(p.projectNo) > 0).length
  return {
    total: list.length,
    initiating: list.filter(p => p.phase === '立项阶段').length,
    ongoing: list.filter(p => p.phase === '实施阶段').length,
    closing: list.filter(p => p.phase === '关中心阶段').length,
    overdue: overdueProjects
  }
})

/* ---------- 项目详情（阶段流转 + 里程碑 + 团队） ---------- */
const route = useRoute()
const router = useRouter()
const detailVisible = computed(() => route.query.detail === 'project')
const activeProject = computed(() => {
  const id = String(route.query.record || '')
  return detailVisible.value && props.allowed ? findProjectById(projects, id) : null
})
function openDetail(row) {
  if (row?.id == null) return
  router.push({ query: { ...route.query, detail: 'project', record: String(row.id) } })
}
function closeDetail() {
  const { detail, record, tab, mode, ...query } = route.query
  router.replace({ query })
}

function addProject(project) {
  projects.unshift({
    ...project,
    approvalFlow: project.approvalFlow ? project.approvalFlow.map((step) => ({ ...step })) : [],
    applicationDocuments: project.applicationDocuments ? project.applicationDocuments.map((item) => ({ ...item })) : []
  })
  currentPage.value = 1
}

/** 受理后回填项目编号，让项目台账与立项申请列表保持一致 */
function updateProjectNo(projectName, projectNo) {
  const p = projects.find(x => x.name === projectName)
  if (p) p.projectNo = projectNo
}

defineExpose({ addProject, updateProjectNo })

function statusType(value) {
  if (value === '进行中' || value === '审批通过') return 'success'
  if (value === '待审批') return 'warning'
  if (value === '已驳回') return 'danger'
  if (value === '关中心') return 'info'
  return 'info'
}

</script>

<template>
  <PageFrame v-show="!detailVisible" class="project-table-wrap">
    <PageHeader title="项目列表">
      <template #description>共 {{ rows.length }} 条</template>
    </PageHeader>
    <!-- 概览指标 -->
    <div class="project-kpis">
      <div class="project-kpi"><span>项目总数</span><b>{{ kpis.total }}<em>个</em></b></div>
      <div class="project-kpi"><span>立项阶段</span><b>{{ kpis.initiating }}<em>个</em></b></div>
      <div class="project-kpi ok"><span>实施阶段（在研）</span><b>{{ kpis.ongoing }}<em>个</em></b></div>
      <div class="project-kpi"><span>关中心阶段</span><b>{{ kpis.closing }}<em>个</em></b></div>
      <div class="project-kpi" :class="{ danger: kpis.overdue > 0 }">
        <span>里程碑延期</span><b>{{ kpis.overdue }}<em>个</em></b>
      </div>
    </div>

    <div class="project-table-toolbar">
      <div class="project-table-toolbar-right">
        <el-button v-if="canCreateApplication" type="primary" :icon="Plus" @click="$emit('create-application')">立项申请</el-button>
        <!-- 视图切换：表格 / 卡片（对齐规范的图标开关） -->
        <div class="view-switch">
          <button type="button" title="表格视图" :class="{ on: viewMode === 'table' }" @click="switchView('table')">
            <el-icon><List /></el-icon>
          </button>
          <button type="button" title="卡片视图" :class="{ on: viewMode === 'card' }" @click="switchView('card')">
            <el-icon><Grid /></el-icon>
          </button>
        </div>
      </div>
    </div>

    <SearchPanel v-model:open="searchOpen" @query="applyFilter" @reset="resetFilter">
      <el-input
        v-model="draft.keyword"
        clearable
        placeholder="关键词："
        class="project-search-input"
        :prefix-icon="Search"
      />
      <el-select v-if="searchOpen" v-model="draft.phase" clearable placeholder="项目阶段" class="project-filter-select">
        <el-option v-for="item in phaseOptions" :key="item" :label="item" :value="item" />
      </el-select>
      <el-select v-if="searchOpen" v-model="draft.status" clearable placeholder="项目状态" class="project-filter-select">
        <el-option v-for="item in statusOptions" :key="item" :label="item" :value="item" />
      </el-select>
    </SearchPanel>

    <TableScrollRegion v-if="viewMode === 'table'" class="list-table-scroll" label="项目列表">
      <el-table data-ctms-table-id="eac8a7cf-1"
        :data="pagedRows"
        border
        stripe
        height="100%"
        size="small"
        class="project-display-table"
      >
        <el-table-column type="index" label="序号" width="58" align="center" fixed="left" />
        <el-table-column prop="projectNo" label="项目编号" width="138" fixed="left" />
        <el-table-column prop="name" label="项目名称" min-width="310" show-overflow-tooltip />
        <el-table-column prop="shortName" label="项目简称" min-width="160" show-overflow-tooltip />
        <el-table-column label="项目类型" width="220" show-overflow-tooltip>
          <template #default="scope">
            <div>{{ scope.row.type }}</div>
            <div class="project-type-subtext">{{ scope.row.subType || '—' }}</div>
          </template>
        </el-table-column>
        <el-table-column prop="sponsor" label="申办方" min-width="190" show-overflow-tooltip />
        <el-table-column prop="cro" label="CRO" width="130" show-overflow-tooltip />
        <el-table-column prop="pi" label="主要研究者" width="105" />
        <el-table-column prop="department" label="科室" width="100" />
        <el-table-column prop="phase" label="项目阶段" width="110">
          <template #default="scope">
            <span>{{ scope.row.phase }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="startupDate" label="立项日期" width="112" />
        <el-table-column label="项目进度" width="150">
          <template #default="scope">
            <div class="project-progress-cell">
              <el-progress :percentage="scope.row.progress" :stroke-width="6" :show-text="false" />
              <span>{{ scope.row.progress }}%</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="92" fixed="right">
          <template #default="scope">
            <el-tag :type="statusType(scope.row.status)" effect="plain" size="small">
              {{ scope.row.status }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="里程碑" width="110" align="center" fixed="right">
          <template #default="scope">
            <span v-if="overdueCount(scope.row.projectNo)" class="project-late">
              <el-icon><Flag /></el-icon>逾期 {{ overdueCount(scope.row.projectNo) }}
            </span>
            <span v-else class="project-ontrack">正常</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="230" fixed="right">
          <template #default="scope">
            <el-button type="primary" text   size="small" @click="openDetail(scope.row)">详情</el-button>
            <el-button type="primary" text   size="small" @click="$emit('enter-project', scope.row)">进入项目</el-button>
            <!-- 审批统一走「立项审批」页（Flowable 引擎），不再在本页做本地模拟审批 -->
            <el-tooltip content="前往「立项审批」页处理该项目的待办任务（由流程引擎驱动）" placement="top">
              <el-button type="primary" text   size="small" @click="$emit('open-approval', scope.row)">去审批</el-button>
            </el-tooltip>
          </template>
        </el-table-column>
      </el-table>
    </TableScrollRegion>

    <!-- 卡片视图：规范「课题管理」的主视图（auto-fill + minmax(300px,1fr) + 间距 12） -->
    <div v-else class="project-card-scroll">
      <div class="project-card-grid">
        <article v-for="row in pagedRows" :key="row.id" class="pcard" @click="openDetail(row)">
          <h4 class="pcard__title">{{ row.name }}</h4>
          <p class="pcard__no">{{ row.projectNo }} · {{ row.phase }}</p>

          <div class="pcard__stats">
            <div class="pcard__stat">
              <span class="pcard__stat-label">状态</span>
              <el-tag :type="statusType(row.status)" size="small" effect="plain">{{ row.status }}</el-tag>
            </div>
            <div class="pcard__stat">
              <span class="pcard__stat-label">项目进度</span>
              <b class="pcard__stat-value">{{ row.progress }}%</b>
            </div>
          </div>

          <div class="pcard__foot">
            <span>申办方：{{ row.sponsor }}</span>
            <span>PI：{{ row.pi }}</span>
          </div>

          <div class="pcard__ops" @click.stop>
            <el-button link type="primary" size="small" @click="openDetail(row)">详情</el-button>
            <el-button link type="primary" size="small" @click="$emit('enter-project', row)">进入项目</el-button>
          </div>
        </article>
      </div>
    </div>

    <PaginationScrollRegion label="项目">
      <el-pagination
        v-model:current-page="currentPage"
        v-model:page-size="pageSize"
        :page-sizes="[10, 20, 50, 100]"
        :total="rows.length"
        layout="total, sizes, prev, pager, next, jumper"
        small
        background
      />
    </PaginationScrollRegion>

  </PageFrame>
  <PageFrame v-if="detailVisible" kind="workspace" class="project-detail-container">
    <PageHeader :title="activeProject ? `项目详情 · ${activeProject.projectNo}` : '项目详情'">
      <template #actions>
        <el-button link type="primary" @click="closeDetail">← 返回项目列表</el-button>
        <el-button v-if="activeProject" type="primary" @click="$emit('enter-project', activeProject)">进入项目</el-button>
      </template>
    </PageHeader>
    <ProjectDetailPanel v-if="activeProject" :project="activeProject" :editable="allowed && (defaultRolePermissionKeys[role] || []).includes('project.project.edit')" />
    <el-empty v-else description="项目不存在或当前会话中不可用" />
  </PageFrame>
</template>

<style scoped>
.project-detail-container { height: 100%; min-height: 0; overflow: auto; }

.project-kpis {
  flex: 0 0 auto;
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 10px;
  padding: 10px 12px;
  border-bottom: 1px solid #dfe3e8;
  background: #f7f7f8;
}
.project-kpi { background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; padding: 9px 12px; }
.project-kpi.ok b { color: var(--ctms-success); }
.project-kpi.danger b { color: var(--ctms-danger); }
.project-kpi span { font-size: 11.5px; color: #898c95; }
.project-kpi b { display: block; margin-top: 5px; font-size: 20px; color: #24242d; }
.project-kpi b em { font-style: normal; font-size: 11px; color: #898c95; margin-left: 2px; font-weight: 400; }

.project-late { display: inline-flex; align-items: center; gap: 4px; color: #a01838; font-size: 12px; font-weight: 600; }
.project-ontrack { color: #2a8018; font-size: 12px; }

.pd-note span { font-size: 12px; line-height: 1.7; }

/* ---------- 卡片视图（对齐规范 p12/p14） ---------- */
.project-card-scroll {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 12px;
  background: #fff;
}
.project-card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 12px;
}
.pcard {
  background: #fff;
  border: 1px solid var(--ctms-border-light);
  border-radius: var(--ctms-radius-card);
  padding: 16px;
  cursor: pointer;
  transition: border-color .15s, box-shadow .15s;
}
.pcard:hover {
  border-color: var(--ctms-primary-light);
  box-shadow: 0 2px 10px rgba(36, 36, 45, .08);
}
.pcard__title {
  margin: 0 0 4px;
  font-size: var(--ctms-fs-card);
  font-weight: 600;
  color: var(--ctms-text-1);
  line-height: 1.4;
  min-height: 42px;              /* 两行占位，避免卡片高度不一 */
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.pcard__no { margin: 0 0 12px; font-size: var(--ctms-fs-aux); color: var(--ctms-text-3); }
.pcard__stats { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.pcard__stat { background: var(--ctms-fill); border-radius: 6px; padding: 8px 12px; }
.pcard__stat-label { display: block; font-size: var(--ctms-fs-aux); color: var(--ctms-text-3); }
.pcard__stat-value { display: block; margin-top: 2px; font-size: var(--ctms-fs-card); color: var(--ctms-text-1); }
.pcard__foot {
  display: flex; flex-wrap: wrap; gap: 4px 16px;
  margin-top: 12px; padding-top: 12px;
  border-top: 1px solid var(--ctms-border-light);
  font-size: var(--ctms-fs-aux); color: var(--ctms-text-2);
}
.pcard__ops { display: flex; gap: 12px; margin-top: 8px; }

/* 视图切换开关 */
.view-switch {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  flex: 0 0 auto;
}
.view-switch button {
  width: 26px; height: 26px;
  display: inline-flex; align-items: center; justify-content: center;
  border: 1px solid var(--ctms-border-light);
  border-radius: var(--ctms-radius);
  background: #fff; color: var(--ctms-text-3);
  cursor: pointer; transition: color .15s, border-color .15s, background .15s;
}
.view-switch button + button { margin-left: -1px; }
.view-switch button:hover { color: var(--ctms-primary); }
.view-switch button.on {
  color: var(--ctms-primary);
  border-color: var(--ctms-primary-light);
  background: var(--ctms-primary-lighter);
  z-index: 1;
}

@media (max-width: 1280px) { .project-kpis { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 767px) { .project-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
