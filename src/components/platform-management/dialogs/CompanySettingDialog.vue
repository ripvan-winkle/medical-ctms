<script setup>
import { computed, reactive, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
const props=defineProps({modelValue:Boolean,row:Object,allowed:{type:Boolean,default:true},mode:{type:String,default:'edit'}});const emit=defineEmits(['update:modelValue','save']);const visible=computed({get:()=>props.modelValue,set:v=>emit('update:modelValue',v)})
const form=reactive({name:'',type:'申办方',contact:'',phone:'',projects:0,status:'合作中'})
const {markBaseline}=useFormLeaveGuard(form,()=>props.modelValue,()=>{})
defineExpose({markBaseline})
watch(()=>props.modelValue,v=>{if(v){Object.assign(form,props.row||{name:'',type:'申办方',contact:'',phone:'',projects:0,status:'合作中'});markBaseline()}}, { immediate: true })
function save() {
  if (!props.allowed) return ElMessage.warning('当前角色无权修改此设置')
  if (!String(form.name || '').trim() || !String(form.contact || '').trim() || !String(form.phone || '').trim()) {
    return ElMessage.warning('请填写：公司名称、联系人、联系方式')
  }
  emit('save', { record: { ...form } })
}
</script>
<template><section class="platform-role-editor"><header class="platform-role-editor-head"><el-button link type="primary" @click="visible=false">← 返回公司管理</el-button><h1>{{ mode==='create'?'新建公司':'公司设置' }}</h1></header><el-alert v-if="!allowed" title="角色或记录已变化，草稿已保留" type="warning" :closable="false"/><el-form v-show="allowed" label-width="100px" class="platform-setting-form"><el-form-item label="公司名称" required><el-input v-model="form.name"/></el-form-item><el-form-item label="公司类型"><el-select v-model="form.type" style="width:100%"><el-option v-for="x in ['申办方','CRO','SMO']" :key="x" :label="x" :value="x"/></el-select></el-form-item><el-form-item label="联系人" required><el-input v-model="form.contact"/></el-form-item><el-form-item label="联系方式" required><el-input v-model="form.phone"/></el-form-item><el-form-item label="合作项目"><el-input-number v-model="form.projects" :min="0"/></el-form-item><el-form-item label="状态"><el-radio-group v-model="form.status"><el-radio value="合作中">合作中</el-radio><el-radio value="暂停合作">暂停合作</el-radio></el-radio-group></el-form-item></el-form><footer class="platform-role-editor-actions"><el-button @click="visible=false">取消</el-button><el-button type="primary" :disabled="!allowed" @click="save">保存</el-button></footer></section></template>
