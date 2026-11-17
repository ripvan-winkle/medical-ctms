<script setup>
import { computed } from 'vue'
import { fieldLabel } from '../../../utils/fieldLabels.js'

/**
 * 通用详情抽屉
 *
 * 业务对象按字段逐个展示。原先直接渲染对象的英文 key，业务人员看到的是
 * projectNo / shortName / cra 这类技术字段名 —— 现改为查 fieldLabels 字典
 * 显示中文标签，原字段名以 tooltip 保留（便于与后端字段对照）。
 * 字典未登记的字段会显式标注，提示补充登记。
 */
const props = defineProps({
  modelValue: { type: Boolean, default: false },
  title: { type: String, default: '记录详情' },
  data: { type: Object, default: () => ({}) },
  /** 是否展示「操作记录」时间线 */
  showTimeline: { type: Boolean, default: true }
})
const emit = defineEmits(['update:modelValue'])
const visible = computed({ get: () => props.modelValue, set: value => emit('update:modelValue', value) })

/** 值是否适合直接展示（标量） */
function isScalar(v) {
  return v === null || v === undefined || ['string', 'number', 'boolean'].includes(typeof v)
}

/** 标量值的展示文案 */
function displayValue(v) {
  if (v === null || v === undefined || v === '') return '—'
  if (typeof v === 'boolean') return v ? '是' : '否'
  return String(v)
}

/** 扁平化后的展示行：标量直接展示，数组/对象转为可读文本 */
const rows = computed(() => {
  const out = []
  for (const [key, value] of Object.entries(props.data || {})) {
    const { label, known } = fieldLabel(key)
    if (isScalar(value)) {
      out.push({ key, label, known, kind: 'scalar', text: displayValue(value) })
    } else if (Array.isArray(value)) {
      // 数组：若元素是对象，展示条数 + 关键摘要；否则逗号连接
      if (!value.length) {
        out.push({ key, label, known, kind: 'scalar', text: '—' })
      } else if (isScalar(value[0])) {
        out.push({ key, label, known, kind: 'scalar', text: value.join('、') })
      } else {
        out.push({
          key, label, known, kind: 'list',
          text: `共 ${value.length} 条`,
          items: value.map(it => Object.entries(it)
            .filter(([, v]) => isScalar(v) && v !== '' && v !== null && v !== undefined)
            .slice(0, 4)
            .map(([k, v]) => `${fieldLabel(k).label}：${displayValue(v)}`)
            .join('　'))
        })
      }
    } else {
      out.push({
        key, label, known, kind: 'list',
        text: '（含明细）',
        items: Object.entries(value || {})
          .filter(([, v]) => isScalar(v) && v !== '' && v !== null && v !== undefined)
          .map(([k, v]) => `${fieldLabel(k).label}：${displayValue(v)}`)
      })
    }
  }
  return out
})

/** 字典未登记的字段，提示补充 */
const unknownKeys = computed(() => rows.value.filter(r => !r.known).map(r => r.key))
</script>

<template>
  <el-drawer v-model="visible" :title="title" size="600px">
    <div class="detail-list">
      <div v-for="row in rows" :key="row.key" class="detail-row">
        <el-tooltip :content="`数据字段：${row.key}`" placement="top">
          <span class="detail-label">
            {{ row.label }}
            <em v-if="!row.known" class="detail-unknown" title="该字段未在字段字典中登记">*</em>
          </span>
        </el-tooltip>
        <div class="detail-value">
          <strong>{{ row.text }}</strong>
          <ul v-if="row.kind === 'list' && row.items?.length" class="detail-sub">
            <li v-for="(it, i) in row.items" :key="i">{{ it }}</li>
          </ul>
        </div>
      </div>
      <el-empty v-if="!rows.length" description="暂无数据" :image-size="70" />
    </div>

    <el-alert v-if="unknownKeys.length" type="info" :closable="false" show-icon class="detail-tip">
      <template #title>有 {{ unknownKeys.length }} 个字段未登记中文标签</template>
      <span>带 <b>*</b> 的字段：<code>{{ unknownKeys.join('、') }}</code> —— 可在
        <code>src/utils/fieldLabels.js</code> 补充。</span>
    </el-alert>

    <template v-if="showTimeline">
      <div class="drawer-section-title">操作记录</div>
      <el-timeline>
        <el-timeline-item timestamp="2026-09-03 10:18" type="primary">当前用户查看记录</el-timeline-item>
        <el-timeline-item timestamp="2026-09-02 16:20" type="success">业务信息更新并留痕</el-timeline-item>
        <el-timeline-item timestamp="2026-09-01 09:10">系统创建记录</el-timeline-item>
      </el-timeline>
    </template>
  </el-drawer>
</template>

<style scoped>
.detail-list { display: flex; flex-direction: column; }
.detail-row {
  display: flex; align-items: flex-start; gap: 12px;
  padding: 9px 0; border-bottom: 1px dashed #e6e6e7; font-size: 13px;
}
.detail-label { flex: 0 0 130px; color: #898c95; cursor: help; }
.detail-unknown { font-style: normal; color: #d69e00; margin-left: 2px; }
.detail-value { flex: 1; min-width: 0; }
.detail-value strong { color: #24242d; font-weight: 500; word-break: break-all; }
.detail-sub { margin: 5px 0 0; padding-left: 14px; color: #50505b; font-size: 12px; line-height: 1.8; }
.detail-sub li { list-style: disc; }
.detail-tip { margin-top: 14px; }
.detail-tip span { font-size: 12px; line-height: 1.7; }
.detail-tip code { background: #fff; padding: 1px 5px; border-radius: 3px; font-size: 11px; color: #5b3fd0; }
.drawer-section-title { margin: 18px 0 10px; font-size: 13px; font-weight: 600; color: #24242d; }
</style>
