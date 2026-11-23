<script setup>
import ExecutionDemoPanel from '../../interview/ExecutionDemoPanel.vue'
import { replayRequested } from '../../../utils/interviewScenario.js'
import { executionState } from '../../../composables/useInterviewExecution.js'
import { executionDetail, executionIdentity } from '../../../utils/interviewExecutionRoutes.js'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { projectRows } from '../../../data/projectManagement.js'
import { useWorkspaceProject } from '../../../composables/useWorkspaceProject.js'
import ProjectDetailPanel from '../../project-management/ProjectDetailPanel.vue'
import ProjectClosingPanel from '../ProjectClosingPanel.vue'
import ProjectArchivePanel from '../ProjectArchivePanel.vue'
import { hasUniqueMeetingProject } from '../../../utils/meetingScope.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { defaultRolePermissionKeys } from '../../../data/platformManagement.js'

/**
 * 阶段管理 · 项目阶段管理
 *
 * 「阶段与里程碑」的内容与「项目管理 → 项目列表 → 详情」抽屉**完全同源**
 * （共用 `ProjectDetailPanel`）—— 里程碑的判定、门控、登记、双签、下游联动逻辑
 * 都只写一份，否则两个入口的行为迟早会不一致。
 *
 * 「结题关中心」「归档管理」原是两个独立子菜单，内容已并入本页：
 * 它们就是项目生命周期末段（结题关中心 → 归档）的展开，拆成平级菜单
 * 反而让「阶段」这条主线断了。
 *
 * 本页**只管理当前所在项目**（工作区项目），不提供切换 ——
 * 阶段与里程碑都是项目内的上下文，跨项目切换会让「当前项目」的语义含糊。
 * 需要看别的项目时从项目管理进对应工作区即可。
 */
const { projectId, projectNo: workspaceProjectNo } = useWorkspaceProject()
const { role } = useRoleManagement()
const editable = computed(() => (defaultRolePermissionKeys[role.value] || []).includes('closing.stage.edit'))

/** 工作区项目对应的完整项目行（面板需要 sponsor / phase / progress 等字段） */
const current = computed(() =>
  hasUniqueMeetingProject(projectRows, projectId.value, workspaceProjectNo.value)
    ? projectRows.find(p => String(p.id) === String(projectId.value)) || null
    : null
)

const interviewCase = computed(() => current.value?.projectNo === executionIdentity.projectNo &&
  projectId.value === executionIdentity.projectId)
const route = useRoute()
const router = useRouter()
const tabs = ['stage', 'closing', 'archive']
const activeTab = computed({
  get: () => tabs.includes(route.query.stageTab) ? route.query.stageTab : 'stage',
  set: tab => {
    if (!tabs.includes(tab) || tab === activeTab.value) return
    const { stageTab, ...query } = route.query
    if (query.detail === executionDetail) {
      delete query.detail
      delete query.record
      delete query.check
    }
    router.push({ query: { ...query, ...(tab === 'stage' ? {} : { stageTab: tab }) } })
  }
})
</script>

<template>
  <PageFrame class="stage-view">
    <PageHeader title="阶段、关中心与归档" />
    <div class="stage-body">
      <template v-if="current">
        <el-tabs v-model="activeTab" class="stage-tabs">
          <el-tab-pane label="阶段与里程碑" name="stage">
            <ProjectDetailPanel :key="current.projectNo" :project="current" :editable="editable" :active="activeTab === 'stage'" />
          </el-tab-pane>
          <el-tab-pane label="结题关中心" name="closing">
            <ExecutionDemoPanel v-if="interviewCase && activeTab === 'closing'" page="closing" embedded />
            <ProjectClosingPanel v-if="!interviewCase" :key="current.projectNo" :project="current" :editable="editable" :active="activeTab === 'closing'" />
            <details v-else-if="executionState.day === 'execution' && !route.query.detail && !replayRequested(route)" class="stage-existing">
              <summary>查看既有项目结题资料</summary>
              <ProjectClosingPanel :project="current" :editable="editable" :active="activeTab === 'closing'" />
            </details>
          </el-tab-pane>
          <el-tab-pane label="归档管理" name="archive">
            <ExecutionDemoPanel v-if="interviewCase && activeTab === 'archive'" page="projectArchive" embedded />
            <ProjectArchivePanel :key="current.projectNo" :project="current" :editable="editable" :active="activeTab === 'archive'" />
          </el-tab-pane>
        </el-tabs>
      </template>
      <el-empty v-else description="当前项目不存在、编号不唯一或暂无阶段数据" />
    </div>
  </PageFrame>
</template>

<style scoped>
.stage-view { height: 100%; min-height: 0; display: flex; flex-direction: column; }
.stage-body {
  flex: 1; min-height: 0; overflow: auto;
  background: #fff; border: 1px solid var(--ctms-border); border-radius: 6px;
  padding: 8px 18px 16px;
}
.stage-existing { margin: 16px; }
.stage-existing > summary { cursor: pointer; }
/* 页签本身不占额外高度，内容区独立滚动 */
.stage-tabs :deep(.el-tabs__header) { margin-bottom: 12px; }
</style>
