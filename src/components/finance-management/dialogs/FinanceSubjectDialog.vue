<script setup>
import { reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'

const props = defineProps({ modelValue: Boolean, subjects: { type: Array, default: () => [] } })
const emit = defineEmits(['update:modelValue', 'update-subjects'])
const localRows = ref([])
const form = reactive({ name: '', remark: '' })
watch(() => props.modelValue, value => { if (value) localRows.value = props.subjects.map(item => ({ ...item })) })
function addSubject() {
  const name = form.name.trim()
  if (!name) return ElMessage.warning('请输入经费科目名称')
  if (localRows.value.some(item => item.name === name)) return ElMessage.warning('该经费科目已存在')
  const idx = localRows.value.length + 1
  localRows.value.push({ id: Date.now(), code: `FEE-${String(idx).padStart(3, '0')}`, name, enabled: true, remark: form.remark.trim() })
  form.name = ''; form.remark = ''
}
function save() { emit('update-subjects', localRows.value.map(item => ({ ...item }))); emit('update:modelValue', false); ElMessage.success('经费科目已保存') }
</script>
<template>
  <el-dialog :model-value="modelValue" title="经费科目管理" width="760px" @update:model-value="emit('update:modelValue',$event)">
    <div class="finance-inline-add">
      <el-input v-model="form.name" placeholder="科目名称" />
      <el-input v-model="form.remark" placeholder="科目说明" />
      <el-button type="primary" :icon="Plus" @click="addSubject">新增</el-button>
    </div>
    <el-table data-ctms-table-id="04d973b7-1" :data="localRows" border size="small" max-height="360">
      <el-table-column prop="code" label="科目编码" width="110" />
      <el-table-column prop="name" label="科目名称" width="140" />
      <el-table-column prop="remark" label="说明" min-width="280" />
      <el-table-column label="启用" width="90" align="center"><template #default="scope"><el-switch v-model="scope.row.enabled" /></template></el-table-column>
    </el-table>
    <template #footer><el-button @click="emit('update:modelValue',false)">取消</el-button><el-button type="primary" @click="save">保存</el-button></template>
  </el-dialog>
</template>
