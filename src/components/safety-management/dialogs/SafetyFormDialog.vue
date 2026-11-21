<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { reactive, ref, watch } from 'vue'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
import {
  safetyRelationOptions,
  safetySeverityOptions,
  safetySourceOptions,
  safetyTypeOptions
} from '../../../data/safetyManagement.js'

const props = defineProps({ modelValue: Boolean, available: Boolean, record: Object, projectNo: { type: String, default: '' } })
const emit = defineEmits(['update:modelValue', 'save'])

const form = reactive({
  eventType: 'SAE', projectNo: '', subjectNo: '', subjectName: '', source: '院内', eventName: '',
  severity: '重度', relationship: '待评估', occurredAt: '', reporter: '', cra: '', sponsorReviewer: '', reportTarget: '申办方 / 机构'
})
const rules = {
  eventType: [{ required: true, message: '请选择事件类型', trigger: 'change' }],
  eventName: [{ required: true, message: '请输入事件名称', trigger: 'blur' }],
  occurredAt: [{ required: true, message: '请选择发生时间', trigger: 'change' }],
  reporter: [{ required: true, message: '请输入报告人', trigger: 'blur' }]
}
const formRef = ref(null)
const { markBaseline } = useFormLeaveGuard(form, () => props.modelValue, () => {})
defineExpose({ markBaseline })
let initialized = false
watch([() => props.modelValue, () => props.available], ([visible]) => {
  if (!visible || !props.available || initialized) return
  initialized = true
  const row = props.record || {}
  Object.assign(form, {
    eventType: row.eventType || 'SAE', projectNo: row.projectNo || props.projectNo, subjectNo: row.subjectNo === '-' ? '' : (row.subjectNo || ''),
    subjectName: row.subjectName === '-' ? '' : (row.subjectName || ''), source: row.source || '院内', eventName: row.eventName || '',
    severity: row.severity === '-' ? '重度' : (row.severity || '重度'), relationship: row.relationship === '-' ? '待评估' : (row.relationship || '待评估'),
    occurredAt: row.occurredAt || '', reporter: row.reporter || '', cra: row.cra === '-' ? '' : (row.cra || ''),
    sponsorReviewer: row.sponsorReviewer || '', reportTarget: row.reportTarget || (row.eventType === 'DSUR' ? '研究者 / 机构 / 伦理' : '申办方 / 机构')
  })
  markBaseline()
}, { immediate: true })

async function submit() {
  const valid = formRef.value ? await formRef.value.validate().catch(() => false) : false
  if (!valid || !props.available) return
  emit('save', { ...form })
}
</script>

<template>
  <PageFrame kind="workspace" class="safety-form-page">
    <PageHeader :title="record ? '修改安全事件' : '新建安全事件'"><template #back><PageBackButton @click="emit('update:modelValue', false)">返回事件台账</PageBackButton></template></PageHeader>
    <el-alert title="安全事件和流程状态均为前端模拟，不代表实际对外报告；内部审批不是 SAE 报告的前置条件。" type="info" :closable="false" show-icon />
    <el-form v-if="available" ref="formRef" :model="form" :rules="rules" label-width="100px" class="management-form">
      <div class="form-grid-2">
        <el-form-item label="事件类型" prop="eventType"><el-select v-model="form.eventType" style="width:100%"><el-option v-for="item in safetyTypeOptions" :key="item" :label="item" :value="item" /></el-select></el-form-item>
        <template v-if="form.eventType !== 'DSUR'">
          <el-form-item label="筛选号"><el-input v-model="form.subjectNo" placeholder="如：S001-018" /></el-form-item>
          <el-form-item label="试验参与者"><el-input v-model="form.subjectName" placeholder="脱敏姓名，如：赵**" /></el-form-item>
        </template>
        <el-form-item label="事件来源"><el-select v-model="form.source" style="width:100%"><el-option v-for="item in safetySourceOptions" :key="item" :label="item" :value="item" /></el-select></el-form-item>
        <el-form-item label="发生时间" prop="occurredAt"><el-date-picker v-model="form.occurredAt" value-format="YYYY-MM-DD HH:mm" type="datetime" style="width:100%" /></el-form-item>
        <el-form-item class="span-2" :label="form.eventType === 'DSUR' ? 'DSUR名称' : '事件名称'" prop="eventName"><el-input v-model="form.eventName" placeholder="请输入事件名称" /></el-form-item>
        <template v-if="form.eventType !== 'DSUR'">
          <el-form-item label="严重程度"><el-select v-model="form.severity" style="width:100%"><el-option v-for="item in safetySeverityOptions" :key="item" :label="item" :value="item" /></el-select></el-form-item>
          <el-form-item label="因果关系"><el-select v-model="form.relationship" style="width:100%"><el-option v-for="item in safetyRelationOptions" :key="item" :label="item" :value="item" /></el-select></el-form-item>
        </template>
        <el-form-item label="报告人" prop="reporter"><el-input v-model="form.reporter" placeholder="研究者 / 申办方" /></el-form-item>
        <el-form-item label="CRA"><el-input v-model="form.cra" :disabled="form.eventType === 'DSUR'" placeholder="如：CRA-孙某" /></el-form-item>
        <el-form-item label="申办方审核人"><el-input v-model="form.sponsorReviewer" placeholder="如：申办方PV-孔某" /></el-form-item>
        <el-form-item label="上报对象"><el-input v-model="form.reportTarget" /></el-form-item>
      </div>
    </el-form>
    <div v-if="available" class="dialog-tip">当前为前端模拟，保存仅在本次会话生效，不会向真实系统上报。SAE/SUSAR 可来源于院内、院外或模拟 EDC 同步；DSUR 由申办方新增并上报研究者、机构、伦理等角色。</div>
    <div class="safety-form-actions"><el-button @click="emit('update:modelValue', false)">返回</el-button><el-button v-if="available" type="primary" @click="submit">保存</el-button></div>
    <el-empty v-if="!available" description="项目、角色或事件已变化，草稿已保留；恢复原上下文后可继续，或返回并重新打开。" />
  </PageFrame>
</template>

<style scoped>
.safety-form-page { height: 100%; min-height: 0; overflow: auto; background: var(--ctms-page-bg); }
.safety-form-actions { display: flex; gap: 8px; margin-top: 20px; }
@media (max-width: 767px) { .safety-form-page :deep(.form-grid-2) { grid-template-columns: 1fr; } .safety-form-page :deep(.form-grid-2 .span-2) { grid-column: auto; } }
</style>
