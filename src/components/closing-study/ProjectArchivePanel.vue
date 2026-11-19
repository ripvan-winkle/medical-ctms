<script setup>
import TableScrollRegion from '../common/TableScrollRegion.vue'
import { computed, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Download, Upload } from '@element-plus/icons-vue'
import { documentLibrary } from '../../data/documentManagement.js'
import { projectFilesOf } from '../../utils/fileUtils.js'
import { closingRecordOf, ARCHIVE_NOTES } from '../../data/closingManagement.js'
import { logClosingAudit } from '../../data/closingAudit.js'
import { downloadCsv } from '../../utils/csvExport.js'
import { dayText } from '../../utils/datetime.js'
import { useClosingActionContext } from '../../composables/useClosingActionContext.js'
import { useRoleManagement } from '../../composables/useRoleManagement.js'
import { currentAccount, userRows } from '../../data/platformManagement.js'

/**
 * 归档管理面板
 *
 * 原「结项管理 → 归档管理」子菜单的内容，现并入「阶段管理 → 项目阶段管理」。
 * 只接收 `project` 由父级传入，不自行取工作区上下文。
 */
const props = defineProps({
  project: { type: Object, required: true },
  active: { type: Boolean, default: true },
  editable: { type: Boolean, default: false }
})

const projectNo = computed(() => props.project?.projectNo || '')
const { role } = useRoleManagement()
const operator = computed(() => userRows.find(user => user.account === currentAccount)?.name || currentAccount)
const actionContext = useClosingActionContext(props)
const record = computed(() => closingRecordOf(projectNo.value))
const packages = computed(() => record.value.archive?.packages || [])

/**
 * 该项目的全部文件
 *
 * ⚠️ 必须按项目在目录树里**定位到项目文件夹**再取文件。
 * `documentLibrary` 是单根树，用 `find(n => n.children.some(c => c.projectNo === no))`
 * 会恒命中根节点，把**所有项目**的文件都列出来。
 */
const files = computed(() => projectFilesOf(documentLibrary, projectNo.value))

/** 本会话内新归档的文件（documentLibrary 不是 reactive，直接改 row 不会触发重渲染） */
const archivedIds = ref([])
const isArchived = f => !!f.archived || archivedIds.value.includes(f.id)
const fileRows = computed(() => files.value.map(f => ({ ...f, archivedNow: isArchived(f) })))

const tmfStats = computed(() => {
  const list = files.value
  const total = list.length
  const archived = list.filter(isArchived).length
  return { total, archived, missing: total - archived, rate: total ? Math.round(archived / total * 100) : 0 }
})
/** 待冻结：已生效但尚未归档的文件 */
const pendingFrozen = computed(() => tmfStats.value.missing)
const signingCount = computed(() => files.value.filter(f => f.status === '生效' && !isArchived(f)).length)
const pendingHandover = computed(() => fileRows.value.filter(f => !f.archivedNow).length)

function exportArchive() {
  const packageRows = packages.value.map(item => [projectNo.value, '模拟归档包', item.name, '', item.status, item.owner, item.fileCount, item.unit || '份', item.rate, ''])
  const documentRows = fileRows.value.map(item => [projectNo.value, '项目文件', item.name, item.version || '', item.archivedNow ? '已归档' : '待归档', item.owner || '', '', '', '', item.updatedAt || ''])
  downloadCsv(`归档目录_${projectNo.value}_${dayText()}.csv`,
    ['项目编号', '类别', '名称', '版本', '状态', '责任方', '数量', '单位', '完整率（%）', '更新时间'],
    [...packageRows, ...documentRows])
  logClosingAudit({
    projectNo: projectNo.value,
    action: '导出结项清单',
    target: `${props.project?.shortName || projectNo.value} / 归档目录`,
    detail: `导出归档目录（TMF 完整率 ${tmfStats.value.rate}%、缺失 ${tmfStats.value.missing} 份）`,
    operator: operator.value,
    role: role.value
  })
  ElMessage.success('归档目录已导出')
}

function submitArchiveDelivery() {
  const context = actionContext.capture()
  if (!actionContext.matches(context)) return
  const snapshot = JSON.stringify({ files: projectFilesOf(documentLibrary, projectNo.value), archivedIds: archivedIds.value, archive: record.value.archive })
  ElMessageBox.confirm(
    `确认记录「${props.project?.shortName || '当前项目'}」的模拟归档交付？不会发起实际交付。`,
    '记录模拟归档交付',
    { type: 'warning', confirmButtonText: '确认记录', cancelButtonText: '取消', closeOnHashChange: false }
  ).then(() => {
    const current = JSON.stringify({ files: projectFilesOf(documentLibrary, projectNo.value), archivedIds: archivedIds.value, archive: record.value.archive })
    if (!actionContext.matches(context) || current !== snapshot) return ElMessage.warning('项目、角色或归档资料已变化，请重新检查')
    logClosingAudit({
      projectNo: projectNo.value,
      action: '归档资料移交',
      target: `${props.project?.shortName || projectNo.value} / 机构档案室`,
      detail: `模拟归档交付：待移交 ${pendingHandover.value} 份，计划保存 ${record.value.archive?.retentionYears || 30} 年至 ${record.value.archive?.retentionUntil || '—'}；未发起实际交付`,
      operator: operator.value,
      role: role.value
    })
    ElMessage.success('已记录模拟归档交付，未发起实际交付')
  }).catch(() => {})
}

function archiveFile(row) {
  const context = actionContext.capture()
  const matching = projectFilesOf(documentLibrary, projectNo.value).filter(file => file.id === row.id)
  if (!actionContext.matches(context) || matching.length !== 1 || isArchived(matching[0])) return ElMessage.warning('文件不存在、编号不唯一或已归档')
  const snapshot = JSON.stringify(matching[0])
  ElMessageBox.confirm(`确认将「${row.name}」${row.version ? `（${row.version}）` : ''}标记为模拟归档？标记仅在本会话有效，不会冻结文件版本。`, '确认模拟归档', { type: 'info', confirmButtonText: '确认标记', cancelButtonText: '取消', closeOnHashChange: false })
    .then(() => {
      const current = projectFilesOf(documentLibrary, projectNo.value).filter(file => file.id === row.id)
      if (!actionContext.matches(context) || current.length !== 1 || isArchived(current[0]) || JSON.stringify(current[0]) !== snapshot) return ElMessage.warning('项目、角色或文件状态已变化，请重新检查')
      if (!archivedIds.value.includes(row.id)) archivedIds.value = [...archivedIds.value, row.id]
      logClosingAudit({
        projectNo: projectNo.value,
        action: '归档完成登记',
        target: `${props.project?.shortName || projectNo.value} / ${row.name}`,
        detail: `文件「${row.name}」${row.version ? `（${row.version}）` : ''}已在本会话标记为模拟归档，未冻结文件版本`,
        operator: operator.value,
        role: role.value
      })
      ElMessage.success('已标记本会话模拟归档，未冻结文件版本')
    })
    .catch(() => {})
}
</script>

<template>
  <div class="pa-panel">
    <div class="pa-actions">
      <span class="pa-actions-note">
        本页归档与交付为模拟记录，不会冻结文件或发起实际交付
      </span>
      <el-button size="small" :icon="Download" @click="exportArchive">导出归档目录</el-button>
      <el-button v-if="editable" size="small" type="primary" :icon="Upload" @click="submitArchiveDelivery">发起归档交付</el-button>
    </div>

    <!-- 统计 -->
    <div class="pa-stats">
      <div class="pa-stat">
        <div class="pa-stat-icon is-orange">档</div>
        <div class="pa-stat-body">
          <div class="pa-stat-label">TMF 完整率</div>
          <div class="pa-stat-value">{{ tmfStats.rate }}<span class="pa-stat-suffix">%</span></div>
          <div class="pa-stat-note">缺失 {{ tmfStats.missing }} 份</div>
        </div>
      </div>
      <div class="pa-stat">
        <div class="pa-stat-icon is-purple">冻</div>
        <div class="pa-stat-body">
          <div class="pa-stat-label">待冻结文件</div>
          <div class="pa-stat-value">{{ pendingFrozen }}</div>
          <div class="pa-stat-note">签署中 {{ signingCount }}</div>
        </div>
      </div>
      <div class="pa-stat">
        <div class="pa-stat-icon is-blue">交</div>
        <div class="pa-stat-body">
          <div class="pa-stat-label">待移交</div>
          <div class="pa-stat-value">{{ pendingHandover }}<span class="pa-stat-unit">份</span></div>
          <div class="pa-stat-note">目标 {{ record.archive?.handoverTarget || '—' }}</div>
        </div>
      </div>
      <div class="pa-stat">
        <div class="pa-stat-icon is-green">存</div>
        <div class="pa-stat-body">
          <div class="pa-stat-label">保存期限</div>
          <div class="pa-stat-value">{{ record.archive?.retentionYears || 30 }}<span class="pa-stat-unit">年</span></div>
          <div class="pa-stat-note">到期 {{ record.archive?.retentionUntil || '—' }}</div>
        </div>
      </div>
    </div>

    <!-- 归档包 -->
    <div class="pa-block-title">
      <span>归档包</span>
      <em>共 {{ packages.length }} 个</em>
    </div>
    <TableScrollRegion label="归档包">
    <el-table data-ctms-table-id="fa0035bc-1" :data="packages" border stripe size="small" class="project-display-table">
      <el-table-column prop="name" label="归档包" min-width="160" />
      <el-table-column label="文件数" width="100" align="center">
        <template #default="{ row }">{{ row.fileCount }}{{ row.unit || '' }}</template>
      </el-table-column>
      <el-table-column label="完整率" width="130" align="center">
        <template #default="{ row }">
          <el-progress :percentage="row.rate" :stroke-width="8" :show-text="false" />
          <span class="pa-rate-text">{{ row.rate }}%</span>
        </template>
      </el-table-column>
      <el-table-column prop="owner" label="责任方" width="170" />
      <el-table-column label="状态" width="110">
        <template #default="{ row }">
          <el-tag :type="row.status === '已完结' ? 'success' : (row.status === '检查中' ? 'warning' : 'info')" size="small">{{ row.status }}</el-tag>
        </template>
      </el-table-column>
    </el-table>
    </TableScrollRegion>

    <!-- 项目文件明细 -->
    <div class="pa-block-title">
      <span>项目文件明细</span>
      <em>共 {{ files.length }} 份 · 已归档 {{ tmfStats.archived }} 份</em>
    </div>
    <TableScrollRegion label="项目归档文件">
    <el-table data-ctms-table-id="fa0035bc-2" :data="fileRows" border stripe size="small" class="project-display-table">
      <el-table-column prop="name" label="文件名称" width="240" fixed="left" show-overflow-tooltip />
      <el-table-column prop="version" label="版本" width="80" />
      <el-table-column label="大小" width="90">
        <template #default="{ row }">{{ row.size || '—' }}</template>
      </el-table-column>
      <el-table-column prop="owner" label="责任人" width="90" />
      <el-table-column prop="updatedAt" label="更新时间" width="150" />
      <el-table-column label="归档状态" width="100" fixed="right">
        <template #default="{ row }">
          <el-tag :type="row.archivedNow ? 'success' : 'warning'" size="small">{{ row.archivedNow ? '已归档' : '待归档' }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="90" fixed="right">
        <template #default="{ row }">
          <span v-if="editable && !row.archivedNow" class="pa-action-file" :title="`${row.name}${row.version ? `（${row.version}）` : ''}`">{{ row.name }}<template v-if="row.version"> · {{ row.version }}</template></span>
          <el-button type="primary" text v-if="editable && !row.archivedNow"   :aria-label="`模拟归档文件 ${row.name}${row.version ? `（${row.version}）` : ''}`" @click="archiveFile(row)">归档</el-button>
          <span v-else class="pa-muted">{{ row.archivedNow ? '已归档' : '只读' }}</span>
        </template>
      </el-table-column>
    </el-table>
    </TableScrollRegion>

    <!-- 归档说明 -->
    <div class="pa-notes">
      <div v-for="note in ARCHIVE_NOTES" :key="note.key" class="pa-note">
        <div class="pa-note-key">{{ note.key }}</div>
        <div>
          <div class="pa-note-title">{{ note.title }}</div>
          <div class="pa-note-desc">{{ note.desc }}</div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.pa-panel { display: flex; flex-direction: column; gap: 10px; }
.pa-actions { display: flex; align-items: center; gap: 8px; }
.pa-actions-note { margin-right: auto; font-size: var(--ctms-fs-aux); color: var(--ctms-text-3); }
.pa-actions-note b { color: var(--ctms-text-1); }

.pa-stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
.pa-stat {
  display: flex; align-items: center; gap: 10px;
  padding: 10px 12px; border: 1px solid var(--ctms-border); border-radius: var(--ctms-radius-card);
}
.pa-stat-icon {
  width: 34px; height: 34px; flex: 0 0 34px; border-radius: 8px;
  display: flex; align-items: center; justify-content: center; font-size: 15px; font-weight: 700;
}
.pa-stat-icon.is-orange { background: #fef0e7; color: #d69e00; }
.pa-stat-icon.is-purple { background: #f4f0ff; color: #8b5cf6; }
.pa-stat-icon.is-blue { background: var(--ctms-primary-light); color: var(--ctms-primary); }
.pa-stat-icon.is-green { background: #e1f3d8; color: var(--ctms-success); }
.pa-stat-body { min-width: 0; }
.pa-stat-label { font-size: var(--ctms-fs-aux); color: var(--ctms-text-3); }
.pa-stat-value { font-size: 19px; font-weight: 700; color: var(--ctms-text-1); display: flex; align-items: baseline; gap: 3px; }
.pa-stat-suffix { font-size: 13px; font-weight: 400; color: var(--ctms-text-3); }
.pa-stat-unit { font-size: var(--ctms-fs-aux); font-weight: 400; color: var(--ctms-text-3); }
.pa-stat-note { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-3); }

.pa-block-title {
  display: flex; align-items: center; gap: 8px;
  font-size: var(--ctms-fs-body); font-weight: 600; color: var(--ctms-text-1);
  margin-top: 6px; padding-bottom: 7px; border-bottom: 1px solid #f1f1f2;
}
.pa-block-title em { margin-left: auto; font-style: normal; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); font-weight: 400; color: var(--ctms-text-3); }

.pa-rate-text { display: block; margin-top: 2px; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-3); }
.pa-muted { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-3); }

.pa-notes { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 4px; }
.pa-note { display: flex; gap: 9px; align-items: flex-start; padding: 10px 12px; border: 1px solid var(--ctms-border); border-radius: var(--ctms-radius-card); }
.pa-note-key {
  width: 24px; height: 24px; flex: 0 0 24px; border-radius: var(--ctms-radius-card);
  display: flex; align-items: center; justify-content: center;
  font-size: var(--ctms-fs-aux); font-weight: 700;
  background: var(--ctms-primary-light); color: var(--ctms-primary);
}
.pa-note-title { font-size: var(--ctms-fs-aux); font-weight: 600; color: var(--ctms-text-1); }
.pa-note-desc { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-3); margin-top: 2px; }

@media (max-width: 1280px) { .pa-stats { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
.pa-action-file { display: none; }
@media (max-width: 767px) {
  .pa-action-file { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; color: var(--ctms-text-2); font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
  .pa-actions { flex-wrap: wrap; }
  .pa-actions-note { flex: 0 0 100%; }
  .pa-actions :deep(.el-button + .el-button) { margin-left: 0; }
  .pa-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .pa-stat { align-items: flex-start; flex-direction: column; }
  .pa-block-title { flex-wrap: wrap; }
  .pa-block-title em { flex-basis: 100%; margin-left: 0; }
  .pa-notes { grid-template-columns: minmax(0, 1fr); }
}
</style>
