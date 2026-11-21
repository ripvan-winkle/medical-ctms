<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { computed, reactive, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
const props=defineProps({modelValue:Boolean,available:Boolean,contextLost:Boolean,projects:{type:Array,default:()=>[]},contracts:{type:Array,default:()=>[]},subjects:{type:Array,default:()=>[]},projectNo:{type:String,default:''}})
const emit=defineEmits(['update:modelValue','save'])
const form=reactive({projectNo:'',contractId:null,date:'2026-09-03',subjectCode:'',payee:'',amount:null,applicant:'朱某',remark:''})
const { markBaseline } = useFormLeaveGuard(form, () => props.modelValue, () => {})
defineExpose({ markBaseline })
const availableContracts=computed(()=>props.contracts.filter(x=>x.projectNo===form.projectNo))
watch(()=>props.modelValue,v=>{if(v){const projectNo=props.projectNo||'';const first=props.contracts.find(x=>x.projectNo===projectNo&&x.status==='已生效')||props.contracts.find(x=>x.projectNo===projectNo);Object.assign(form,{projectNo,contractId:first?.id||null,date:'2026-09-03',subjectCode:'',payee:'',amount:null,applicant:'朱某',remark:''});markBaseline()}}, { immediate: true })
function save(){if(!props.available)return;if(!form.projectNo||!form.contractId||!form.subjectCode||!form.payee.trim()||!form.amount)return ElMessage.warning('请选择关联合同并完整填写支出申请');const s=props.subjects.find(x=>x.code===form.subjectCode);emit('save',{...form,subject:s?.name||'',amount:Number(form.amount)})}
</script>
<template><PageFrame kind="workspace" class="finance-entry-page"><PageHeader title="支出登记"><template #back><PageBackButton @click="emit('update:modelValue', false)">返回财务台账</PageBackButton></template></PageHeader>
<template v-if="available">
<el-form label-width="100px" class="management-form"><div class="form-grid-2">
<el-form-item label="关联合同" class="span-2"><el-select v-model="form.contractId" style="width:100%" placeholder="请选择经费来源合同"><el-option v-for="item in availableContracts" :key="item.id" :label="`${item.contractNo}｜${item.contractName}`" :value="item.id"/></el-select></el-form-item>
<el-form-item label="发生日期"><el-date-picker v-model="form.date" type="date" value-format="YYYY-MM-DD" style="width:100%"/></el-form-item>
<el-form-item label="经费科目"><el-select v-model="form.subjectCode" style="width:100%"><el-option v-for="s in subjects.filter(x=>x.enabled)" :key="s.code" :label="s.name" :value="s.code"/></el-select></el-form-item>
<el-form-item label="收款方"><el-input v-model="form.payee"/></el-form-item>
<el-form-item label="支出金额"><el-input-number v-model="form.amount" :min="0" :step="1000" :controls="false" style="width:100%"/></el-form-item>
<el-form-item label="申请人"><el-input v-model="form.applicant"/></el-form-item>
<el-form-item label="支出说明" class="span-2"><el-input v-model="form.remark" type="textarea" :rows="3"/></el-form-item>
</div></el-form>
<div class="dialog-tip">支出将归集到所选合同预算下；审批通过后纳入项目实际支出统计。</div>
<div class="finance-entry-actions"><el-button @click="emit('update:modelValue', false)">取消</el-button><el-button type="primary" @click="save">提交审批</el-button></div>
</template><el-empty v-else :description="contextLost ? '项目、角色或相关数据已变化，草稿已保留；恢复原上下文后可继续，或返回并重新打开。' : '当前项目不存在或无权操作'" />
</PageFrame></template>
