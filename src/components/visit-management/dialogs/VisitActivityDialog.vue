<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'

const props = defineProps({
  modelValue: Boolean,
  activities: { type: Array, default: () => [] },
  projectNo: { type: String, default: '' },
  version: { type: String, default: '' },
  groups: { type: Array, default: () => [] }
})
const emit = defineEmits(['update:modelValue', 'update-activities'])
const rows = ref([])
const editingId = ref(null)
const form = reactive({ group: '治疗期', visit: '', name: '', code: '', required: true })
const groupOptions = computed(() => props.groups.filter(x => x.projectNo === props.projectNo && x.version === props.version).map(x => x.name))
watch(() => props.modelValue, value => {
  if (!value) return
  rows.value = props.activities.filter(item => item.projectNo === props.projectNo && item.version === props.version).map(item => ({ ...item }))
  reset()
})
function reset() { editingId.value = null; Object.assign(form, { group: groupOptions.value[0] || '治疗期', visit: '', name: '', code: '', required: true }) }
function edit(row) { editingId.value = row.id; Object.assign(form, row) }
function sync() {
  const others = props.activities.filter(item => !(item.projectNo === props.projectNo && item.version === props.version)).map(item => ({ ...item }))
  emit('update-activities', [...others, ...rows.value.map(item => ({ ...item, projectNo: props.projectNo, version: props.version }))])
}
function save() {
  if (!form.visit || !form.name) return
  if (editingId.value) Object.assign(rows.value.find(item => item.id === editingId.value), { ...form })
  else rows.value.push({ id: Date.now(), projectNo: props.projectNo, version: props.version, ...form })
  sync()
  ElMessage.success(editingId.value ? `${props.version} 活动项已修改` : `${props.version} 活动项已新增`)
  reset()
}
function remove(row) { rows.value = rows.value.filter(item => item.id !== row.id); sync(); ElMessage.success('访视活动项已删除') }
</script>

<template>
  <el-dialog :model-value="modelValue" :title="`访视活动项维护 · ${version}`" width="900px" top="6vh" @close="$emit('update:modelValue', false)">
    <el-alert title="活动项只作用于当前发布版本；历史版本配置不会被同步修改。" type="info" :closable="false" show-icon class="dialog-info-alert" />
    <div class="inline-editor">
      <el-select v-model="form.group" placeholder="访视组"><el-option v-for="item in groupOptions" :key="item" :label="item" :value="item" /></el-select>
      <el-input v-model="form.visit" placeholder="访视名称" />
      <el-input v-model="form.name" placeholder="活动项名称" />
      <el-input v-model="form.code" placeholder="代码" />
      <el-checkbox v-model="form.required">必做</el-checkbox>
      <el-button type="primary" @click="save">{{ editingId ? '保存修改' : '新增' }}</el-button>
      <el-button v-if="editingId" @click="reset">取消编辑</el-button>
    </div>
    <el-table data-ctms-table-id="13d05f2f-1" :data="rows" border size="small" height="360">
      <el-table-column prop="group" label="访视组" width="110" />
      <el-table-column prop="visit" label="访视" width="140" />
      <el-table-column prop="name" label="活动项" min-width="180" />
      <el-table-column prop="code" label="代码" width="100" />
      <el-table-column label="必做" width="80"><template #default="scope">{{ scope.row.required ? '是' : '否' }}</template></el-table-column>
      <el-table-column label="操作" width="120"><template #default="scope"><el-button type="primary" text   @click="edit(scope.row)">编辑</el-button><el-button type="primary" text   @click="remove(scope.row)">删除</el-button></template></el-table-column>
    </el-table>
  </el-dialog>
</template>
