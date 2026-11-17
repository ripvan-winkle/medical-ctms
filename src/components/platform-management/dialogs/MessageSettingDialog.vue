<script setup>
import { computed, reactive, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
const props=defineProps({modelValue:Boolean,row:Object,allowed:{type:Boolean,default:true},mode:{type:String,default:'edit'}});const emit=defineEmits(['update:modelValue','save']);const visible=computed({get:()=>props.modelValue,set:v=>emit('update:modelValue',v)})
const form=reactive({name:'',event:'任务创建',advanceHours:4,receivers:'责任人',channels:'站内消息',status:'启用'})
const {markBaseline}=useFormLeaveGuard(form,()=>props.modelValue,()=>{})
defineExpose({markBaseline})
watch(()=>props.modelValue,v=>{if(v){Object.assign(form,props.row||{name:'',event:'任务创建',advanceHours:4,receivers:'责任人',channels:'站内消息',status:'启用'});markBaseline()}}, { immediate: true })
function save() {
  if (!props.allowed) return ElMessage.warning('当前角色无权修改此设置')
  if (!String(form.name || '').trim() || !String(form.event || '').trim() || !String(form.receivers || '').trim()) {
    return ElMessage.warning('请填写：规则名称、触发事件、提醒对象')
  }
  emit('save', { record: { ...form } })
}
</script>
<template><section class="platform-role-editor"><header class="platform-role-editor-head"><el-button link type="primary" @click="visible=false">← 返回提醒规则</el-button><h1>{{ mode==='create'?'新建提醒规则':'提醒规则设置' }}</h1></header><el-alert v-if="!allowed" title="角色或记录已变化，草稿已保留" type="warning" :closable="false"/><el-form v-show="allowed" label-width="110px" class="platform-setting-form"><el-form-item label="规则名称" required><el-input v-model="form.name"/></el-form-item><el-form-item label="触发事件" required><el-input v-model="form.event"/></el-form-item><el-form-item label="提前提醒"><el-input-number v-model="form.advanceHours" :min="0" :max="168"/><span class="form-unit">小时</span></el-form-item><el-form-item label="提醒对象" required><el-input v-model="form.receivers"/></el-form-item><el-form-item label="发送方式"><el-input v-model="form.channels"/></el-form-item><el-form-item label="状态"><el-radio-group v-model="form.status"><el-radio value="启用">启用</el-radio><el-radio value="停用">停用</el-radio></el-radio-group></el-form-item></el-form><footer class="platform-role-editor-actions"><el-button @click="visible=false">取消</el-button><el-button type="primary" :disabled="!allowed" @click="save">保存</el-button></footer></section></template>
