<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { computed, reactive, ref, watch } from 'vue'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
import { qualityLevelOptions, qcOwnerOptions } from '../../../data/qualityManagement.js'
const props = defineProps({
  modelValue: Boolean,
  available: Boolean,
  record: Object,
  catalog: { type: Array, default: () => [] },
  sopTemplates: { type: Array, default: () => [] }
})
const emit = defineEmits(['update:modelValue', 'save'])
const form = reactive({ issueCode: '', issueLevel: '一般', issueContent: '', activityItem: '', category: '', owner: '', dueDate: '', suggestedAction: '' })
const enabledCatalog = computed(() => props.catalog.filter(x => x.enabled))
/** 活动项 = 当前任务绑定的 SOP/Checklist 检查表里的检查项 */
const activityItems = computed(() => {
  const tpl = props.sopTemplates.find(t => t.id === props.record?.sopTemplateId)
  return tpl?.items || []
})
const formRef = ref(null)
const { markBaseline } = useFormLeaveGuard(() => form, () => props.modelValue, () => {})
defineExpose({ markBaseline })
let initialized = false
watch([() => props.modelValue, () => props.record], ([visible]) => {
  if (!visible || !props.record || initialized) return
  initialized = true
  Object.assign(form, {
    issueCode: '', issueLevel: props.record?.issueLevel || '一般', issueContent: '',
    activityItem: '', category: '', owner: props.record?.owner || '',
    dueDate: props.record?.dueDate || '', suggestedAction: ''
  })
  markBaseline()
}, { immediate: true })
function applyTemplate(code) {
  const item = props.catalog.find(x => x.code === code)
  if (!item) return
  form.issueLevel = item.level
  form.issueContent = `${item.title}：${item.description}`
  form.suggestedAction = item.suggestedAction
  form.category = item.category || ''
}
/** 选中活动项（检查项）时，带出问题分类与内容，方便直接登记 */
function onActivityChange(id) {
  const it = activityItems.value.find(x => x.id === id)
  if (!it) return
  form.category = it.category || ''
  // 仅当内容为空时带出，避免覆盖用户已手填的描述
  if (!form.issueContent.trim()) form.issueContent = it.item
}
async function submit() {
  const ok = formRef.value ? await formRef.value.validate().catch(() => false) : false
  if (!ok || !props.available) return
  emit('save', { ...form })
}
</script>
<template>
  <PageFrame kind="workspace" class="quality-issue-page">
    <PageHeader title="登记质控问题"><template #back><PageBackButton @click="emit('update:modelValue',false)">返回质控任务</PageBackButton></template></PageHeader>
    <template v-if="available && record">
    <div v-if="record" class="compact-summary"><div><span>质控编号</span><b>{{record.taskNo}}</b></div><div><span>当前状态</span><b>{{record.status}}</b></div></div>
    <el-form ref="formRef" :model="form" label-width="96px" class="management-form">
      <el-form-item label="活动项" prop="activityItem">
        <el-select v-model="form.activityItem" clearable filterable placeholder="选择 SOP/Checklist 检查项（可选）" style="width:100%" @change="onActivityChange">
          <el-option v-for="it in activityItems" :key="it.id" :label="`${it.id} · ${it.item}`" :value="it.id" />
          <template v-if="!activityItems.length"><el-option disabled label="（该任务未绑定 SOP 检查表，可直接填写问题内容）" value="__none" /></template>
        </el-select>
      </el-form-item>
      <el-form-item label="问题名称"><el-select v-model="form.issueCode" clearable filterable placeholder="从问题库选择，可自动带出等级和描述" style="width:100%" @change="applyTemplate"><el-option v-for="item in enabledCatalog" :key="item.code" :label="`${item.code} · ${item.title}`" :value="item.code" /></el-select></el-form-item>
      <el-form-item label="问题等级" prop="issueLevel" :rules="[{required:true,message:'请选择问题等级'}]"><el-radio-group v-model="form.issueLevel"><el-radio-button v-for="item in qualityLevelOptions" :key="item" :label="item" /></el-radio-group></el-form-item>
      <el-form-item label="问题内容" prop="issueContent" :rules="[{required:true,message:'请输入问题内容'}]"><el-input v-model="form.issueContent" type="textarea" :rows="4" placeholder="描述本次质控发现的问题，可录入多条" /></el-form-item>
      <el-form-item label="建议整改"><el-input v-model="form.suggestedAction" type="textarea" :rows="2" placeholder="可从问题模板自动带出，也可修改" /></el-form-item>
      <el-form-item label="整改责任人" prop="owner" :rules="[{required:true,message:'请选择具体责任人'}]">
        <el-select v-model="form.owner" filterable placeholder="选择具体责任人（项目团队成员）" style="width:100%">
          <el-option v-for="o in qcOwnerOptions" :key="o.value" :label="o.label" :value="o.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="整改期限" prop="dueDate" :rules="[{required:true,message:'请选择期限'}]"><el-date-picker v-model="form.dueDate" value-format="YYYY-MM-DD" type="date" style="width:100%" /></el-form-item>
    </el-form>
    <div class="quality-issue-actions"><el-button @click="emit('update:modelValue',false)">取消</el-button><el-button type="primary" @click="submit">保存问题</el-button></div>
    </template>
    <el-empty v-else description="任务不存在、所属项目不匹配或当前角色无权登记问题" />
  </PageFrame>
</template>

<style scoped>
.quality-issue-page { height: 100%; min-height: 0; overflow: auto; background: var(--ctms-page-bg); }
.quality-issue-page .management-form { max-width: 900px; padding: 20px; background: #fff; }
.quality-issue-actions { display: flex; justify-content: flex-end; max-width: 900px; gap: 8px; padding: 16px 0; }
@media (max-width: 767px) { .quality-issue-page .management-form { padding: 12px; } }
</style>
