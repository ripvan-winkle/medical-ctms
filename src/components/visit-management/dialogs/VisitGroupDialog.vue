<script setup>
import { reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'

const props = defineProps({ modelValue: Boolean, groups: { type: Array, default: () => [] }, projectNo: { type: String, default: '' }, version: { type: String, default: '' } })
const emit = defineEmits(['update:modelValue', 'update-groups'])
const rows = ref([])
const form = reactive({ name: '', order: 1, remark: '' })
watch(() => props.modelValue, value => { if (value) { rows.value = props.groups.filter(x => x.projectNo === props.projectNo && x.version === props.version).map(item => ({ ...item })); Object.assign(form, { name:'', order: rows.value.length + 1, remark:'' }) } })
function sync() {
  const others = props.groups.filter(item => !(item.projectNo === props.projectNo && item.version === props.version)).map(item => ({ ...item }))
  emit('update-groups', [...others, ...rows.value.map(item => ({ ...item, projectNo: props.projectNo, version: props.version }))])
}
function add() { if (!form.name) return; rows.value.push({ id: Date.now(), projectNo: props.projectNo, version: props.version, ...form }); rows.value.sort((a,b) => a.order - b.order); sync(); Object.assign(form, { name:'', order: rows.value.length + 1, remark:'' }); ElMessage.success(`${props.version} 访视组已新增`) }
function remove(row) { rows.value = rows.value.filter(item => item.id !== row.id); sync(); ElMessage.success('访视组已删除') }
</script>

<template>
  <el-dialog :model-value="modelValue" :title="`访视组设置 · ${version}`" width="740px" @close="$emit('update:modelValue', false)">
    <el-alert title="访视组绑定当前版本。发布新版本后会复制当前版本访视组作为新版本初始配置。" type="info" :closable="false" show-icon class="dialog-info-alert" />
    <div class="inline-editor group-editor">
      <el-input v-model="form.name" placeholder="访视组名称" />
      <el-input-number v-model="form.order" :min="1" />
      <el-input v-model="form.remark" placeholder="说明" />
      <el-button type="primary" @click="add">新增访视组</el-button>
    </div>
    <el-table data-ctms-table-id="76f42840-1" :data="rows" border size="small" height="320">
      <el-table-column prop="order" label="顺序" width="80" />
      <el-table-column prop="name" label="访视组" width="150" />
      <el-table-column prop="remark" label="说明" min-width="250" />
      <el-table-column label="操作" width="90"><template #default="scope"><el-button type="primary" text   @click="remove(scope.row)">删除</el-button></template></el-table-column>
    </el-table>
  </el-dialog>
</template>
