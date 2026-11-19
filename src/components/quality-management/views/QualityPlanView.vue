<script setup>
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { useFilterDraft } from '../../../composables/useFilterDraft.js'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { useRoute, useRouter } from 'vue-router'
import { useWorkspaceProject } from '../../../composables/useWorkspaceProject.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { useRoleListState } from '../../../composables/useRoleListState.js'
import { currentAccount, defaultRolePermissionKeys } from '../../../data/platformManagement.js'
import { keepItem } from '../../../composables/useMenuAccess.js'
import { qualityMenuRoles } from '../../../data/sidebarMenus.js'
import { projectRows } from '../../../data/projectManagement.js'
import { hasUniqueMeetingProject } from '../../../utils/meetingScope.js'
import { Plus, Setting } from '@element-plus/icons-vue'
import { useQualityManagement } from '../../../composables/useQualityManagement.js'
import { qualitySopTemplates } from '../../../data/qualityManagement.js'
import QualityPlanDialog from '../dialogs/QualityPlanDialog.vue'

const {
  projectPlans, projectRecords, problemCatalog, workspaceProjectNo,
  updatePlans, generateTaskFromPlan
} = useQualityManagement()

const route = useRoute(), router = useRouter()
const { projectId } = useWorkspaceProject()
const { role } = useRoleManagement()
const allowed = computed(() => hasUniqueMeetingProject(projectRows, projectId.value, workspaceProjectNo.value) && keepItem(role.value, 'quality', { key: 'plans' }, qualityMenuRoles))
const canEdit = computed(() => allowed.value && (defaultRolePermissionKeys[role.value] || []).includes('quality.plans.edit'))
const planVisibleLocal = computed(() => route.query.detail === 'quality-plan-config')
function openConfig() { if (canEdit.value) router.push({ query: { ...route.query, detail: 'quality-plan-config' } }) }
function closeConfig() { const { detail, record, tab, mode, ...query } = route.query; router.replace({ query }) }
function savePlans(value, snapshot, context) {
  if (!canEdit.value || context?.role !== role.value || context?.project !== workspaceProjectNo.value || !updatePlans(value, snapshot)) ElMessage.warning('项目、角色或计划数据已变化，请重新打开')
}
const keyword = ref('')
useRoleListState(role, computed(() => JSON.stringify([currentAccount, workspaceProjectNo.value, 'quality-plans'])), { keyword })

/** 每个计划已生成多少任务，便于判断计划是否被真正执行 */
const taskCountOf = planNo => projectRecords.value.filter(r => r.planNo === planNo).length

const rows = computed(() => {
  const key = keyword.value.trim().toLowerCase()
  return (allowed.value ? projectPlans.value : []).filter(p => {
    if (!key) return true
    return [p.planNo, p.qualityType, p.checkStage, p.scope, p.owner, p.checker]
      .some(v => String(v || '').toLowerCase().includes(key))
  }).map(p => ({ ...p, taskCount: taskCountOf(p.planNo) }))
})

const sopOf = id => qualitySopTemplates.find(t => t.id === id)

function createTask(plan, context) {
  if (!canEdit.value || (context && (context.role !== role.value || context.project !== workspaceProjectNo.value)) || !generateTaskFromPlan(plan)) return ElMessage.warning('项目、权限或计划已变化，请重新检查')
  ElMessage.success(`已按计划 ${plan.planNo} 生成质控任务，可在「质控任务」中查看`)
}

const { draft: tableFilterDraft, apply: confirmTableFilters } = useFilterDraft({ keyword })
</script>

<template>
  <div class="quality-plan-root">
  <PageFrame v-show="!planVisibleLocal" class="management-table-wrap">
    <PageHeader title="质控计划" />
    <el-alert v-if="!allowed" title="当前项目无法确认或无权访问" type="warning" :closable="false" show-icon />
    <div class="qc-note">
      质控计划是任务的来源：计划定义「查什么、多久查一次、由谁负责」，
      执行时按计划一键生成质控任务。计划调整不影响已生成的任务。
    </div>

    <div class="project-table-toolbar quality-toolbar">
      <div class="project-table-toolbar-left">
        <strong>质控计划</strong>
        <span>共 {{ rows.length }} 条</span>
      </div>
      <div class="project-table-toolbar-right wrap-actions ctms-filter-strip">
        <el-input v-model="tableFilterDraft.keyword" clearable placeholder="计划编号 / 类型 / 阶段 / 负责人" class="management-search quality-search" />
        <el-button type="primary" @click="confirmTableFilters">确定</el-button>
        <el-button v-if="canEdit" type="primary" :icon="Setting" @click="openConfig">计划配置</el-button>
      </div>
    </div>

    <TableScrollRegion class="list-table-scroll" label="质控计划表格">
      <el-table data-ctms-table-id="39e03c5c-1" :data="rows" border stripe height="100%" size="small" class="project-display-table" empty-text="当前项目暂无质控计划">
        <el-table-column type="index" label="序号" width="58" align="center" />
        <el-table-column prop="planNo" label="计划编号" width="128" />
        <el-table-column prop="qualityType" label="质控类型" width="100" />
        <el-table-column prop="checkStage" label="核查阶段" width="100" />
        <el-table-column prop="frequency" label="频次" width="90" />
        <el-table-column prop="scope" label="质控范围" min-width="200" show-overflow-tooltip />
        <el-table-column label="SOP 模板" min-width="180">
          <template #default="s">
            <template v-if="sopOf(s.row.sopTemplateId)">
              <b class="qc-sop-code">{{ sopOf(s.row.sopTemplateId).code }}</b>
              <span class="qc-sop-name">{{ sopOf(s.row.sopTemplateId).name }} {{ sopOf(s.row.sopTemplateId).version }}</span>
            </template>
            <span v-else>—</span>
          </template>
        </el-table-column>
        <el-table-column prop="checker" label="质控负责人" width="104" />
        <el-table-column prop="owner" label="整改责任人" width="100" />
        <el-table-column label="已生成任务" width="100" align="center" fixed="right">
          <template #default="s">
            <el-tag v-if="s.row.taskCount" type="success" effect="plain" size="small">{{ s.row.taskCount }} 项</el-tag>
            <span v-else class="qc-muted">未生成</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="110" fixed="right">
          <template #default="s">
            <span class="qc-plan-action-id">{{ s.row.planNo }}</span>
            <el-tooltip content="按该计划生成一条质控任务，可在「质控任务」中执行" placement="top" :show-after="200">
              <el-button type="primary" text v-if="canEdit"   :aria-label="`按计划 ${s.row.planNo} 生成任务`" @click="createTask(s.row)">生成任务</el-button><span v-else>—</span>
            </el-tooltip>
          </template>
        </el-table-column>
      </el-table>
    </TableScrollRegion>

  </PageFrame>
    <QualityPlanDialog
      v-if="planVisibleLocal"
      :model-value="planVisibleLocal"
      :allowed="canEdit"
      :role="role"
      @update:model-value="closeConfig"
      :plans="projectPlans"
      :project-no="workspaceProjectNo"
      :sop-templates="qualitySopTemplates"
      @update-plans="savePlans"
      @generate-task="createTask"
    />
  </div>
</template>

<style scoped>
.quality-plan-root { min-height: 0; height: 100%; }
.quality-plan-unavailable { padding: 20px; }
.qc-note {
  padding: 11px 13px; margin-bottom: 10px; border-radius: 6px;
  background: #f0f6ff; border: 1px solid #d9e8f8; color: #45607d;
  font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body);
}
.qc-sop-code { font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); color: #24242d; }
.qc-sop-name { margin-left: 6px; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.qc-muted { color: var(--ctms-text-2); font-size: 12px; }
.qc-plan-action-id { display: none; }
@media (max-width: 767px) { .qc-plan-action-id { display: block; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); } }
</style>
