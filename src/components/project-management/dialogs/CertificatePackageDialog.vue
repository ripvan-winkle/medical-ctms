<template>
  <div class="cert-pkg-dialog">
    <el-alert title="以下为当前项目的模拟文件元数据和目录映射，不能证明文件已归档。" type="info" :closable="false" show-icon class="cp-alert" />
    <!-- 汇总条：归档资料 / 归档时间 / 状态 -->
    <div class="cp-summary">
      <div class="cp-sum">
        <span class="cp-sum-label">已登记资料</span>
        <b class="cp-sum-value">{{ rows.length }} 份</b>
      </div>
      <div class="cp-sum">
        <span class="cp-sum-label">归档时间</span>
        <b class="cp-sum-value">{{ certificate?.archivedAt || '—' }}</b>
      </div>
      <div class="cp-sum">
        <span class="cp-sum-label">状态</span>
        <el-tag type="success" effect="plain" size="small">{{ certificate?.status || '已归档' }}</el-tag>
      </div>
    </div>

    <!-- 归档明细：资料名称 / 文件 / 归档到 -->
    <TableScrollRegion label="批件归档明细">
    <el-table data-ctms-table-id="c7f3c2ae-1" :data="rows" border size="small" class="cp-table">
      <el-table-column prop="name" label="资料名称" min-width="250" show-overflow-tooltip />
      <el-table-column prop="fileName" label="文件" min-width="230" show-overflow-tooltip />
      <el-table-column prop="folder" label="映射目录" min-width="180" show-overflow-tooltip>
        <template #default="scope">
          <span :class="{ 'cp-unmapped': !scope.row.mapped }">{{ scope.row.folder }}</span>
        </template>
      </el-table-column>
    </el-table>
    </TableScrollRegion>

    <p class="cp-tip">
      此处目录来自系统预设映射；未映射的资料不会自动归档，请人工核对。
    </p>

  </div>
</template>

<script setup>
import TableScrollRegion from '../../common/TableScrollRegion.vue'
/**
 * 立项批件 · 资料包（归档记录）
 *
 * 按甲方给的图实现：汇总条（归档资料/归档时间/状态）+ 明细表（资料名称/文件/归档到）+ 底部说明。
 * 按钮只保留「关闭」—— 重跑归档、导出资料包按甲方要求先不做。
 *
 * 「归档到」由 `APPLICATION_TMF_MAP` 推导（与立项资料 → 文档库归档同一套映射）；
 * 没有映射条目的（如「项目立项申请表」）落到「重要文件夹」。
 */
import { computed } from 'vue'
import { APPLICATION_TMF_MAP } from '../../../data/applicationToTmf.js'

const props = defineProps({
  /** 批件行（approvalNo / archivedAt / status / projectNo） */
  certificate: { type: Object, default: null },
  /** 该项目的立项资料（buildDocumentsFor 的结果） */
  documents: { type: Array, default: () => [] }
})
function folderOf(key) {
  const m = APPLICATION_TMF_MAP[key]
  return m && m.path && m.path.length ? m.path.join(' / ') : '未映射'
}

/** 只列已上传文件的条目（没传文件的不在归档包里） */
const rows = computed(() =>
  (props.documents || [])
    .filter(d => d.fileName)
    .map(d => ({
      name: d.name,
      fileName: d.fileName,
      folder: folderOf(d.key),
      mapped: !!APPLICATION_TMF_MAP[d.key]
    }))
)

</script>

<style scoped>
.cp-summary {
  display: flex;
  align-items: center;
  gap: 0;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 4px;
  margin-bottom: 12px;
  overflow: hidden;
}
.cp-alert { margin-bottom: 12px; }
.cp-sum {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 9px 16px;
  flex: 1;
  border-right: 1px solid var(--el-border-color-lighter);
}
.cp-sum:last-child { border-right: none; flex: 0 0 180px; }
.cp-sum-label { color: var(--el-text-color-secondary); font-size: 13px; }
.cp-sum-value { font-size: 13px; font-weight: 500; }
.cp-table { width: 100%; }
.cp-unmapped { color: var(--el-text-color-secondary); }
.cp-tip {
  margin: 10px 0 0;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  line-height: 1.6;
}
@media (max-width: 767px) { .cp-summary { flex-wrap: wrap; } .cp-sum, .cp-sum:last-child { flex: 1 1 150px; } }
</style>
