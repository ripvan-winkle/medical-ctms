<script setup>
import { computed } from 'vue'
import { Document } from '@element-plus/icons-vue'
import ReportPreview from '../ReportPreview.vue'
import { reportHtml } from '../../../utils/susarReport.js'
import { publishedTemplateOf, templateFieldsOf, templateFieldCount } from '../../../data/reportTemplates.js'

/**
 * SUSAR / SAE 报告预览与打印
 *
 * 报告按**该事件类型当前生效（已发布）的报告模板**渲染 —— 模板决定选哪些字段、顺序与分组，
 * 字段取值统一走 `utils/susarReport.js`（预览、打印、导出同一条链路）。
 * 模板在「安全事件 → 报告模板」维护。
 */
const props = defineProps({ modelValue: Boolean, record: Object })
const emit = defineEmits(['update:modelValue', 'export'])

/** 当前生效模板；没有已发布模板时回退为全部字段 */
const template = computed(() => (props.record ? publishedTemplateOf(props.record.eventType) : null))
const fields = computed(() => (template.value ? templateFieldsOf(template.value) : null))

function printReport() {
  if (!props.record) return
  const win = window.open('', '_blank', 'width=980,height=760')
  if (!win) return
  win.document.write(reportHtml(props.record, template.value))
  win.document.close()
  win.focus()
  win.print()
}
</script>

<template>
  <el-dialog :model-value="modelValue" title="个例安全性报告" width="920px" align-center @close="emit('update:modelValue', false)">
    <template v-if="record">
      <div class="srd-tpl">
        <el-icon><Document /></el-icon>
        <span>
          报告模板：<b>{{ template ? template.name : '（无已发布模板，按全部字段渲染）' }}</b>
          <template v-if="template"> · {{ template.version }} · 共 {{ templateFieldCount(template) }} 个字段</template>
        </span>
        <el-tag v-if="!template" type="warning" effect="plain" size="small">未发布模板</el-tag>
      </div>

      <ReportPreview
        :record="record"
        :fields="fields"
        :header="template?.header || null"
        :footer="template?.footer || null"
        :scrollable="false"
      />
    </template>
    <template #footer>
      <el-button :disabled="!record" @click="printReport">打印</el-button>
      <el-button type="primary" :disabled="!record" @click="emit('export', record)">导出报告</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.srd-tpl {
  display: flex; align-items: center; gap: 7px;
  padding: 7px 10px; margin-bottom: 12px;
  border-radius: var(--ctms-radius-card);
  background: var(--ctms-primary-light); color: var(--ctms-primary);
  font-size: var(--ctms-fs-aux);
}
.srd-tpl b { font-weight: 500; }
.srd-tpl .el-tag { margin-left: auto; }
</style>
