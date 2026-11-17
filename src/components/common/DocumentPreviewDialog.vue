<script setup>
import { computed } from 'vue'
import { Document, Download, InfoFilled } from '@element-plus/icons-vue'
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
  <el-dialog v-model="visible" title="文档预览" width="680px" destroy-on-close top="8vh">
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

    <div class="dpd-note">
      <el-icon><InfoFilled /></el-icon>
      <span>{{ note || defaultNote }}</span>
    </div>

    <template #footer>
      <el-button :icon="Download" @click="download">下载原文件</el-button>
      <el-button type="primary" @click="visible = false">关闭</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.dpd-head { display: flex; align-items: center; gap: 12px; padding-bottom: 14px; border-bottom: 1px solid #e6e6e7; }
.dpd-ic { font-size: 28px; color: #0066f2; flex: 0 0 auto; }
.dpd-head b { display: block; font-size: 15px; color: #24242d; }
.dpd-head span { display: block; font-size: 12px; color: #898C95; margin-top: 3px; }
.dpd-meta { margin: 16px 0; }
.dpd-note { display: flex; gap: 8px; padding: 10px 12px; border-radius: 6px; background: #fbf4e2; color: #8a6a00; font-size: 12px; line-height: 1.7; }
.dpd-note .el-icon { margin-top: 3px; flex: 0 0 auto; }
</style>
