<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { DocumentChecked, Setting, UploadFilled } from '@element-plus/icons-vue'
import PmSectionHeader from '../common/PmSectionHeader.vue'
import PmStatusTag from '../common/PmStatusTag.vue'
import VersionHistoryDialog from '../dialogs/VersionHistoryDialog.vue'
import { versionsOf } from '../../../data/versioning.js'
import { syncApplicationToTmf, summarizeSync, isProjectApproved } from '../../../data/applicationToTmf.js'

const props = defineProps({
  rows: { type: Array, default: () => [] },
  completion: { type: Number, default: 0 },
  /** 项目列表（从 projectRows 来，供「当前项目」下拉） */
  projects: { type: Array, default: () => [] },
  projectNo: { type: String, default: '' },
  allowed: { type: Boolean, default: false },
  canEdit: { type: Boolean, default: true },
  canViewChecklist: { type: Boolean, default: true }
})
const emit = defineEmits(['upload', 'open-checklist', 'change-project', 'version-changed'])

/* ---------- 版本历史 ---------- */
const route = useRoute(), router = useRouter()
const versionVisible = computed(() => route.query.detail === 'project-document-versions')
const detailVisible = computed(() => route.query.detail === 'project-document')
const detailRow = computed(() => {
  const key = route.query.record, project = route.query.fileTarget
  if (!detailVisible.value || !props.allowed || !current.value || typeof key !== 'string' || !key || typeof project !== 'string' || project !== props.projectNo) return null
  const matches = props.rows.filter(item => String(item.key) === key)
  return matches.length === 1 ? matches[0] : null
})
function openDetail(row) {
  if (!current.value || !props.allowed || !props.rows.includes(row) || row?.key == null || String(row.key) === '' || props.rows.filter(item => String(item.key) === String(row.key)).length !== 1) return ElMessage.warning('项目或资料不可用')
  router.push({ query: { ...route.query, detail: 'project-document', record: String(row.key), fileTarget: props.projectNo } })
}
const versionRow = computed(() => {
  const key = route.query.record, project = route.query.fileTarget
  if (!versionVisible.value || !props.allowed || !current.value || typeof key !== 'string' || !key || typeof project !== 'string' || project !== props.projectNo) return null
  const matches = props.rows.filter(item => String(item.key) === key)
  return matches.length === 1 ? matches[0] : null
})
function validVersionItem(row) { return !!current.value && props.allowed && props.canEdit && props.rows.filter(item => item.key === row?.key).length === 1 && props.rows.includes(row) && versionRow.value === row }
function openVersions(row) {
  if (!current.value || !props.allowed || props.rows.filter(item => item.key === row?.key).length !== 1 || !props.rows.includes(row)) return ElMessage.warning('项目或资料不可用')
  if (row.key == null || String(row.key) === '') return ElMessage.warning('资料编号无效')
  router.push({ query: { ...route.query, detail: 'project-document-versions', record: String(row.key), fileTarget: props.projectNo } })
}
function closeVersions() { const { detail, record, tab, mode, fileTarget, ...query } = route.query; router.replace({ query }) }
function onVersionChanged(payload) { if (validVersionItem(versionRow.value)) emit('version-changed', { projectNo: props.projectNo, row: versionRow.value, ...payload }) }

/** 当前选中的项目 */
const current = computed(() => {
  const matches = props.projects.filter(p => p.projectNo && p.projectNo === props.projectNo)
  return matches.length === 1 ? matches[0] : null
})
/** 目录与必备项统计（从实际清单算，不再写死） */
const dirCount = computed(() => new Set(props.rows.map(r => r.category)).size)
const requiredCount = computed(() => props.rows.filter(r => r.required).length)

/* ---------- 立项资料 → 文档库（TMF / ISF）归档 ----------
 * 立项资料与 TMF 目录是同一批文件，改造前各录一份、版本会飘。
 * 这里把对应关系显式化：`dryRun` 只统计（页面上的「已归档 N/M 项」），
 * 点「同步至 TMF」才真正落库（幂等，已关联的不重复归档）。 */
const tmfPreview = computed(() => syncApplicationToTmf(props.projectNo, props.rows, { dryRun: true }))
const tmfMappedCount = computed(() =>
  tmfPreview.value.synced.length + tmfPreview.value.linked.length + tmfPreview.value.skipped.length)
const tmfLinkedCount = computed(() => tmfPreview.value.linked.length)
const approved = computed(() => isProjectApproved(current.value))

function syncToTmf() {
  if (!props.allowed || !props.canEdit || !current.value) return ElMessage.warning('项目不存在、编号不唯一或当前角色无权操作')
  if (!approved.value) return ElMessage.warning('该项目尚在立项阶段，立项批准后才会归档到文档库')
  const result = syncApplicationToTmf(props.projectNo, props.rows, { operator: '机构办', role: '机构办秘书' })
  if (!result.projectFolder) return ElMessage.warning(summarizeSync(result))
  if (!result.synced.length) return ElMessage.info(`文档库已是最新：${summarizeSync(result)}`)
  ElMessage.success(`已归档至文档库：${summarizeSync(result)}`)
}
</script>

<template>
  <PageFrame v-show="!versionVisible && !detailVisible" id="documents" class="pm-block">
    <PmSectionHeader title="立项资料管理" description="按项目类型维护资料清单，支持自定义目录、单文件与批量上传；立项批准后自动归档至文档库对应目录（TMF / 研究者文件夹），不再重复录入。">
      <template #actions>
        <el-button v-if="canViewChecklist" :icon="Setting" @click="emit('open-checklist')">资料清单模板</el-button>
        <el-button v-if="canEdit" :icon="DocumentChecked" :disabled="!approved" @click="syncToTmf">同步至 TMF</el-button>
        <el-button v-if="canEdit" type="primary" :icon="UploadFilled" @click="emit('upload')">批量上传</el-button>
      </template>
    </PmSectionHeader>

    <div class="document-summary">
      <div>
        <span>当前项目</span>
        <el-select
          :model-value="projectNo"
          class="document-current-project"
          filterable
          placeholder="请选择项目"
          style="width:320px; max-width:100%"
          @change="v => emit('change-project', v)"
        >
          <el-option
            v-for="p in projects"
            :key="p.projectNo"
            :label="`${p.shortName || p.name}（${p.projectNo}）`"
            :value="p.projectNo"
          />
        </el-select>
      </div>
      <div><span>项目类型</span><strong>{{ current ? (current.subType || current.type) : '—' }}</strong></div>
      <div><span>必需资料完整度</span><el-progress :percentage="completion" :stroke-width="8" style="width:190px"><span class="ctms-progress-value">{{ completion }}%</span></el-progress></div>
      <div><span>目录</span><strong>{{ dirCount }} 个 / 文件 {{ rows.length }} 项 · 必备 {{ requiredCount }} 项</strong></div>
      <div><span>文档库已关联</span><strong>{{ tmfLinkedCount }} / {{ tmfMappedCount }} 项{{ approved ? '' : '（立项阶段，暂不归档）' }}</strong></div>
    </div>

    <div class="panel no-top-margin">
      <TableScrollRegion label="立项资料列表">
      <el-table data-ctms-table-id="dd2115eb-1" :data-ctms-table-variant="projectNo" :data="rows" border size="small">
        <el-table-column type="index" label="序号" width="60" align="center" />
        <el-table-column prop="category" label="资料分类" width="115" />
        <el-table-column prop="name" label="文件清单" min-width="190">
          <template #default="scope"><span>{{ scope.row.name }}</span><span v-if="scope.row.required" class="required-mark"> *</span></template>
        </el-table-column>
        <el-table-column prop="version" label="版本" width="90" />
        <el-table-column prop="fileName" label="已上传文件" min-width="240" show-overflow-tooltip />
        <el-table-column prop="uploader" label="上传人" width="90" />
        <el-table-column prop="updatedAt" label="上传时间" width="155" />
        <el-table-column prop="status" label="状态" width="95" fixed="right"><template #default="scope"><PmStatusTag :value="scope.row.status" /></template></el-table-column>
        <el-table-column label="操作" width="145" fixed="right">
          <template #default="scope">
            <el-button type="primary" text   @click="openDetail(scope.row)">详情</el-button>
            <el-button type="primary" text   @click="openVersions(scope.row)">
              版本 <span v-if="versionsOf(scope.row).length > 1" class="ver-count">{{ versionsOf(scope.row).length }}</span>
            </el-button>
          </template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>
    </div>

  </PageFrame>
  <PageFrame kind="workspace" v-if="detailVisible" class="document-version-page">
    <PageHeader :title="`资料详情 · ${detailRow?.name || '立项资料'}`">
      <template #back><PageBackButton @click="closeVersions">返回立项资料</PageBackButton></template>
    </PageHeader>
    <template v-if="detailRow">
      <el-alert title="文件信息为模拟元数据，当前不提供真实文件预览或上传。" type="info" :closable="false" show-icon />
      <el-descriptions :column="1" border class="document-detail-fields">
        <el-descriptions-item label="所属项目">{{ current?.name || projectNo }}（{{ projectNo }}）</el-descriptions-item>
        <el-descriptions-item label="资料分类">{{ detailRow.category || '—' }}</el-descriptions-item>
        <el-descriptions-item label="必需资料">{{ detailRow.required ? '是' : '否' }}</el-descriptions-item>
        <el-descriptions-item label="状态">{{ detailRow.status || '—' }}</el-descriptions-item>
        <el-descriptions-item label="文件名">{{ detailRow.fileName || '暂无文件' }}</el-descriptions-item>
        <el-descriptions-item label="版本">{{ detailRow.version || '—' }}</el-descriptions-item>
        <el-descriptions-item label="登记人">{{ detailRow.uploader || '—' }}</el-descriptions-item>
        <el-descriptions-item label="登记时间">{{ detailRow.updatedAt || '—' }}</el-descriptions-item>
      </el-descriptions>
      <div class="document-detail-actions"><el-button @click="openVersions(detailRow)">版本历史</el-button><el-button v-if="canEdit" type="primary" @click="emit('upload')">登记文件</el-button></div>
    </template>
    <el-empty v-else description="项目或资料不存在、编号不唯一或当前角色无权访问" />
  </PageFrame>
  <PageFrame kind="workspace" v-if="versionVisible" class="document-version-page">
    <PageHeader :title="`版本历史 · ${versionRow?.name || '立项资料'}`">
      <template #back><PageBackButton @click="closeVersions">返回立项资料</PageBackButton></template>
    </PageHeader>
    <VersionHistoryDialog v-if="versionRow"
      :key="`${projectNo}:${versionRow.key}`"
      page :model-value="true"
      :item="versionRow"
      :title="versionRow ? versionRow.name : ''"
      :validate-action="validVersionItem"
      :allow-upload="canEdit" :allow-rollback="canEdit"
      @changed="onVersionChanged"
    />
    <el-empty v-else description="项目或资料不存在、编号不唯一或当前角色无权访问" />
  </PageFrame>
</template>

<style scoped>
.document-current-project :deep(.el-select__selected-item) { font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); }
.document-version-page { height: 100%; min-height: 0; overflow: auto; background: var(--ctms-page-bg); }
.document-detail-fields { margin-top: 16px; }
.document-detail-actions { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 16px; }
</style>
