<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageHeader from '../../../components/common/PageHeader.vue'
import PageFrame from '../../../components/common/PageFrame.vue'
import { reactive, ref, watch } from 'vue'
import { Upload } from '@element-plus/icons-vue'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'

const props = defineProps({ modelValue: Boolean, available: Boolean, folderName: { type: String, default: '文档库' } })
const emit = defineEmits(['update:modelValue', 'save'])
const pickedName = ref('')
const form = reactive({ name: '', version: 'V1.0', versionDate: '', status: '生效', autoArchive: true, remark: '' })
const { markBaseline } = useFormLeaveGuard(() => ({ ...form, pickedName: pickedName.value }), () => props.modelValue, () => {})
defineExpose({ markBaseline })

watch(() => props.modelValue, (visible) => {
  if (!visible) return
  const today = new Date().toISOString().slice(0, 10)
  pickedName.value = ''
  Object.assign(form, { name: '', version: 'V1.0', versionDate: today, status: '生效', autoArchive: true, remark: '' })
  markBaseline()
}, { immediate: true })

function close() { emit('update:modelValue', false) }
function pick(file) {
  pickedName.value = file.name
  if (!form.name) form.name = file.name
}
function save() {
  if (!props.available || !form.name.trim()) return
  emit('save', { ...form, name: form.name.trim(), pickedName: pickedName.value })
}
</script>

<template>
  <PageFrame kind="workspace" class="document-upload-page">
    <PageHeader title="上传文档">
      <template #back><PageBackButton @click="close">返回文档列表</PageBackButton></template>
    </PageHeader>
    <el-alert v-if="!available" title="目录不存在、不唯一或项目、角色已变化，草稿已保留" type="warning" :closable="false" />
    <div v-show="available" class="ctms-surface ctms-upload-form">
    <el-form label-width="100px">
      <el-form-item label="上传到"><el-input :model-value="folderName" disabled /></el-form-item>
      <el-form-item label="选择文件">
        <el-upload drag :auto-upload="false" :show-file-list="false" :on-change="file => pick(file.raw || file)" class="document-upload-box" aria-label="选择要上传的文档">
          <el-icon class="el-icon--upload"><Upload /></el-icon>
          <div class="el-upload__text">拖拽文件到这里，或 <em>点击选择文件</em></div>
          <template #tip><div class="el-upload__tip">Mock 页面不上传到服务器，可选择任意文件模拟上传。</div></template>
        </el-upload>
        <div v-if="pickedName" class="selected-file" role="status">已选择：{{ pickedName }}</div>
      </el-form-item>
      <el-form-item label="文档名称" required><el-input v-model="form.name" placeholder="请输入文档名称" /></el-form-item>
      <div class="document-form-grid">
        <el-form-item label="版本号"><el-input v-model="form.version" /></el-form-item>
        <el-form-item label="版本日期"><el-date-picker v-model="form.versionDate" value-format="YYYY-MM-DD" type="date" style="width:100%" /></el-form-item>
        <el-form-item label="文档状态"><el-select v-model="form.status" style="width:100%"><el-option label="生效" value="生效"/><el-option label="草稿" value="草稿"/><el-option label="待确认" value="待确认"/></el-select></el-form-item>
        <el-form-item label="自动归档"><el-switch v-model="form.autoArchive" inline-prompt active-text="是" inactive-text="否" /></el-form-item>
      </div>
      <el-form-item label="版本说明"><el-input v-model="form.remark" type="textarea" :rows="3" placeholder="填写本版本变更内容" /></el-form-item>
    </el-form>
    <div class="upload-archive-tip">
      <b>自动归档</b> = 上传即置为<b>受控归档</b>状态（文档定稿）：归档后<b>不可删除</b>，
      但仍可<b>上传新版本</b>（旧版保留为历史版本）；要解除归档需系统管理员 / 业务管理员操作并留痕。
    </div>
    <footer class="document-upload-actions"><el-button @click="close">取消</el-button><el-button type="primary" :disabled="!available || !form.name.trim()" @click="save">上传</el-button></footer>
    </div>
  </PageFrame>
</template>

<style scoped>
.document-upload-page { height: 100%; min-height: 0; overflow: auto; }
.ctms-upload-form { padding: var(--space-5); }
.document-upload-actions { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 8px; margin-top: 20px; }
@media (max-width: 767px) { .ctms-upload-form { padding: var(--space-4); } .document-upload-page :deep(.document-form-grid) { grid-template-columns: 1fr; } .document-upload-page :deep(.el-form-item) { display: block; } .document-upload-page :deep(.el-form-item__label) { width: auto !important; justify-content: flex-start; } .document-upload-page :deep(.el-form-item__content) { margin-left: 0 !important; } }
.upload-archive-tip {
  margin-top: 4px;
  padding: 8px 10px;
  border: 1px solid #e6d5a8;
  background: #fdf8ec;
  color: #6b5518;
  font-size: var(--ctms-fs-aux);
  line-height: var(--ctms-lh-aux);
}
.upload-archive-tip b { color: #4a3c10; }
</style>
