<script setup>
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { computed, reactive, ref, toRef } from 'vue'
import { useRoleListState } from '../../../composables/useRoleListState.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { currentAccount } from '../../../data/platformManagement.js'
import { Search, Van, InfoFilled } from '@element-plus/icons-vue'
import { sampleStore } from '../../../data/sampleStore.js'
import { useWorkspaceProject } from '../../../composables/useWorkspaceProject.js'
import { useSubjectManagement } from '../../../composables/useSubjectManagement.js'
import { sampleBelongsToProject } from '../../../utils/sampleScope.js'
import { hasUniqueMeetingProject } from '../../../utils/meetingScope.js'
import { projectRows } from '../../../data/projectManagement.js'
import SearchPanel from '../../common/SearchPanel.vue'
import { compareSampleCustodyRows } from '../../../utils/sampleCustodyOrder.js'

const props = defineProps({ allowed: { type: Boolean, default: true } })
const { projectId, projectNo } = useWorkspaceProject()
const { subjects } = useSubjectManagement()
const validScope = computed(() => props.allowed && hasUniqueMeetingProject(projectRows, projectId.value, projectNo.value))
/** 仅展开能可靠归属当前项目的样本，使用台账同一份会话数据。 */
const allRecords = computed(() => (validScope.value ? sampleStore.value.filter(s => sampleBelongsToProject(s, subjects.value, projectNo.value)) : []).flatMap(s =>
  (s.custody || []).map((c, index) => ({
    ...c,
    sampleId: s.id,
    custodyIndex: index,
    subjectNo: s.subjectNo,
    maskedName: s.maskedName,
    type: s.type,
    site: s.site
  }))
).sort(compareSampleCustodyRows))

/**
 * 筛选两段式（对齐规范 p6 的显式提交）：面板改 draft，点「查询」才写进 applied
 */
const EMPTY_FILTER = { keyword: '', action: '' }
const applied = reactive({ ...EMPTY_FILTER })
const draft = reactive({ ...EMPTY_FILTER })
const searchOpen = ref(true)
const { role } = useRoleManagement()
useRoleListState(role, computed(() => JSON.stringify([currentAccount, projectNo.value, 'sample-chain'])), {
  ...Object.fromEntries(Object.keys(EMPTY_FILTER).map(key => [`applied.${key}`, toRef(applied, key)])),
  ...Object.fromEntries(Object.keys(EMPTY_FILTER).map(key => [`draft.${key}`, toRef(draft, key)])), searchOpen
})

function applyFilter() { Object.assign(applied, draft) }
function resetFilter() {
  Object.assign(draft, EMPTY_FILTER)
  Object.assign(applied, EMPTY_FILTER)
}

const actions = computed(() => [...new Set(allRecords.value.map(r => r.action))])

const rows = computed(() => allRecords.value.filter(r => {
  if (applied.action && r.action !== applied.action) return false
  const k = applied.keyword.trim().toLowerCase()
  if (k && ![r.sampleId, r.subjectNo, r.maskedName, r.operator, r.place, r.note].some(v => String(v || '').toLowerCase().includes(k))) return false
  return true
}))

function actionType(a) {
  if (a === '采集') return 'success'
  if (a === '销毁') return 'danger'
  if (a === '返还') return 'warning'
  if (a === '出库' || a === '出库转运' || a === '转运') return 'primary'
  return 'info'
}

</script>

<template>
  <PageFrame class="sc-view">
    <PageHeader title="样本流转" />
    <el-alert v-if="!validScope" title="当前项目不存在、编号不唯一或无权查看流转记录。" type="warning" :closable="false" show-icon />
    <template v-else>
    <el-alert title="仅展示可通过试验参与者编号唯一归属当前项目的样本流转记录。" type="info" :closable="false" show-icon />
    <div class="sc-note">
      <el-icon><InfoFilled /></el-icon>
      <div>
        <b>流转追溯（Chain of Custody）</b>：样本从采集、处理、入库、出库、转运、接收到处置的全过程留痕。
        依据《人类遗传资源管理条例实施细则》<b>第十五条</b>（管理信息可追溯、可查询）与<b>第五十六条</b>（监督检查含剩余材料处置）。
      </div>
    </div>

    <div class="sc-card">
      <SearchPanel v-model:open="searchOpen" @query="applyFilter" @reset="resetFilter">
        <el-input v-model="draft.keyword" clearable placeholder="样本编号 / 试验参与者 / 操作人 / 地点" :prefix-icon="Search" style="width: 320px; max-width: 100%" />
        <el-select v-if="searchOpen" v-model="draft.action" clearable placeholder="环节" style="width: 150px">
          <el-option v-for="a in actions" :key="a" :label="a" :value="a" />
        </el-select>
      </SearchPanel>
      <div class="sc-count-bar">共 {{ rows.length }} 条流转记录</div>

      <TableScrollRegion class="sc-table-region" label="样本流转记录表">
      <el-table data-ctms-table-id="7ff6b2fa-1" :data="rows" border stripe size="small" class="project-display-table">
        <el-table-column type="index" label="序号" width="58" align="center" />
        <el-table-column prop="time" label="时间" width="160" fixed="left" />
        <el-table-column label="环节" width="110" align="center" fixed="right">
          <template #default="scope"><el-tag :type="actionType(scope.row.action)" effect="plain" size="small">{{ scope.row.action }}</el-tag></template>
        </el-table-column>
        <el-table-column label="样本" width="190" fixed="left">
          <template #default="scope">
            <div>{{ scope.row.sampleId }}</div>
            <div class="sc-sub">{{ scope.row.subjectNo }} {{ scope.row.maskedName }} · {{ scope.row.type }}</div>
          </template>
        </el-table-column>
        <el-table-column prop="operator" label="操作人" width="140" />
        <el-table-column prop="place" label="地点" min-width="160" show-overflow-tooltip />
        <el-table-column prop="note" label="说明" min-width="240" show-overflow-tooltip />
        <el-table-column prop="site" label="所属机构" min-width="140" show-overflow-tooltip />
      </el-table>
      </TableScrollRegion>
    </div>
    </template>
  </PageFrame>
</template>

<style scoped>
.sc-view { height: 100%; min-height: 0; overflow: auto; display: flex; flex-direction: column; gap: 12px; }
.sc-view > .el-alert, .sc-note, .sc-card { flex-shrink: 0; }
.sc-note { display: flex; gap: 9px; padding: 11px 13px; border-radius: 6px; background: #f0f6ff; border: 1px solid #dbe6ff; color: #0066f2; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); }
.sc-note .el-icon { margin-top: 3px; }
.sc-card { background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; overflow: hidden; }
.sc-count-bar { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); padding: 8px 13px; border-bottom: 1px solid #e6e6e7; }
.sc-sub { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); margin-top: 2px; }
@media (max-width: 767px) {
  .sc-view :deep(.el-table__cell.el-table-fixed-column--left),
  .sc-view :deep(.el-table__cell.el-table-fixed-column--right) { position: static !important; }
}
</style>
