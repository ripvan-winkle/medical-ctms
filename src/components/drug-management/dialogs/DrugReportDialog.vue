<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { computed, reactive, ref, watch } from 'vue'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'

const props=defineProps({modelValue:Boolean,available:Boolean,drug:{type:Object,default:null}})
const emit=defineEmits(['update:modelValue','save'])
const fileName=ref('')
const previewVisible=ref(false)
const previewReport=ref(null)
const form=reactive({type:'药检报告',date:'2026-09-03',conclusion:'合格',remark:''})
const reports=computed(()=>props.drug?.reports||[])
const { markBaseline } = useFormLeaveGuard(() => ({ ...form, fileName: fileName.value }), () => props.modelValue, () => {})
defineExpose({ markBaseline })

watch(()=>props.modelValue,v=>{if(v){fileName.value='';Object.assign(form,{type:'药检报告',date:'2026-09-03',conclusion:'合格',remark:''});markBaseline()}}, { immediate: true })
watch(() => props.available, value => { if (!value) { previewVisible.value = false; previewReport.value = null } })
function onFile(file){fileName.value=file?.name || ''}
function save(){if(!fileName.value || !props.available)return;emit('save',{...form,fileName:fileName.value})}
function viewReport(report){previewReport.value=report;previewVisible.value=true}
function reportTagType(v){return v==='合格'?'success':v.includes('异常')||v.includes('待确认')?'warning':'info'}
function mockReportText(report){
  if(report?.type==='运输温度报告') return '运输全程温度记录完整，监测设备运行正常。温度曲线及超限情况详见原始附件。'
  if(report?.type==='偏差说明') return '本报告用于记录药品质量相关偏差、隔离原因及后续确认意见。详细证据和签字信息以原始附件为准。'
  return '样品外观、鉴别、含量及相关质量指标已完成检验。详细检验项目、方法、结果及审核签字见原始报告附件。'
}
</script>

<template>
  <PageFrame kind="workspace" class="drug-report-page">
    <PageHeader title="质检报告管理"><template #back><PageBackButton @click="emit('update:modelValue', false)">返回质检报告</PageBackButton></template></PageHeader>
    <el-empty v-if="!available" description="批次不存在、不唯一或项目、角色已变化" />
    <div v-show="available">
    <div v-if="drug" class="compact-summary"><div><span>药品</span><b>{{drug.drug}} {{drug.spec}}</b></div><div><span>批号</span><b>{{drug.batch}}</b></div><div><span>已有报告</span><b>{{reports.length}} 份</b></div></div>

    <div class="report-section-title">已有质检报告</div>
    <TableScrollRegion label="已有药品质检报告">
    <el-table data-ctms-table-id="c34a8616-1" :data="reports" border size="small" max-height="230" empty-text="暂无质检报告">
      <el-table-column prop="type" label="报告类型" width="130"/>
      <el-table-column prop="fileName" label="文件名称" min-width="240" show-overflow-tooltip/>
      <el-table-column prop="date" label="报告日期" width="110"/>
      <el-table-column label="结论" width="110"><template #default="scope"><el-tag :type="reportTagType(scope.row.conclusion)" effect="plain" size="small">{{scope.row.conclusion}}</el-tag></template></el-table-column>
      <el-table-column label="操作" width="80" fixed="right"><template #default="scope"><el-button type="primary" text   @click="viewReport(scope.row)">查看</el-button></template></el-table-column>
    </el-table>
    </TableScrollRegion>

    <div class="report-section-title upload-title">上传新报告</div>
    <el-form label-width="90px">
      <div class="report-form-grid">
        <el-form-item label="报告类型"><el-select v-model="form.type" style="width:100%"><el-option label="药检报告" value="药检报告"/><el-option label="运输温度报告" value="运输温度报告"/><el-option label="偏差说明" value="偏差说明"/></el-select></el-form-item>
        <el-form-item label="报告日期"><el-date-picker v-model="form.date" type="date" value-format="YYYY-MM-DD" style="width:100%"/></el-form-item>
        <el-form-item label="结论"><el-select v-model="form.conclusion" style="width:100%"><el-option label="合格" value="合格"/><el-option label="异常待确认" value="异常待确认"/><el-option label="待确认" value="待确认"/></el-select></el-form-item>
        <el-form-item label="报告文件"><el-upload :auto-upload="false" :limit="1" accept=".pdf,.jpg,.jpeg,.png" :on-change="onFile" :on-remove="() => fileName = ''"><el-button>选择文件</el-button></el-upload></el-form-item>
      </div>
      <el-form-item label="备注"><el-input v-model="form.remark" type="textarea" :rows="2" placeholder="可填写质检说明、异常情况或补充备注"/></el-form-item>
    </el-form>
    <footer class="drug-report-actions"><el-button @click="emit('update:modelValue',false)">关闭</el-button><el-button type="primary" :disabled="!fileName || !available" @click="save">保存报告</el-button></footer>
    </div>
  </PageFrame>

  <el-dialog v-model="previewVisible" title="查看质检报告" width="720px" append-to-body>
    <template v-if="previewReport">
      <div class="report-preview-head">
        <div><span>报告类型</span><b>{{previewReport.type}}</b></div>
        <div><span>报告日期</span><b>{{previewReport.date}}</b></div>
        <div><span>结论</span><el-tag :type="reportTagType(previewReport.conclusion)" effect="plain">{{previewReport.conclusion}}</el-tag></div>
      </div>
      <div class="report-file-card">
        <div class="report-file-icon">PDF</div>
        <div class="report-file-info"><b>{{previewReport.fileName}}</b><span>{{previewReport.uploadedBy||'药品管理员'}} · {{previewReport.uploadedAt||previewReport.date}}</span></div>
        <el-tag type="info" effect="plain">只读预览</el-tag>
      </div>
      <div class="mock-report-page">
        <div class="mock-report-title">{{previewReport.type}}</div>
        <div class="mock-report-meta">药品：{{drug?.drug}} {{drug?.spec}}　批号：{{drug?.batch}}</div>
        <p>{{mockReportText(previewReport)}}</p>
        <p v-if="previewReport.remark"><b>备注：</b>{{previewReport.remark}}</p>
        <div class="mock-report-result">检验/确认结论：<b>{{previewReport.conclusion}}</b></div>
        <div class="mock-report-sign">报告文件：{{previewReport.fileName}}</div>
      </div>
    </template>
    <template #footer><el-button type="primary" @click="previewVisible=false">关闭</el-button></template>
  </el-dialog>
</template>

<style scoped>
.drug-report-page { min-width: 0; }
.drug-report-actions { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 8px; margin-top: 20px; }
@media (max-width: 767px) { .report-form-grid { grid-template-columns: 1fr !important; } .drug-report-page :deep(.el-form-item) { display: block; } .drug-report-page :deep(.el-form-item__label) { width: auto !important; justify-content: flex-start; } .drug-report-page :deep(.el-form-item__content) { margin-left: 0 !important; } .report-preview-head { grid-template-columns: 1fr !important; } .mock-report-page { padding: 16px !important; } }
.report-section-title{margin:16px 0 10px;font-size:14px;font-weight:700;color:#24242d}.upload-title{padding-top:4px;border-top:1px solid #e6e6e7}.report-form-grid{display:grid;grid-template-columns:1fr 1fr;gap:0 16px}.report-preview-head{display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px;margin-bottom:14px}.report-preview-head>div{padding:10px 12px;border:1px solid #e6e6e7;border-radius:6px;background:#fafafa}.report-preview-head span{display:block;font-size:12px;color:var(--ctms-text-2);margin-bottom:5px}.report-file-card{display:flex;align-items:center;gap:12px;padding:12px;border:1px solid #cacdd3;border-radius:6px;margin-bottom:14px}.report-file-icon{width:44px;height:48px;display:flex;align-items:center;justify-content:center;border-radius:6px;background:#f2f6fc;font-size:12px;font-weight:700;color:#50505b}.report-file-info{flex:1;min-width:0}.report-file-info b,.report-file-info span{display:block}.report-file-info b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.report-file-info span{font-size:12px;color:var(--ctms-text-2);margin-top:5px}.mock-report-page{min-height:270px;padding:28px 36px;border:1px solid #cacdd3;background:#fff;box-shadow:0 2px 8px rgba(0,0,0,.05);line-height:1.8;color:#24242d}.mock-report-title{text-align:center;font-size:22px;font-weight:700;margin-bottom:8px}.mock-report-meta{text-align:center;color:#50505b;font-size:13px;border-bottom:1px solid #e6e6e7;padding-bottom:14px;margin-bottom:20px}.mock-report-result{margin-top:22px;padding:10px 12px;background:#f7f7f8;border-radius:4px}.mock-report-sign{text-align:right;color:var(--ctms-text-2);font-size:12px;margin-top:28px}
</style>
