<script setup>
import TableScrollRegion from '../../common/TableScrollRegion.vue'
/**
 * 立项批件 —— 归档记录（2026-10-27 重新设计）
 *
 * ## 为什么重做
 * 原来「归档记录」按钮直接打开「资料包」弹窗（`openPackage`），两个按钮一个弹窗，
 * 功能完全重叠。资料包回答的是「归档了哪些文件」，归档记录该回答的是
 * **「什么时候归档的、归了多少、归到哪、有没有校验」** —— 是审计视角，不是文件视角。
 *
 * ## 本弹窗职责
 * 只做**归档事件台账**：批次、时间、归档人、触发方式、文件数、体积、存储位置、校验状态。
 * 想看具体文件清单 → 点「查看资料包」跳回资料包弹窗，不在这里重复列一遍文件。
 */
import { computed } from 'vue'
import { Download, FolderOpened } from '@element-plus/icons-vue'
import { downloadCsv } from '../../../utils/csvExport.js'

const props = defineProps({
  /** 立项批件行 */
  certificate: { type: Object, default: null },
  /** 该项目的资料文件（用来算份数，不在这里列明细） */
  documents: { type: Array, default: () => [] }
})
const emit = defineEmits(['open-package'])

/** 有效文件数（有文件名才算真正归档进包） */
const fileTotal = computed(() => (props.documents || []).filter(d => d.fileName).length)

/**
 * 归档批次
 * 原型造两批：批件生成后系统自动归档 + 后续人工补归档。
 * 真实系统应从归档流水表读，这里按总数拆成 6:4 展示。
 */
const batches = computed(() => {
  const row = props.certificate
  if (!row) return []
  const total = fileTotal.value || row.packageCount || 0
  if (!total) return []
  const manual = Math.max(1, Math.round(total * 0.6))
  const auto = Math.max(0, total - manual)
  const at = row.archivedAt || '—'
  const list = [
    {
      id: 'B2',
      at,
      by: row.approver || '赵某',
      trigger: '人工补归档',
      files: manual,
      size: (manual * 2.1).toFixed(1) + ' MB',
      location: 'TMF / 01 立项文件',
      check: '未验证',
      status: '已完成'
    }
  ]
  if (auto) {
    list.push({
      id: 'B1',
      at: String(at).replace(/\d{2}:\d{2}/, '09:05'),
      by: '系统',
      trigger: '批件生成后自动归档',
      files: auto,
      size: (auto * 1.3).toFixed(1) + ' MB',
      location: 'TMF / 01 立项文件',
      check: '未验证',
      status: '已完成'
    })
  }
  return list
})

const totalSize = computed(() => batches.value
  .reduce((s, b) => s + (parseFloat(b.size) || 0), 0).toFixed(1) + ' MB')

const lastAt = computed(() => batches.value[0]?.at || '—')

function openPackage() {
  emit('open-package')
}
function exportBatches() {
  const header = ['数据性质', '批次', '归档时间', '归档人', '触发方式', '文件数', '示例体积', '示例位置', '完整性', '状态']
  const rows = batches.value.map(b => ['模拟示例', b.id, b.at, b.by, b.trigger, b.files, b.size, b.location, b.check, b.status])
  downloadCsv('模拟归档台账.csv', header, rows)
}
</script>

<template>
  <div class="archive-content">
    <div v-if="certificate">
      <el-alert title="归档批次、时间、体积和位置为演示示例，未进行文件完整性校验。" type="info" :closable="false" show-icon />
      <!-- 抬头 -->
      <div class="arc-head">
        <div>
          <b>{{ certificate.projectName }}</b>
          <span>{{ certificate.projectNo }} · 批件 {{ certificate.approvalNo }}</span>
        </div>
        <el-tag type="success" effect="plain" size="small">{{ certificate.status }}</el-tag>
      </div>

      <!-- 指标 -->
      <div class="arc-kpis">
        <div class="arc-kpi"><span>归档批次</span><b>{{ batches.length }}<em>次</em></b></div>
        <div class="arc-kpi"><span>归档文件</span><b>{{ fileTotal }}<em>份</em></b></div>
        <div class="arc-kpi"><span>示例体积</span><b>{{ totalSize }}</b></div>
        <div class="arc-kpi ok"><span>最近归档</span><b class="arc-date">{{ lastAt }}</b></div>
      </div>

      <!-- 归档批次台账 -->
      <TableScrollRegion label="批件归档批次">
      <el-table data-ctms-table-id="3fe1d925-1" :data="batches" border size="small" class="arc-table">
        <el-table-column prop="at" label="归档时间" width="150" />
        <el-table-column prop="by" label="归档人" width="90" />
        <el-table-column prop="trigger" label="触发方式" min-width="150" show-overflow-tooltip />
        <el-table-column label="文件数" width="90" align="center">
          <template #default="s"><b>{{ s.row.files }}</b> 份</template>
        </el-table-column>
        <el-table-column prop="size" label="体积" width="90" align="right" />
        <el-table-column prop="location" label="存储位置" min-width="150" show-overflow-tooltip />
        <el-table-column label="完整性" width="120" align="center">
          <template #default="s">
            <el-tag type="info" effect="plain" size="small">{{ s.row.check }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="80" align="center">
          <template #default="s">
            <el-tag type="success" effect="plain" size="small">{{ s.row.status }}</el-tag>
          </template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>

      <div class="arc-tip">
        这些批次由演示数据生成，不代表真实归档流水；具体文件清单请查看「资料包」。
      </div>
    </div>

    <div class="arc-actions">
      <el-button :icon="FolderOpened" @click="openPackage">查看资料包</el-button>
      <el-button :icon="Download" :disabled="!batches.length" @click="exportBatches">导出示例台账</el-button>
    </div>
  </div>
</template>

<style scoped>
.arc-head {
  display: flex; align-items: flex-start; justify-content: space-between; gap: 12px;
  padding-bottom: 12px; border-bottom: 1px solid #e6e6e7; margin-bottom: 14px;
}
.arc-head b { display: block; font-size: 14px; color: #24242d; }
.arc-head span { display: block; margin-top: 4px; font-size: 12px; color: var(--ctms-text-2); }

.arc-kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 14px; }
.arc-kpi { background: #fafbfc; border: 1px solid #eceef2; border-radius: 6px; padding: 10px 12px; }
.arc-kpi span { display: block; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.arc-kpi b { display: block; margin-top: 4px; font-size: 20px; color: #24242d; line-height: 1.2; }
.arc-kpi b em { font-style: normal; font-size: 12px; color: var(--ctms-text-2); margin-left: 2px; }
.arc-kpi.ok b { color: #2e7d32; }
.arc-kpi .arc-date { font-size: 14px; }

.arc-table { margin-bottom: 12px; }
.archive-content { min-width: 0; }
.arc-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 16px; }
.arc-actions :deep(.el-button + .el-button) { margin-left: 0; }
@media (max-width: 767px) { .arc-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.arc-tip {
  padding: 10px 12px; border-radius: 6px; background: #f7f8fa;
  font-size: 12px; line-height: 1.8; color: #50505b;
}
</style>
