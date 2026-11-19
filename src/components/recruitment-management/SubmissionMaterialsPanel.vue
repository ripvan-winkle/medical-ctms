<script setup>
import TableScrollRegion from '../common/TableScrollRegion.vue'
/**
 * 送审材料（只读引用）—— 2026-10-27
 *
 * ## 为什么只读
 * 机构审查 / 伦理审查 / 遗传办 递交的都是**同一批立项资料**（方案、知情同意书、
 * 研究者资质、GCP 证书…）。如果每个审批页各自再传一遍：
 *  · 方案改版 V3.1→V3.2 要传 4 次，必然出现版本对不上
 *  · 审计时说不清"伦理看到的方案"和"机构看到的方案"是不是同一版
 *
 * ⇒ 统一从「立项资料管理」（归档后在文档管理 TMF 目录树里）**引用**，本组件只读展示。
 * 新增或换版请到 项目档案 → 文档管理 上传，各审批页自动同步。
 */
import { computed } from 'vue'
import { documentLibrary } from '../../data/documentManagement.js'
import { tmfFilesOf, sortByRelevance } from '../../utils/projectTmfFiles.js'
import { useWorkspaceProject } from '../../composables/useWorkspaceProject.js'

const props = defineProps({
  /** 不传则取当前工作区项目 */
  projectNo: { type: String, default: '' },
  /** 收起时最多显示几条 */
  limit: { type: Number, default: 5 }
})

const { projectNo: wsProjectNo } = useWorkspaceProject()
const targetNo = computed(() => props.projectNo || wsProjectNo.value)

/** 该项目的全部立项资料（来自文档管理 TMF 目录树，带目录名） */
const files = computed(() => tmfFilesOf(targetNo.value))
const sorted = computed(() => sortByRelevance(files.value))
const shown = computed(() => sorted.value.slice(0, props.limit))
</script>

<template>
  <div class="sm-panel">
    <div class="sm-head">
      <strong>送审材料</strong>
      <span class="sm-sub">引用自「立项资料管理」，本页只读；新增或换版请到 文档管理 上传</span>
      <span class="sm-count">共 {{ files.length }} 份</span>
    </div>
    <TableScrollRegion v-if="files.length" label="送审材料">
    <el-table data-ctms-table-id="c888eb79-1" :data="shown" border size="small" class="project-display-table">
      <el-table-column prop="name" label="文件名称" min-width="260" show-overflow-tooltip />
      <el-table-column prop="category" label="分类" width="140" show-overflow-tooltip />
      <el-table-column label="版本" width="90" align="center">
        <template #default="{ row }">{{ row.version || '—' }}</template>
      </el-table-column>
      <el-table-column label="维护人" width="100" align="center">
        <template #default="{ row }">{{ row.owner || '—' }}</template>
      </el-table-column>
      <el-table-column label="状态" width="100" align="center">
        <template #default="{ row }">
          <el-tag size="small" effect="plain" :type="row.status === '已归档' ? 'success' : 'info'">{{ row.status || '在库' }}</el-tag>
        </template>
      </el-table-column>
    </el-table>
    </TableScrollRegion>
    <el-empty v-else description="该项目暂无立项资料，请到「立项资料管理」上传" :image-size="52" />
    <div v-if="files.length > limit" class="sm-more">仅显示前 {{ limit }} 份（按方案/知情同意/资质优先），完整清单见「立项资料管理」</div>
  </div>
</template>

<style scoped>
.sm-panel { background: #fff; border-radius: 8px; padding: 14px 18px; box-shadow: 0 1px 4px rgba(0,0,0,0.06); }
.sm-head { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; }
.sm-head strong { font-size: 14px; color: #24242d; }
.sm-sub { font-size: 12px; color: var(--ctms-text-2); }
.sm-count { margin-left: auto; font-size: 12px; color: var(--ctms-text-2); }
.sm-more { margin-top: 8px; font-size: 12px; color: var(--ctms-text-2); }
@media (max-width: 767px) {
  .sm-head { flex-wrap: wrap; }
  .sm-sub { flex: 1 1 100%; order: 1; }
}
</style>
