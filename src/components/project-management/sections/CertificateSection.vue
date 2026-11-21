<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { computed, toRaw } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import PmSectionHeader from '../common/PmSectionHeader.vue'
import CertificatePackageDialog from '../dialogs/CertificatePackageDialog.vue'
import CertificateArchiveDialog from '../dialogs/CertificateArchiveDialog.vue'

const props = defineProps({
  rows: { type: Array, default: () => [] },
  /**
   * 按项目号取立项资料（由 useProjectManagement 提供）
   * 批件列表一行一个项目，和立项资料页当前选中项目不是一回事，所以要按项目号取。
   */
  documentsOf: { type: Function, default: null },
  projects: { type: Array, default: () => [] },
  allowed: { type: Boolean, default: false }
})
const emit = defineEmits(['download'])

/* ---------- 资料包 ---------- */
const route = useRoute(), router = useRouter()
const packageVisible = computed(() => route.query.detail === 'certificate-package')
const archiveVisible = computed(() => route.query.detail === 'certificate-archive')
function validCertificate(row) {
  const matches = props.rows.filter(item => String(item.approvalNo) === String(row?.approvalNo))
  return !!props.allowed && !!row?.approvalNo && !!row?.projectNo && matches.length === 1 && toRaw(matches[0]) === toRaw(row) && props.projects.filter(project => project.projectNo === row.projectNo).length === 1
}
function findCertificate(open) {
  const id = route.query.record
  if (!open || !props.allowed || id == null || Array.isArray(id) || String(id) === '') return null
  const matches = props.rows.filter(row => row.approvalNo != null && String(row.approvalNo) === String(id))
  const row = matches.length === 1 ? matches[0] : null
  return row && row.projectNo && props.projects.filter(project => project.projectNo === row.projectNo).length === 1 ? row : null
}
const packageRow = computed(() => findCertificate(packageVisible.value))
const archiveRow = computed(() => findCertificate(archiveVisible.value))

function openPackage(row) {
  if (!validCertificate(row)) return ElMessage.warning('批件或项目不存在、编号不唯一或当前角色无权访问')
  router.push({ query: { ...route.query, detail: 'certificate-package', record: String(row.approvalNo) } })
}

function openArchive(row) {
  if (!validCertificate(row)) return ElMessage.warning('批件或项目不存在、编号不唯一或当前角色无权访问')
  router.push({ query: { ...route.query, detail: 'certificate-archive', record: String(row.approvalNo) } })
}
function closeArchive() { const { detail, record, tab, mode, ...query } = route.query; return router.replace({ query }) }

/** 归档记录里点「查看资料包」→ 关掉台账、打开资料包 */
function goPackage() {
  const row = archiveRow.value
  if (!row) return
  openPackage(row)
}

const packageDocs = computed(() => {
  const row = packageRow.value
  if (!row || !props.documentsOf) return []
  return props.documentsOf(row.projectNo) || []
})

const archiveDocuments = computed(() => {
  const row = archiveRow.value
  if (!row || !props.documentsOf) return []
  return props.documentsOf(row.projectNo) || []
})

/** 归档资料份数按实际已上传文件数算，和弹窗里列出的条数保持一致 */
function countOf(row) {
  if (!validCertificate(row)) return null
  const docs = props.documentsOf ? props.documentsOf(row.projectNo) : []
  const n = (docs || []).filter(d => d.fileName).length
  return n
}
function downloadSummary(row) {
  if (!validCertificate(row)) return ElMessage.warning('批件或项目不存在、编号不唯一或当前角色无权访问')
  emit('download', row)
}
</script>

<template>
  <PageFrame v-show="!archiveVisible && !packageVisible" id="certificate" class="pm-block">
    <PmSectionHeader title="立项批件管理" description="查看模拟批件摘要、资料包和归档记录；摘要不是正式批件。" />
    <div class="panel no-top-margin">
      <TableScrollRegion label="立项批件列表">
      <el-table data-ctms-table-id="f684b7bf-1" :data="rows" border size="small">
        <el-table-column prop="approvalNo" label="批件编号" width="155" />
        <el-table-column prop="projectNo" label="项目编号" width="130" />
        <el-table-column prop="projectName" label="项目名称" min-width="290" show-overflow-tooltip />
        <el-table-column prop="approvedAt" label="批准日期" width="115" />
        <el-table-column prop="approver" label="批准人" width="90" />
        <el-table-column label="归档资料" width="105"><template #default="scope">{{ countOf(scope.row) == null ? '无法核实' : `${countOf(scope.row)} 份` }}</template></el-table-column>
        <el-table-column prop="archivedAt" label="归档时间" width="155" />
        <el-table-column prop="status" label="状态" width="95" fixed="right"><template #default="scope"><el-tag type="success" effect="plain" size="small">{{ scope.row.status }}</el-tag></template></el-table-column>
        <el-table-column label="操作" width="260" fixed="right">
          <template #default="scope">
            <el-button type="primary" text   @click="downloadSummary(scope.row)">下载模拟摘要</el-button>
            <el-button type="primary" text   @click="openPackage(scope.row)">资料包</el-button>
            <el-button type="primary" text   @click="openArchive(scope.row)">归档记录</el-button>
          </template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>
    </div>

  </PageFrame>
  <PageFrame kind="workspace" v-if="packageVisible" class="certificate-archive-page">
    <PageHeader :title="packageRow ? `立项批件 · 资料包 · ${packageRow.approvalNo}` : '立项批件 · 资料包'">
      <template #back><PageBackButton @click="closeArchive">返回批件列表</PageBackButton></template>
    </PageHeader>
    <CertificatePackageDialog v-if="packageRow" :certificate="packageRow" :documents="packageDocs" />
    <el-empty v-else description="批件或项目不存在、编号不唯一或当前角色无权访问" />
  </PageFrame>
  <PageFrame kind="workspace" v-if="archiveVisible" class="certificate-archive-page">
    <PageHeader title="立项批件 · 归档记录">
      <template #back><PageBackButton @click="closeArchive">返回批件列表</PageBackButton></template>
    </PageHeader>
    <CertificateArchiveDialog v-if="archiveRow" :certificate="archiveRow" :documents="archiveDocuments" @open-package="goPackage" />
    <el-empty v-else description="批件或项目不存在、编号不唯一或当前角色无权访问" />
  </PageFrame>
</template>

<style scoped>
.certificate-archive-page { height: 100%; min-height: 0; overflow: auto; background: var(--ctms-page-bg); }
</style>
