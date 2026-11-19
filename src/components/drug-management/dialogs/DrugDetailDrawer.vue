<script setup>
import { useFilterDraft } from '../../../composables/useFilterDraft.js'
import { drugLogRemark } from '../../../utils/drugLogDisplay.js'
import { ref, computed, resolveComponent, watch } from 'vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
const drawerComponent = resolveComponent('el-drawer')
const props=defineProps({modelValue:Boolean,page:Boolean,drug:{type:Object,default:null}});defineEmits(['update:modelValue'])
const previewVisible=ref(false);const previewReport=ref(null)
const codeKeyword = ref(''), codeStatus = ref('')
const { draft: filterDraft, apply: applyFilters } = useFilterDraft({ codeKeyword, codeStatus })
const { role } = useRoleManagement()
watch([() => props.drug?.id, role], () => { codeKeyword.value = ''; codeStatus.value = ''; previewVisible.value = false; previewReport.value = null }, { flush: 'sync' })
function viewReport(row){previewReport.value=row;previewVisible.value=true}
function reportTagType(v){return v==='合格'?'success':v?.includes('异常')||v?.includes('待确认')?'warning':'info'}
function statusType(v){if(v==='正常')return'success';if(v==='近效期')return'warning';if(v==='低库存'||v==='已隔离')return'danger';return'info'}
function codeStatusType(v){if(v==='在库')return'success';if(v==='已发放')return'primary';if(v==='已隔离')return'danger';return'info'}
const codeCounts = computed(() => {
  const counts = { 在库: 0, 已发放: 0, 已隔离: 0, 历史已用: 0 }
  ;(props.drug?.codes || []).forEach(c => { if (counts[c.status] !== undefined) counts[c.status]++ })
  return counts
})
const codeStatusOptions = computed(() => [...new Set((props.drug?.codes || []).map(code => code.status).filter(Boolean))])
const filteredCodes = computed(() => {
  const keyword = codeKeyword.value.trim().toLowerCase()
  return (props.drug?.codes || []).filter(code => (!codeStatus.value || code.status === codeStatus.value) && (!keyword || [code.code, code.dispensedTo].some(value => String(value || '').toLowerCase().includes(keyword))))
})
</script>
<template>
  <component :is="page ? 'section' : drawerComponent" :model-value="page ? undefined : modelValue" :title="page ? undefined : '药品全流程记录'" :size="page ? undefined : '660px'" :class="{ 'drug-detail-content': page }" @close="$emit('update:modelValue',false)">
    <template v-if="drug">
      <div class="detail-grid"><div><span>药品</span><b>{{drug.drug}} {{drug.spec}}</b></div><div><span>批号</span><b>{{drug.batch}}</b></div><div><span>有效期</span><b>{{drug.expireDate}}</b></div><div><span>库存位置</span><b>{{drug.location}}</b></div><div><span>可用库存</span><b>{{drug.availableQty}}</b></div><div><span>隔离数量</span><b>{{drug.isolatedQty}}</b></div></div>
      <div class="drawer-status-row"><span>当前状态</span><div><el-tag v-for="status in drug.statuses||[]" :key="status" :type="statusType(status)" effect="plain" size="small">{{status}}</el-tag></div></div>
      <template v-if="drug.codes">
        <div class="drawer-subtitle">药品编号追踪（共 {{ drug.codes.length }} 个）</div>
        <div class="code-summary">
          <el-tag size="small" effect="plain" type="success">在库 {{ codeCounts['在库'] }}</el-tag>
          <el-tag size="small" effect="plain" type="primary">已发放 {{ codeCounts['已发放'] }}</el-tag>
          <el-tag size="small" effect="plain" type="danger">已隔离 {{ codeCounts['已隔离'] }}</el-tag>
          <el-tag size="small" effect="plain">历史已用 {{ codeCounts['历史已用'] }}</el-tag>
        </div>
        <div class="code-filters ctms-filter-strip">
          <el-input v-model="filterDraft.codeKeyword" clearable aria-label="搜索药品编号或发放对象" placeholder="搜索编号 / 发放对象" />
          <el-select v-model="filterDraft.codeStatus" clearable aria-label="药品编号状态" placeholder="全部状态">
            <el-option v-for="status in codeStatusOptions" :key="status" :label="status" :value="status" />
          </el-select>
          <span>显示 {{ filteredCodes.length }} / {{ drug.codes.length }} 个</span>
          <el-button type="primary" @click="applyFilters">确定</el-button>
        </div>
        <TableScrollRegion label="药品编号追踪表">
        <el-table data-ctms-table-id="f21b979f-1" :data="filteredCodes" border size="small" max-height="220" :empty-text="drug.codes.length ? '没有符合条件的药品编号' : '无编码'" class="code-table">
          <el-table-column prop="code" label="药品编号" min-width="160" />
          <el-table-column label="状态" width="100" align="center">
            <template #default="scope"><el-tag size="small" effect="plain" :type="codeStatusType(scope.row.status)">{{ scope.row.status }}</el-tag></template>
          </el-table-column>
          <el-table-column label="发放对象" min-width="130" show-overflow-tooltip>
            <template #default="scope">{{ scope.row.dispensedTo || '—' }}</template>
          </el-table-column>
        </el-table>
        </TableScrollRegion>
      </template>
      <div class="drawer-subtitle">接收 / 发放 / 回收 / 退回 / 隔离记录</div>
      <el-timeline><el-timeline-item v-for="(item,index) in [...(drug.logs||[])].reverse()" :key="index" :timestamp="item.time" :type="index===0?'primary':''"><b>{{item.type}} · {{item.qty}} 件</b><div class="timeline-note">{{item.operator}}<template v-if="item.receiver">｜收货方 {{item.receiver}}</template>｜{{drugLogRemark(item)}}<template v-if="item.codes?.length">｜编码 {{item.codes.join('、')}}</template></div></el-timeline-item></el-timeline>
      <div class="drawer-subtitle">质检报告</div>
      <TableScrollRegion label="批次质检报告表">
      <el-table data-ctms-table-id="f21b979f-2" :data="drug.reports||[]" border size="small" empty-text="暂无质检报告"><el-table-column prop="type" label="类型" width="120"/><el-table-column prop="fileName" label="文件" min-width="210" show-overflow-tooltip/><el-table-column prop="date" label="日期" width="110"/><el-table-column label="结论" width="100"><template #default="scope"><el-tag :type="reportTagType(scope.row.conclusion)" effect="plain" size="small">{{scope.row.conclusion}}</el-tag></template></el-table-column><el-table-column label="操作" width="100"><template #default="scope"><span class="report-object">{{scope.row.fileName}}</span><el-button type="primary" text   :aria-label="`查看质检报告 ${scope.row.fileName}`" @click="viewReport(scope.row)">查看</el-button></template></el-table-column></el-table>
      </TableScrollRegion>
    </template>
  </component>
  <el-dialog v-model="previewVisible" title="查看质检报告" width="680px" append-to-body>
    <template v-if="previewReport"><div class="detail-report-preview"><h3>{{previewReport.type}}</h3><p><b>文件：</b>{{previewReport.fileName}}</p><p><b>报告日期：</b>{{previewReport.date}}</p><p><b>结论：</b>{{previewReport.conclusion}}</p><p><b>药品/批次：</b>{{props.drug?.drug}} / {{props.drug?.batch}}</p><div>此处为 Mock 只读报告预览区域，实际系统可接 PDF/图片安全预览组件。</div></div></template>
    <template #footer><el-button type="primary" @click="previewVisible=false">关闭</el-button></template>
  </el-dialog>
</template>
<style scoped>
.drug-detail-content { min-width: 0; }
@media (max-width: 767px) {
  .drug-detail-content .detail-grid { grid-template-columns: minmax(0, 1fr); }
  .drug-detail-content .detail-grid > div { min-width: 0; grid-template-columns: 88px minmax(0, 1fr); border-right: 0; }
  .drug-detail-content .detail-grid b { min-width: 0; overflow-wrap: anywhere; }
}
.drawer-status-row{display:flex;align-items:center;gap:14px;margin:12px 0 4px;padding:10px 12px;background:#f7f7f8;border-radius:6px}.drawer-status-row>span{font-size:12px;color:var(--ctms-text-2)}.drawer-status-row>div{display:flex;gap:5px;flex-wrap:wrap}
.code-summary{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px}
.code-filters{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px}.code-filters :deep(.el-input),.code-filters :deep(.el-select){width:190px;max-width:100%}.code-filters span{font-size:12px;color:var(--ctms-text-2)}
.code-table{margin-bottom:6px}
.report-object{display:none}
@media(max-width:767px){.code-filters :deep(.el-input),.code-filters :deep(.el-select){width:100%}.report-object{display:block;font-size:var(--ctms-fs-aux);line-height: var(--ctms-lh-aux);color:var(--ctms-text-2);overflow-wrap:anywhere}}
.detail-report-preview{padding:18px 24px;min-height:230px;border:1px solid #cacdd3;background:#fff;line-height:1.8}.detail-report-preview h3{text-align:center;margin:0 0 20px}.detail-report-preview div{margin-top:20px;padding:14px;background:#f7f7f8;color:#50505b}
</style>
