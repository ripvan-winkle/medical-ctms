<script setup>
import TableScrollRegion from '../../common/TableScrollRegion.vue'
/**
 * 立项申请详情面板
 *
 * 原先「查看」走的是通用详情抽屉（只渲染字段键值），看不到立项申请最要紧的东西
 * —— **资料清单与附件**。这里补齐：
 *   基本信息 / 资料清单与附件（可在线查看）/ 审批流程 / 操作记录
 *
 * 资料清单按该申请的**项目类型 + 子类型**从「资料清单模板」生成，
 * 已有逐项资料时展示其记录；历史数据只有总体完整度时明确标记逐项状态未知。
 */
import { computed, ref } from 'vue'
import { Document, Files, Stamp, CircleCheck, Warning } from '@element-plus/icons-vue'
import EngineApprovalPanel from '../../common/EngineApprovalPanel.vue'
import DocumentPreviewDialog from '../../common/DocumentPreviewDialog.vue'
import { getProjectDocumentChecklist } from '../../../data/projectTypeConfig.js'
import { applicationDocumentRows } from '../../../utils/applicationDocuments.js'

const props = defineProps({
  /** 立项申请行 */
  row: { type: Object, default: null }
})

/** 按项目类型生成资料清单 */
const checklist = computed(() => {
  if (!props.row) return []
  return getProjectDocumentChecklist(props.row.projectType || '药物临床试验', props.row.projectSubType || '')
})

const documents = computed(() => applicationDocumentRows(checklist.value, props.row))
const requiredCount = computed(() => documents.value.filter(d => d.required).length)
const uploadedRequired = computed(() => documents.value.filter(d => d.required && d.uploaded === true).length)
const missingRequired = computed(() => documents.value.filter(d => d.required && d.uploaded === false))
const attachmentStatusKnown = computed(() => Array.isArray(props.row?.applicationDocuments))

function statusType(s) {
  if (s === '已通过') return 'success'
  if (s === '已退回') return 'danger'
  if (s === '审批中') return 'warning'
  return 'info'
}

/* ---------- 附件在线查看（复用全站统一预览） ---------- */
const previewVisible = ref(false)
const previewRow = ref(null)
function openPreview(row) { previewRow.value = row; previewVisible.value = true }

/** 是否允许修改（与列表页「修改」按钮同一规则） */
const canEdit = computed(() => ['草稿', '待受理', '已退回'].includes(props.row?.status))
</script>

<template>
  <section class="application-detail-panel">
    <template v-if="row">
      <div class="ad-head">
        <div class="ad-head-main">
          <strong>{{ row.projectName }}</strong>
          <span>{{ row.sponsor }} · {{ row.department }} · PI {{ row.pi }}</span>
        </div>
        <el-tag :type="statusType(row.status)" effect="plain" size="small">{{ row.status }}</el-tag>
      </div>

      <div class="ad-prog">
        <span class="k">资料完整度</span>
        <el-progress :percentage="row.completeness ?? 0" :stroke-width="8" style="width:220px"><span class="ctms-progress-value">{{ row.completeness ?? 0 }}%</span></el-progress>
        <span class="ad-prog-hint">
          必备 {{ requiredCount }} 项 · 已上传 {{ attachmentStatusKnown ? uploadedRequired : '未知' }} 项
          <b v-if="missingRequired.length" class="warn">缺 {{ missingRequired.length }} 项</b>
        </span>
        <el-tag v-if="canEdit" type="warning" effect="plain" size="small" style="margin-left:auto">当前状态可修改</el-tag>
        <el-tag v-else type="info" effect="plain" size="small" style="margin-left:auto">当前状态不可修改</el-tag>
      </div>

      <div class="ad-block-title">基本信息</div>
      <div class="ad-kv">
        <span class="k">申请编号</span><span class="v">{{ row.id }}</span>
        <span class="k">项目编号</span><span class="v">{{ row.projectNo || '待生成' }}</span>
        <span class="k">项目类型</span><span class="v">{{ row.projectType }}</span>
        <span class="k">项目子类型</span><span class="v">{{ row.projectSubType || '—' }}</span>
        <span class="k">试验分期</span><span class="v">{{ row.phase || '—' }}</span>
        <span class="k">来源</span><span class="v">{{ row.source || '—' }}</span>
        <span class="k">提交时间</span><span class="v">{{ row.submittedAt || '—' }}</span>
        <span class="k">申办方</span><span class="v">{{ row.sponsor || '—' }}</span>
      </div>

      <div class="ad-block-title">
        <el-icon><Files /></el-icon>
        <span>资料清单与附件</span>
        <em>按「{{ row.projectType }} / {{ row.projectSubType || '—' }}」的资料清单生成</em>
      </div>
      <el-alert v-if="!attachmentStatusKnown" title="该历史模拟记录没有逐项附件数据，无法确认每份资料的上传状态。" type="info" :closable="false" show-icon />
      <TableScrollRegion label="立项申请资料详情">
      <el-table data-ctms-table-id="c688d3b7-1" :data="documents" border size="small" class="project-display-table" max-height="360">
        <el-table-column type="index" label="序号" width="56" align="center" />
        <el-table-column prop="category" label="目录" width="110" show-overflow-tooltip />
        <el-table-column prop="name" label="文件清单" min-width="200" show-overflow-tooltip>
          <template #default="s">
            <span>{{ s.row.name }}</span>
            <span v-if="s.row.required" class="required-mark"> *</span>
          </template>
        </el-table-column>
        <el-table-column prop="version" label="版本" width="76" align="center" />
        <el-table-column prop="fileName" label="已上传文件" min-width="200" show-overflow-tooltip>
          <template #default="s">{{ s.row.fileName || '—' }}</template>
        </el-table-column>
        <el-table-column label="状态" width="90" align="center">
          <template #default="s">
            <el-tag :type="s.row.uploaded === null ? 'info' : s.row.uploaded ? 'success' : 'danger'" effect="plain" size="small">
              {{ s.row.uploaded === null ? '未知' : s.row.uploaded ? '已上传' : '缺失' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="100" align="center" fixed="right">
          <template #default="s">
            <el-button type="primary" text v-if="s.row.uploaded"   size="small" @click="openPreview(s.row)">在线查看</el-button>
            <span v-else class="ad-dash">—</span>
          </template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>

      <div v-if="missingRequired.length" class="ad-warn">
        <el-icon><Warning /></el-icon>
        <div>
          <strong>立项必备但缺失 {{ missingRequired.length }} 项</strong>
          <span>{{ missingRequired.map(d => d.category + ' / ' + d.name).join('；') }}</span>
        </div>
      </div>
      <div v-else-if="attachmentStatusKnown" class="ad-ok">
        <el-icon><CircleCheck /></el-icon>
        <span>立项必备资料已齐备</span>
      </div>

      <div class="ad-block-title">
        <el-icon><Stamp /></el-icon>
        <span>审批流程</span>
      </div>
      <EngineApprovalPanel
        process-definition-key="CTMS_ProjectApplication"
        :business-key="row.id || ''"
        :business-name="row.projectName || ''"
        :record="row"
        :summary-fields="['sponsor', 'projectType', 'phase', 'pi', 'submittedAt', 'status']"
      />

      <div class="ad-block-title">
        <el-icon><Document /></el-icon>
        <span>操作记录</span>
      </div>
      <div class="ad-log">
        <div class="ad-log-item">
          <span class="dot" />
          <div>
            <b>{{ row.status === '草稿' ? '保存草稿' : '提交立项申请' }}</b>
            <em>{{ row.submittedAt || '—' }}</em>
          </div>
        </div>
        <div class="ad-log-item">
          <span class="dot" />
          <div>
            <b>来源：{{ row.source || '—' }}</b>
            <em>{{ row.submittedAt || '—' }}</em>
          </div>
        </div>
      </div>
    </template>

  </section>

  <DocumentPreviewDialog
    v-model="previewVisible"
    :file-name="previewRow ? previewRow.fileName : ''"
    :meta="previewRow ? {
      '资料目录': previewRow.category || '—',
      '文件清单': previewRow.name || '—',
      '版本': previewRow.version || '—',
      '上传人': previewRow.uploader || '—',
      '上传时间': previewRow.updatedAt || '—',
      '来源': '立项申请随附资料'
    } : {}"
  />
</template>

<style scoped>
.application-detail-panel { min-width: 0; padding: 20px; border: 1px solid var(--ctms-border); border-radius: var(--ctms-radius-card); background: #fff; }
@media (max-width: 767px) { .application-detail-panel { padding: 12px; } .ad-prog, .ad-head, .ad-block-title { flex-wrap: wrap; } .ad-kv { grid-template-columns: 92px minmax(0, 1fr) !important; } }

.ad-head { display: flex; align-items: center; gap: 12px; padding-bottom: 12px; border-bottom: 1px solid #e6e6e7; }
.ad-head-main strong { font-size: var(--ctms-fs-section-title); line-height: 24px; color: #24242d; display: block; }
.ad-head-main span { display: block; font-size: 12px; color: var(--ctms-text-2); margin-top: 3px; }
.ad-head .el-tag { margin-left: auto; }

.ad-prog { display: flex; align-items: center; gap: 12px; padding: 12px 0; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); }
.ad-prog .k { color: var(--ctms-text-2); }
.ad-prog-hint { color: #50505b; }
.ad-prog-hint .warn { color: #d75d5d; margin-left: 4px; }

.ad-block-title { display: flex; align-items: center; gap: 7px; font-size: 13px; font-weight: 600; color: #24242d; margin: 16px 0 10px; }
.ad-block-title .el-icon { color: #0066f2; }
.ad-block-title em { font-style: normal; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); font-weight: 400; }

.ad-kv { display: grid; grid-template-columns: 92px 1fr 92px 1fr; gap: 8px 12px; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); }
.ad-kv .k { color: var(--ctms-text-2); }
.ad-kv .v { color: #24242d; }

.required-mark { color: #a01838; }
.ad-dash { color: #b4b7be; }

.ad-warn { display: flex; gap: 9px; margin-top: 12px; padding: 11px 13px; border-radius: 6px; background: #fbf4e2; color: #8a6a00; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); }
.ad-warn .el-icon { margin-top: 3px; flex: 0 0 auto; }
.ad-warn strong { display: block; margin-bottom: 3px; }
.ad-ok { display: flex; align-items: center; gap: 8px; margin-top: 12px; padding: 11px 13px; border-radius: 6px; background: #f2faf5; color: #2f7d52; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); }

.ad-log { display: flex; flex-direction: column; gap: 10px; }
.ad-log-item { display: flex; gap: 10px; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); }
.ad-log-item .dot { width: 7px; height: 7px; border-radius: 50%; background: #0066f2; margin-top: 6px; flex: 0 0 7px; }
.ad-log-item b { display: block; color: #24242d; font-weight: 500; }
.ad-log-item em { font-style: normal; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
</style>
