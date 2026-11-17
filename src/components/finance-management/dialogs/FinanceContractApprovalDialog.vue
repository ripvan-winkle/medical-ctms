<script setup>
import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
const props=defineProps({modelValue:Boolean,contracts:{type:Array,default:()=>[]},projects:{type:Array,default:()=>[]},projectNo:{type:String,default:''}})
const emit=defineEmits(['update:modelValue','approve'])
const selectedId=ref(null),opinion=ref('')
const pending=computed(()=>props.contracts.filter(x=>x.status==='待机构审批'&&(!props.projectNo||x.projectNo===props.projectNo)))
const selected=computed(()=>pending.value.find(x=>x.id===selectedId.value))
watch(()=>props.modelValue,v=>{if(v){selectedId.value=pending.value[0]?.id||null;opinion.value=''}})
function action(result){if(!selected.value)return ElMessage.warning('请选择待审批合同');if(!opinion.value.trim())return ElMessage.warning('请输入审批意见');emit('approve',{id:selected.value.id,result,opinion:opinion.value.trim()})}
</script>
<template><el-dialog :model-value="modelValue" title="合同审批" width="820px" @update:model-value="emit('update:modelValue',$event)">
<div v-if="!pending.length" class="empty-approval">当前没有待机构审批的合同。</div>
<div v-else class="finance-approval-layout"><div class="finance-approval-list"><button v-for="item in pending" :key="item.id" :class="{active:selectedId===item.id}" @click="selectedId=item.id"><b>{{item.contractNo}}</b><em>¥{{Number(item.amount).toLocaleString('zh-CN')}}</em></button></div><div v-if="selected" class="finance-approval-main"><div class="compact-summary"><div><span>发起方</span><b>{{selected.initiator}}</b></div><div><span>发起类型</span><b>{{selected.initiatorType}}</b></div><div><span>合同名称</span><b>{{selected.contractName}}</b></div><div><span>合同金额</span><b>¥{{Number(selected.amount).toLocaleString('zh-CN')}}</b></div></div><el-form label-width="80px"><el-form-item label="审批意见"><el-input v-model="opinion" type="textarea" :rows="4"/></el-form-item></el-form></div></div>
<template #footer><el-button @click="emit('update:modelValue',false)">取消</el-button><el-button v-if="pending.length" type="danger" plain @click="action('驳回')">驳回</el-button><el-button v-if="pending.length" type="primary" @click="action('通过')">通过</el-button></template>
</el-dialog></template>
