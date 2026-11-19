<script setup>
import { computed } from 'vue'
import { Document, Download } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'

/**
 * 文档预览弹窗（全站复用）
 *
 * 真实系统中此处应内嵌 PDF/DOCX 阅读器（如 pdf.js / OnlyOffice）或提供下载。
 * 原型阶段展示文件真实元信息 + 明确说明阅读器需后端支持，
 * 避免出现"点了没反应"或"假装预览成功"。
 */
const props = defineProps({
  modelValue: { type: Boolean, default: false },
  /** 文件名 */
  fileName: { type: String, default: '' },
  /** 元信息：{ 标签: 值 } */
  meta: { type: Object, default: () => ({}) },
  metaColumns: { type: Number, default: 2 },
  /** 顶部说明（可选，覆盖默认文案） */
  note: { type: String, default: '' }
})
const emit = defineEmits(['update:modelValue'])

const visible = computed({ get: () => props.modelValue, set: v => emit('update:modelValue', v) })

const defaultNote = '原型阶段展示文件元信息。真实系统此处内嵌 PDF / DOCX 阅读器（pdf.js、OnlyOffice 等）或提供原文件下载；预览行为应写入操作留痕。'

function download() {
  ElMessage.info('当前仅展示文档元信息，原文件下载服务尚未连接')
}
</script>

<template>
  <el-dialog v-model="visible" title="文档预览" width="680px" destroy-on-close append-to-body top="8vh">
    <div class="dpd-head">
      <el-icon class="dpd-ic"><Document /></el-icon>
      <div>
        <b>{{ fileName || '未命名文档' }}</b>
        <span>以下为当前记录中的文档元信息</span>
      </div>
    </div>

    <el-descriptions v-if="Object.keys(meta).length" :column="metaColumns" border size="small" class="dpd-meta">
      <el-descriptions-item v-for="(v, k) in meta" :key="k" :label="k">{{ v || '—' }}</el-descriptions-item>
    </el-descriptions>

    <el-alert :title="note || defaultNote" type="info" show-icon :closable="false" />

    <template #footer>
      <el-button :icon="Download" @click="download">下载原文件</el-button>
      <el-button type="primary" @click="visible = false">关闭</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.dpd-head { display: flex; align-items: center; gap: 12px; padding-bottom: 14px; border-bottom: 1px solid #e6e6e7; }
.dpd-ic { font-size: 28px; color: #0066f2; flex: 0 0 auto; }
.dpd-head b { display: block; font-size: var(--ctms-fs-section-title); line-height: 24px; color: #24242d; }
.dpd-head span { display: block; font-size: 12px; color: var(--ctms-text-2); margin-top: 3px; }
.dpd-head > div { min-width: 0; overflow-wrap: anywhere; }
.dpd-meta { margin: var(--space-4) 0; }
.dpd-meta :deep(.el-descriptions__cell) { overflow-wrap: anywhere; }
</style>
