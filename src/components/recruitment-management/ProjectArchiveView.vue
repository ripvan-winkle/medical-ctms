<script setup>
import PageFrame from '../common/PageFrame.vue'
import PageHeader from '../common/PageHeader.vue'
import { useFilterDraft } from '../../composables/useFilterDraft.js'
import TableScrollRegion from '../common/TableScrollRegion.vue'
import { ref, computed, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { Search, Download } from '@element-plus/icons-vue'
import InterviewSessionPanel from '../project-management/common/InterviewSessionPanel.vue'
import InterviewScenarioSummary from '../interview/InterviewScenarioSummary.vue'
import { interviewScenario } from '../../composables/useInterviewExecution.js'
import { INTERVIEW_PROJECT, INTERVIEW_HISTORICAL_START } from '../../data/interviewStartupSession.js'
import ApprovalFlowDiagram from '../project-management/dialogs/ApprovalFlowDiagram.vue'
import DocumentPreviewDialog from '../common/DocumentPreviewDialog.vue'
import { useStartupScope } from '../../composables/useStartupScope.js'
import { useRoleManagement } from '../../composables/useRoleManagement.js'
import { keepItem } from '../../composables/useMenuAccess.js'
import { documentLibrary } from '../../data/documentManagement.js'
import { projectRows } from '../../data/projectManagement.js'
import { projectFilesForUniqueFolder, projectFileDirectoriesForUniqueFolder, projectFolderMatches } from '../../utils/fileUtils.js'
import { downloadCsv } from '../../utils/csvExport.js'

const { projectId, projectNo: workspaceProjectNo, validScope } = useStartupScope()
const { role } = useRoleManagement()
const allowed = computed(() => validScope.value && keepItem(role.value, 'startup', { key: 'project-archive' }))
const keyword = ref('')
const previewVisible = ref(false)
const previewRow = ref(null)

/*
 * ⚠️ 2026-10-27 删掉本页「上传文档」：
 *    原来的 saveArchiveDoc 只把文档 push 进组件内 ref（uploadedDocs），刷新即丢，
 *    不进 documentLibrary、不进 TMF/ISF 目录树，也没有版本与状态 ⇒ 是个「假上传」。
 *    而本页清单本来就取自「文档管理」的目录树，上传入口放这里会让口径分裂。
 *    ⇒ 项目档案改为**只读汇总**，新增档案统一走「文档管理 → 上传文档」。
 */

function openPreview(row) {
  if (!filesAvailable.value || !projectFiles.value.includes(row)) return
  previewRow.value = row
  previewVisible.value = true
}

/** 导出档案清单（CSV） */
function exportArchive() {
  if (!filesAvailable.value) return ElMessage.warning('当前项目或文件目录无法唯一确认，无法导出')
  const header = ['文档名称', '所属目录', '责任人', '文档日期', '更新时间', '状态']
  const rows = filteredFiles.value.map(r => [r.name, fileDirectories.value.get(r) || '—', r.owner || '—', r.docDate || '—', r.updatedAt || '—', r.status || '—'])
  downloadCsv(`${workspaceProjectNo.value}_项目档案清单.csv`, header, rows)
  ElMessage.success(`已导出 ${filteredFiles.value.length} 条档案记录`)
}

const interviewCase = computed(() => allowed.value && workspaceProjectNo.value === INTERVIEW_PROJECT)
const projectInfo = computed(() => {
  const row = allowed.value ? projectRows.find(p => String(p.id) === projectId.value) : null
  if (!row) return null
  return {
    projectNo: row.projectNo,
    name: row.name,
    shortName: row.shortName,
    sponsor: row.sponsor,
    cro: row.cro,
    type: row.type,
    subType: row.subType,
    phase: interviewCase.value ? interviewScenario.value.projectPhase : row.phase,
    pi: row.pi,
    department: row.department,
    startupDate: interviewCase.value ? INTERVIEW_HISTORICAL_START : row.startupDate,
    progress: row.progress,
    status: row.status
  }
})


// ⚠️ 必须按项目在目录树里定位项目文件夹再取文件：documentLibrary 是单根树，
//    用 find(n => n.children.some(c => c.projectNo === no)) 会恒命中根节点，列出所有项目的文件
const folderCount = computed(() => allowed.value ? projectFolderMatches(documentLibrary, workspaceProjectNo.value).length : 0)
const filesAvailable = computed(() => allowed.value && folderCount.value === 1)
const projectFiles = computed(() => allowed.value ? projectFilesForUniqueFolder(documentLibrary, workspaceProjectNo.value) : [])
const fileDirectories = computed(() => allowed.value ? projectFileDirectoriesForUniqueFolder(documentLibrary, workspaceProjectNo.value) : new Map())

const filteredFiles = computed(() => {
  if (!keyword.value) return projectFiles.value
  return projectFiles.value.filter(f => f.name.toLowerCase().includes(keyword.value.toLowerCase()))
})

/** 立项审批流：材料评审 → 立项申请 → 机构办形式审查 → 学术委员会 → 立项批准 → 建档 */
const approvalSteps = computed(() => {
  const row = allowed.value ? projectRows.find(project => String(project.id) === projectId.value) : null
  return (Array.isArray(row?.approvalFlow) ? row.approvalFlow : []).map(step => ({ ...step }))
})
watch([workspaceProjectNo, allowed], () => { previewVisible.value = false; previewRow.value = null })
watch(projectFiles, files => { if (previewRow.value && !files.includes(previewRow.value)) { previewVisible.value = false; previewRow.value = null } })


const stats = computed(() => {
  const files = projectFiles.value
  const byStatus = files.reduce((acc, f) => {
    acc[f.status] = (acc[f.status] || 0) + 1
    return acc
  }, {})
  return {
    total: files.length,
    archived: byStatus['已归档'] || 0,
    pending: byStatus['待归档'] || 0
  }
})

const { draft: tableFilterDraft, apply: confirmTableFilters } = useFilterDraft({ keyword })
</script>

<template>
  <PageFrame class="startup-page">
    <el-alert v-if="!allowed" title="当前项目无法唯一确认或当前角色无权访问。" type="warning" :closable="false" show-icon />
    <!-- 页面标题栏 -->
    <PageHeader title="项目档案">
      <template #description>汇总本项目文档管理中的 TMF 文件（本页只读）；
          新增档案请到 <b>文档管理 → 上传文档</b></template>
      <template #actions>
        <el-button :disabled="!filesAvailable" @click="exportArchive"><el-icon><Download /></el-icon>导出</el-button>
      </template>
    </PageHeader>
    <InterviewScenarioSummary v-if="interviewCase" />

    <!-- 项目基本信息 -->
    <div v-if="projectInfo" class="project-info-card">
      <div class="project-info-header">
        <span class="project-info-title">项目基本信息</span>
        <el-tag :type="projectInfo.status === '进行中' ? 'success' : projectInfo.status === '关中心' ? 'danger' : 'warning'" size="small">
          {{ interviewCase ? '历史 · ' + projectInfo.status : projectInfo.status }}
        </el-tag>
      </div>
      <div class="project-info-grid">
        <div class="info-item">
          <span class="info-label">项目编号</span>
          <span class="info-value">{{ projectInfo.projectNo }}</span>
        </div>
        <div class="info-item">
          <span class="info-label">项目名称</span>
          <span class="info-value info-value--name">{{ projectInfo.name }}</span>
        </div>
        <div class="info-item">
          <span class="info-label">申办方</span>
          <span class="info-value">{{ projectInfo.sponsor }}</span>
        </div>
        <div class="info-item">
          <span class="info-label">CRO</span>
          <span class="info-value">{{ projectInfo.cro }}</span>
        </div>
        <div class="info-item">
          <span class="info-label">试验类型</span>
          <span class="info-value">{{ projectInfo.type }} / {{ projectInfo.subType }}</span>
        </div>
        <div class="info-item">
          <span class="info-label">项目阶段</span>
          <span class="info-value">{{ projectInfo.phase }}</span>
        </div>
        <div class="info-item">
          <span class="info-label">主要研究者</span>
          <span class="info-value">{{ projectInfo.pi }}</span>
        </div>
        <div class="info-item">
          <span class="info-label">承担科室</span>
          <span class="info-value">{{ projectInfo.department }}</span>
        </div>
        <div class="info-item">
          <span class="info-label">{{ interviewCase ? '历史启动日期' : '立项日期' }}</span>
          <span class="info-value">{{ projectInfo.startupDate }}</span>
        </div>
        <div v-if="!interviewCase" class="info-item">
          <span class="info-label">项目进度</span>
          <span class="info-value">
            <el-progress :percentage="projectInfo.progress" :status="projectInfo.progress === 100 ? 'success' : ''" :stroke-width="12"><span class="ctms-progress-value">{{ projectInfo.progress }}%</span></el-progress>
          </span>
        </div>
      </div>
    </div>

    <!-- 立项审批流 -->
    <div v-if="allowed" class="file-section">
      <div class="section-header">
        <span class="section-title">立项审批流</span>
        <span class="section-hint">仅展示项目记录中明确关联的审批流程</span>
      </div>
      <InterviewSessionPanel v-if="interviewCase" history />
      <ApprovalFlowDiagram v-else-if="approvalSteps.length" :steps="approvalSteps" />
      <el-empty v-else description="未找到该项目关联的立项审批流程" :image-size="60" />
    </div>

    <!-- 统计卡片 -->
    <div v-if="filesAvailable" class="stats-row">
      <div class="stat-card">
        <div class="stat-label">文档总数</div>
        <div class="stat-value">{{ stats.total }}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">已归档</div>
        <div class="stat-value success">{{ stats.archived }}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">待归档</div>
        <div class="stat-value warning">{{ stats.pending }}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">归档完整率</div>
        <div class="stat-value success">{{ stats.total > 0 ? Math.round(stats.archived / stats.total * 100) + '%' : '—' }}</div>
      </div>
    </div>

    <!-- 文档列表 -->
    <div v-if="allowed" class="file-section">
      <el-alert v-if="allowed && folderCount !== 1" :title="folderCount ? '项目目录不唯一，无法安全展示文件。' : '未找到当前项目的文件目录。'" type="warning" :closable="false" show-icon />
      <div v-if="filesAvailable" class="section-header ctms-filter-strip">
        <span class="section-title">项目文件明细</span>
        <el-input v-model="tableFilterDraft.keyword" clearable placeholder="搜索文档" :prefix-icon="Search" style="width:200px" />
        <el-button type="primary" @click="confirmTableFilters">确定</el-button>
      </div>
      <TableScrollRegion v-if="filesAvailable" label="项目档案文档">
      <el-table data-ctms-table-id="03b336e7-1" :data="filteredFiles" border stripe size="small" class="project-display-table" empty-text="暂无文档">
        <el-table-column type="index" label="序号" width="58" align="center" />
        <el-table-column prop="name" label="文档名称" min-width="220" show-overflow-tooltip />
        <el-table-column label="所属目录" min-width="180" show-overflow-tooltip><template #default="{ row }">{{ fileDirectories.get(row) || '—' }}</template></el-table-column>
        <el-table-column prop="version" label="版本" width="80" />
        <el-table-column prop="owner" label="责任人" width="100" />
        <el-table-column prop="updatedAt" label="更新时间" width="150" />
        <el-table-column prop="status" label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="row.status==='已归档'?'success':row.status==='待归档'?'warning':'info'" size="small">{{ row.status }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="200" fixed="right">
          <template #default="{ row }">
            <span class="archive-file-action">{{ row.name }} · {{ row.version || '—' }} · {{ row.status || '—' }}</span>
            <el-button type="primary" text   :aria-label="`预览档案 ${row.name}，${row.version || '版本未知'}，${row.status || '状态未知'}`" @click="openPreview(row)">预览</el-button>
          </template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>
    </div>

    <DocumentPreviewDialog
      v-if="previewVisible && previewRow && filesAvailable"
      v-model="previewVisible"
      :file-name="previewRow?.name || ''"
      :meta-columns="1"
      :meta="previewRow ? { 所属目录: fileDirectories.get(previewRow) || '—', 责任人: previewRow.owner, 文档日期: previewRow.docDate || '—', 更新时间: previewRow.updatedAt || '—', 归档状态: previewRow.status } : {}"
    />
  </PageFrame>
</template>

<style scoped>
.archive-file-action { display: none; }
@media (max-width: 767px) {
  .archive-file-action { display: block; color: var(--ctms-text-2); font-size: 12px; line-height: 1.4; white-space: normal; overflow-wrap: anywhere; }
}
.startup-page { display: flex; flex-direction: column; background: transparent; min-height: 100%; }

/* 项目基本信息卡片 */
.project-info-card {
  background: #fff;
  border-radius: 8px;
  padding: 16px 20px;
  box-shadow: 0 1px 4px rgba(0,0,0,0.06);
}
.project-info-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
  padding-bottom: 12px;
  border-bottom: 1px solid #f0f2f5;
}
.project-info-title {
  font-size: var(--ctms-fs-section-title);
  line-height: 24px;
  font-weight: 600;
  color: #24242d;
}
.project-info-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 12px 20px;
}
.info-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.info-label {
  font-size: 12px;
  color: var(--ctms-text-2);
}
.info-value {
  font-size: 13px;
  color: #24242d;
  font-weight: 500;
}
.info-value--name {
  font-weight: 600;
  color: #1761a8;
}

.stats-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; }
.stat-card { background: #fff; border-radius: 8px; padding: 16px 18px; box-shadow: 0 1px 4px rgba(0,0,0,0.06); }
.stat-label { font-size: 12px; color: var(--ctms-text-2); margin-bottom: 6px; }
.stat-value { font-size: 24px; font-weight: 700; color: #24242d; }
.stat-value.success { color: var(--el-color-success); }
.stat-value.warning { color: #d69e00; }
.section-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
.section-title { font-size: var(--ctms-fs-section-title); font-weight: 600; color: var(--ctms-text-1); }
.section-hint { font-size: 12px; color: var(--ctms-text-2); }
.file-section { background: #fff; border-radius: 8px; padding: 16px 20px; box-shadow: 0 1px 4px rgba(0,0,0,0.06); }
@media (max-width: 1024px) { .project-info-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } .stats-row { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 767px) { .page-header, .section-header { flex-wrap: wrap; gap: 10px; } .project-info-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
