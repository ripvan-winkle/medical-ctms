<script setup>
import PageBackButton from '../common/PageBackButton.vue'
import PageFrame from '../common/PageFrame.vue'
import PageHeader from '../common/PageHeader.vue'
/**
 * 财务审批看板（合同审批 / 支出审批共用）
 *
 * 原先是「左侧一列小按钮 + 右侧一大块空白表单」，项目少时整页几乎全空，很难看。
 * 现改为：顶部 KPI → 全宽待审批表格 → 点「审批」弹窗填意见并提交。
 * 两个审批页字段不同，但版式与交互一致，故抽成一个组件，只传列定义与详情字段。
 */
import { computed, ref, toRaw, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import TableScrollRegion from '../common/TableScrollRegion.vue'
import { ElMessage } from 'element-plus'
import { Tickets, Coin, TrendCharts } from '@element-plus/icons-vue'
import { useFormLeaveGuard } from '../../composables/useFormLeaveGuard.js'

const props = defineProps({
  title: { type: String, required: true },
  /** KPI 文案，如「待审批合同」「待审批支出」 */
  kpiLabel: { type: String, default: '待审批' },
  /** 计量单位：份 / 笔 */
  unit: { type: String, default: '份' },
  items: { type: Array, default: () => [] },
  noKey: { type: String, required: true },
  amountKey: { type: String, default: 'amount' },
  /** 表格列：{ prop, label, width?, minWidth?, align?, money?, showOverflowTooltip? } */
  columns: { type: Array, default: () => [] },
  /** 弹窗详情字段：{ label, key, money?, span? } */
  detailFields: { type: Array, default: () => [] },
  projectNo: { type: String, default: '' },
  role: { type: String, default: '' },
  allowed: { type: Boolean, default: false },
  editable: { type: Boolean, default: false },
  canEdit: { type: Function, default: () => false },
  emptyText: { type: String, default: '当前没有待审批事项' }
})
const emit = defineEmits(['approve'])

const route = useRoute()
const router = useRouter()
const detailOpen = computed(() => route.query.detail === 'finance-approval')
const recordKey = computed(() => typeof route.query.record === 'string' ? route.query.record : '')
const current = ref(null)
const opinion = ref('')
const context = ref(null)
const { markBaseline } = useFormLeaveGuard(() => ({ opinion: opinion.value }), () => detailOpen.value && !!context.value, () => {})

function matchingRecord() {
  if (!detailOpen.value || !recordKey.value || !props.allowed || !props.projectNo) return null
  const matches = props.items.filter(item => String(item.id) === recordKey.value && item.projectNo === props.projectNo)
  if (matches.length !== 1) return null
  const row = matches[0]
  return row.id != null && row[props.noKey] && props.items.filter(item => String(item.id) === recordKey.value).length === 1 && props.items.filter(item => item[props.noKey] === row[props.noKey]).length === 1 ? row : null
}
function initializeDetail() {
  if (!detailOpen.value || context.value) return
  const row = matchingRecord()
  if (!row) return
  current.value = row
  context.value = { projectNo: props.projectNo, role: props.role, snapshot: JSON.stringify(row) }
  opinion.value = ''
  markBaseline()
}
watch([detailOpen, recordKey], () => {
  current.value = null; context.value = null; opinion.value = ''
  initializeDetail()
}, { immediate: true })
watch([() => props.allowed, () => props.projectNo, () => props.items], initializeDetail)
function closeDetail() {
  const { detail, record, mode, tab, ...query } = route.query
  router.replace({ query })
}

const money = v => `¥${Number(v || 0).toLocaleString('zh-CN')}`
const totalAmount = computed(() => props.items.reduce((n, x) => n + Number(x[props.amountKey] || 0), 0))
const maxAmount = computed(() => props.items.reduce((m, x) => Math.max(m, Number(x[props.amountKey] || 0)), 0))
const approvalCurrent = computed(() => {
  const item = current.value
  return !!item && !!props.allowed && !!context.value && props.projectNo === context.value.projectNo && props.role === context.value.role && item.projectNo === props.projectNo && props.items.some(row => toRaw(row) === toRaw(item)) && props.items.filter(row => String(row.id) === String(item.id)).length === 1 && props.items.filter(row => row[props.noKey] === item[props.noKey]).length === 1 && JSON.stringify(item) === context.value.snapshot
})

function openApprove(row) {
  if (!props.allowed || !props.projectNo || row?.projectNo !== props.projectNo || row.id == null || !row[props.noKey] || props.items.filter(item => String(item.id) === String(row.id)).length !== 1 || props.items.filter(item => item[props.noKey] === row[props.noKey]).length !== 1) return ElMessage.warning('审批记录不存在、编号不唯一或无权操作')
  router.push({ query: { ...route.query, detail: 'finance-approval', record: String(row.id) } })
}

function submit(result) {
  if (!props.canEdit()) return ElMessage.warning('当前角色无权审批或项目已变化')
  if (!opinion.value.trim()) return ElMessage.warning('请输入审批意见')
  const item = current.value
  if (!approvalCurrent.value) return ElMessage.warning('项目、权限或审批记录已变化，请返回列表重新选择')
  const value = opinion.value.trim()
  markBaseline()
  emit('approve', { item, result, opinion: value })
  closeDetail()
}
</script>

<template>
  <PageFrame v-show="!detailOpen" class="management-table-wrap fin-approval">
    <PageHeader :title="title" />
    <div class="fin-approval-list">
    <div class="fin-kpis">
      <div class="fin-kpi">
        <span class="fin-kpi-icon blue"><el-icon><Tickets /></el-icon></span>
        <div><span>{{ kpiLabel }}</span><b>{{ items.length }}<em>{{ unit }}</em></b></div>
      </div>
      <div class="fin-kpi">
        <span class="fin-kpi-icon amber"><el-icon><Coin /></el-icon></span>
        <div><span>待审批金额</span><b>{{ money(totalAmount) }}</b></div>
      </div>
      <div class="fin-kpi">
        <span class="fin-kpi-icon green"><el-icon><TrendCharts /></el-icon></span>
        <div><span>最大单笔</span><b>{{ money(maxAmount) }}</b></div>
      </div>
    </div>

    <div class="project-table-toolbar">
      <div class="project-table-toolbar-left">
        <strong>{{ title }}</strong>
        <span>共 {{ items.length }} {{ unit }}待处理 · 金额合计 {{ money(totalAmount) }}</span>
      </div>
      <div class="project-table-toolbar-right">
        <!-- 列配置按钮由全局 TableColumnConfigurator 注入，避免多出一行 -->
        <span data-ctms-tools-slot></span>
      </div>
    </div>

    <div v-if="!items.length" class="fin-empty">
      <el-icon><Tickets /></el-icon>
      <p>{{ emptyText }}</p>
    </div>

    <TableScrollRegion v-else class="list-table-scroll" :label="title">
      <el-table data-ctms-table-id="f2807c6e-1" :data-ctms-table-variant="noKey" :data="items" border stripe max-height="420" size="small" class="project-display-table">
        <el-table-column type="index" label="序号" width="56" align="center" />
        <el-table-column
          v-for="c in columns"
          :key="c.prop"
          :prop="c.prop"
          :fixed="c.prop === noKey ? 'left' : undefined"
          :label="c.label"
          :width="c.width"
          :min-width="c.minWidth"
          :align="c.align || 'left'"
          :show-overflow-tooltip="c.showOverflowTooltip"
        >
          <template v-if="c.money" #default="s">
            <span class="fin-money">{{ money(s.row[c.prop]) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="92" align="center" fixed="right">
          <template #default><el-tag type="warning" effect="plain" size="small">待审批</el-tag></template>
        </el-table-column>
        <el-table-column label="操作" width="88" fixed="right" align="center">
          <template #default="s">
            <span class="fin-action-object">{{ s.row[noKey] }}</span>
            <el-button type="primary" text   :aria-label="`${editable ? '审批' : '查看'} ${s.row[noKey]}`" @click="openApprove(s.row)">{{ editable ? '审批' : '查看' }}</el-button>
          </template>
        </el-table-column>
      </el-table>
    </TableScrollRegion>
    </div>

  </PageFrame>
  <PageFrame v-if="detailOpen" kind="workspace" class="fin-approval-page" :aria-label="`${title}详情`">
      <PageHeader :title="`${title}详情`">
        <template #back><PageBackButton @click="closeDetail">返回{{ title }}</PageBackButton></template>
      </PageHeader>
      <template v-if="approvalCurrent">
        <el-alert class="fin-simulation-note" title="审批为前端模拟，结果仅保存在当前会话，刷新后重置。" type="info" :closable="false" show-icon />
        <div class="fin-detail-head">
          <div class="fin-detail-no">
            <b>{{ current[noKey] }}</b>
            <el-tag type="warning" effect="plain" size="small">待审批</el-tag>
          </div>
          <div class="fin-detail-amount">{{ money(current[amountKey]) }}</div>
        </div>

        <div class="fin-detail-grid">
          <div v-for="f in detailFields" :key="f.key" :class="{ 'span-2': f.span === 2 }">
            <span>{{ f.label }}</span>
            <b>{{ f.money ? money(current[f.key]) : (current[f.key] || '—') }}</b>
          </div>
        </div>

        <el-form v-if="editable" label-position="top" class="fin-opinion">
          <el-form-item label="审批意见" required>
            <el-input v-model="opinion" type="textarea" :rows="4" maxlength="500" show-word-limit placeholder="请输入审批意见（通过或驳回都需填写）" />
          </el-form-item>
        </el-form>
        <p v-else>当前角色可查看记录，无审批权限。</p>
      </template>
      <el-empty v-else :description="context ? '项目、角色或审批记录已变化，意见草稿已保留；恢复原上下文后可继续，或返回列表重新选择。' : '审批记录不存在、编号不唯一、项目不匹配或当前无权访问。'" />
      <div class="fin-approval-actions">
        <el-button @click="closeDetail">取消</el-button>
        <el-button v-if="approvalCurrent && editable" type="danger" plain @click="submit('驳回')">驳回</el-button>
        <el-button v-if="approvalCurrent && editable" type="primary" @click="submit('通过')">通过</el-button>
      </div>
  </PageFrame>
</template>

<style scoped>
.fin-simulation-note { margin-bottom: 12px; }
.fin-action-object { display: none; }
@media (max-width: 767px) {
  .fin-action-object { display: block; color: var(--ctms-text-2); font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); overflow-wrap: anywhere; }
}
.fin-approval-list { display: flex; flex-direction: column; min-height: 0; height: 100%; }
.fin-approval-list .list-table-scroll { flex: 0 1 auto; overflow: auto; }
.fin-approval-list .list-table-scroll > :deep(.el-table) { height: auto !important; }
.fin-approval-page { height: 100%; overflow: auto; }
.fin-approval-actions { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 8px; margin-top: 20px; }
.fin-kpis { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 10px; }
.fin-kpi {
  display: flex; align-items: center; gap: 12px;
  padding: 12px 14px; border: 1px solid var(--ctms-border-light); border-radius: 8px; background: #fff;
}
.fin-kpi > div { min-width: 0; }
.fin-kpi > div > span { display: block; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-3); }
.fin-kpi b { display: block; margin-top: 3px; font-size: 20px; font-weight: 600; color: var(--ctms-text-1); overflow-wrap: anywhere; }
.fin-kpi b em { font-style: normal; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); font-weight: 400; color: var(--ctms-text-3); margin-left: 3px; }
.fin-kpi-icon {
  width: 36px; height: 36px; flex: none; border-radius: 9px;
  display: inline-flex; align-items: center; justify-content: center; font-size: 18px;
}
.fin-kpi-icon.blue { background: #e8f0fe; color: #1a5fb4; }
.fin-kpi-icon.amber { background: #fdf3e2; color: #b7791f; }
.fin-kpi-icon.green { background: #e8f5ec; color: var(--el-color-success); }

.fin-money { color: #1a5fb4; font-weight: 600; }

.fin-empty {
  flex: 1; min-height: 0; display: flex; flex-direction: column;
  align-items: center; justify-content: center; gap: 10px;
  border: 1px solid var(--ctms-border-light); border-radius: 8px; background: #fff;
  color: var(--ctms-text-3);
}
.fin-empty .el-icon { font-size: 30px; color: #c7ccd4; }
.fin-empty p { margin: 0; font-size: 13px; }

.fin-detail-head {
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  padding: 12px 14px; border-radius: 8px; background: #f5f8fd; border: 1px solid #dbe6f6;
}
.fin-detail-no { display: flex; align-items: center; gap: 8px; }
.fin-detail-no b { font-size: 14px; color: var(--ctms-text-1); }
.fin-detail-amount { font-size: 22px; font-weight: 700; color: #1a5fb4; letter-spacing: .3px; }

.fin-detail-grid {
  display: grid; grid-template-columns: 1fr 1fr; gap: 0;
  margin: 12px 0; border: 1px solid var(--ctms-border-light); border-radius: 8px; overflow: hidden;
}
.fin-detail-grid > div { padding: 9px 12px; border-bottom: 1px solid #f1f1f2; border-right: 1px solid #f1f1f2; min-width: 0; }
.fin-detail-grid > div:nth-child(2n) { border-right: 0; }
.fin-detail-grid > div.span-2 { grid-column: span 2; border-right: 0; }
.fin-detail-grid span { display: block; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-3); }
.fin-detail-grid b { display: block; margin-top: 3px; font-size: 13px; font-weight: 500; color: var(--ctms-text-1); word-break: break-all; }

.fin-opinion :deep(.el-form-item) { margin-bottom: 0; }
@media (max-width: 767px) {
  .fin-kpis { grid-template-columns: 1fr; }
  .fin-detail-head { flex-wrap: wrap; }
  .fin-detail-grid { grid-template-columns: 1fr; }
  .fin-detail-grid > div.span-2 { grid-column: auto; }
}
</style>
