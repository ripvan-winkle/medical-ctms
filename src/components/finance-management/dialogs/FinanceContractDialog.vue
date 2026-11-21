<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { computed, reactive, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
const props = defineProps({ modelValue: Boolean, available: Boolean, contextLost: Boolean, projects: { type: Array, default: () => [] }, contracts: { type: Array, default: () => [] }, projectNo: { type: String, default: '' } })
const emit = defineEmits(['update:modelValue','save'])
const form = reactive({ projectNo:'', contractNo:'', contractName:'', contractType:'主合同', parentContractId:null, initiatorType:'申办方', initiator:'', amount:null, submittedAt:'2026-09-03', attachmentName:'' })
const { markBaseline } = useFormLeaveGuard(form, () => props.modelValue, () => {})
defineExpose({ markBaseline })
const parentOptions = computed(() => props.contracts.filter(x => x.projectNo === form.projectNo && x.contractType === '主合同'))
watch(() => props.modelValue, value => {
  if (value) { Object.assign(form,{ projectNo:props.projectNo||'',contractNo:'',contractName:'',contractType:'主合同',parentContractId:null,initiatorType:'申办方',initiator:'',amount:null,submittedAt:'2026-09-03',attachmentName:'' }); markBaseline() }
}, { immediate: true })
function save(){
  if (!props.available) return
  if(!form.projectNo||!form.contractNo.trim()||!form.contractName.trim()||!form.initiator.trim()||!form.amount) return ElMessage.warning('请完整填写合同信息')
  if(form.contractType==='补充协议'&&!form.parentContractId) return ElMessage.warning('补充协议请选择关联主合同')
  emit('save',{...form,amount:Number(form.amount)})
}
</script>
<template>
  <PageFrame kind="workspace" class="finance-entry-page"><PageHeader title="新增合同 / 补充协议"><template #back><PageBackButton @click="emit('update:modelValue', false)">返回财务台账</PageBackButton></template></PageHeader>
    <template v-if="available">
    <el-form label-width="100px" class="management-form"><div class="form-grid-2">
      <el-form-item label="合同类型"><el-select v-model="form.contractType" style="width:100%"><el-option label="主合同" value="主合同"/><el-option label="补充协议" value="补充协议"/></el-select></el-form-item>
      <el-form-item label="关联主合同" v-if="form.contractType==='补充协议'"><el-select v-model="form.parentContractId" style="width:100%"><el-option v-for="item in parentOptions" :key="item.id" :label="item.contractNo" :value="item.id"/></el-select></el-form-item>
      <el-form-item label="合同编号"><el-input v-model="form.contractNo" /></el-form-item>
      <el-form-item label="合同名称"><el-input v-model="form.contractName" /></el-form-item>
      <el-form-item label="发起方类型"><el-select v-model="form.initiatorType" style="width:100%"><el-option label="申办方" value="申办方"/><el-option label="CRO" value="CRO"/></el-select></el-form-item>
      <el-form-item label="发起方"><el-input v-model="form.initiator" /></el-form-item>
      <el-form-item label="合同金额"><el-input-number v-model="form.amount" :min="0" :step="10000" :controls="false" style="width:100%" /></el-form-item>
      <el-form-item label="提交日期"><el-date-picker v-model="form.submittedAt" type="date" value-format="YYYY-MM-DD" style="width:100%" /></el-form-item>
      <el-form-item label="合同附件" class="span-2"><el-input v-model="form.attachmentName" placeholder="例如：合同盖章版.pdf" /></el-form-item>
    </div></el-form>
    <div class="dialog-tip">合同审批通过后形成预算基线；补充协议会关联到主合同，并作为预算增量进入经费管理。</div>
    <div class="finance-entry-actions"><el-button @click="emit('update:modelValue', false)">取消</el-button><el-button type="primary" @click="save">提交审批</el-button></div>
    </template><el-empty v-else :description="contextLost ? '项目、角色或相关数据已变化，草稿已保留；恢复原上下文后可继续，或返回并重新打开。' : '当前项目不存在或无权操作'" />
  </PageFrame>
</template>
