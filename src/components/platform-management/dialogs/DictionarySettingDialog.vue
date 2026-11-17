<script setup>
import { computed, reactive, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
const props=defineProps({modelValue:Boolean,row:Object,allowed:{type:Boolean,default:true},mode:{type:String,default:'edit'}});const emit=defineEmits(['update:modelValue','save']);const visible=computed({get:()=>props.modelValue,set:v=>emit('update:modelValue',v)})
const form=reactive({code:'',name:'',value:'',order:1,enabled:true})
const {markBaseline}=useFormLeaveGuard(form,()=>props.modelValue,()=>{})
defineExpose({markBaseline})
watch(()=>props.modelValue,v=>{if(v){Object.assign(form,props.row||{code:'',name:'',value:'',order:1,enabled:true});markBaseline()}}, { immediate: true })
function save() {
  if (!props.allowed) return ElMessage.warning('当前角色无权修改此设置')
  if (!String(form.code || '').trim() || !String(form.name || '').trim() || !String(form.value || '').trim()) {
    return ElMessage.warning('请填写：字典编码、字典名称、字典值')
  }
  emit('save', { record: { ...form } })
}
</script>
<template><section class="platform-role-editor"><header class="platform-role-editor-head"><el-button link type="primary" @click="visible=false">← 返回字典管理</el-button><h1>{{ mode==='create'?'新建字典项':'字典项设置' }}</h1></header><el-alert v-if="!allowed" title="角色或记录已变化，草稿已保留" type="warning" :closable="false"/><el-form v-show="allowed" label-width="100px" class="platform-setting-form"><el-form-item label="字典编码" required><el-input v-model="form.code"/></el-form-item><el-form-item label="字典名称" required><el-input v-model="form.name"/></el-form-item><el-form-item label="字典值" required><el-input v-model="form.value"/></el-form-item><el-form-item label="排序"><el-input-number v-model="form.order" :min="1"/></el-form-item><el-form-item label="启用"><el-switch v-model="form.enabled"/></el-form-item></el-form><footer class="platform-role-editor-actions"><el-button @click="visible=false">取消</el-button><el-button type="primary" :disabled="!allowed" @click="save">保存</el-button></footer></section></template>
