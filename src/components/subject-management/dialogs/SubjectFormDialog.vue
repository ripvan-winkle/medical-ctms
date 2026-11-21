<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
import SignatureDialog from '../../common/SignatureDialog.vue'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { userRows, currentAccount } from '../../../data/platformManagement.js'
import { subjectStatusOptions } from '../../../data/subjectManagement.js'
import { armsOf } from '../../../data/groupDesign.js'
import { schedules as visitPlanSchedules, versions as visitPlanVersions } from '../../../composables/useVisitManagement.js'

const { role } = useRoleManagement()
const signerName = userRows.find(u => u.account === currentAccount)?.name || currentAccount || '当前用户'
const signerRole = computed(() => role.value || '')

const props = defineProps({
  modelValue: Boolean,
  available: Boolean,
  preflight: { type: Function, default: null },
  subject: { type: Object, default: null },
  project: { type: Object, default: null }
})
const emit = defineEmits(['update:modelValue', 'save'])

const form = reactive({
  name: '', hospitalNo: '', screenNo: '', idCard: '',
  projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期',
  group: '', status: '筛选中', currentVisit: '筛选访视',
  centerId: ''
})

/**
 * 分组选项 —— 取自「启动管理 → 方案与研究设计 → 分组与随机化设计」。
 * 不再手填，避免出现 A组 / 试验组 / 疫苗组 这类同义异写。
 */
const groupOptions = computed(() => armsOf(form.projectNo))

/**
 * 访视计划节点 —— 取「访视管理 → 方案版本与访视组」里维护的 `visitSchedules`。
 * 只取该项目**当前版本**的节点；同一访视名去重，保持计划里的先后顺序。
 */
function planVisitsOf(projectNo) {
  const version = visitPlanVersions.value.find(v => v.projectNo === projectNo && v.status === '当前版本')?.version || ''
  const seen = new Set()
  return visitPlanSchedules.value
    .filter(s => s.projectNo === projectNo && (!version || s.version === version))
    .filter(s => { if (seen.has(s.visit)) return false; seen.add(s.visit); return true })
    .map(s => ({ name: s.visit, group: s.group, targetDay: s.targetDay }))
}

/** 当前项目的访视计划（用于判断是否该用下拉，而不是用「含历史值」的选项数判断） */
const planVisits = computed(() => planVisitsOf(form.projectNo))

/**
 * 下拉选项 = 当前版本访视计划 + （编辑历史数据时）当前值。
 * ⚠️ 历史 `currentVisit` 可能不在当前版本里（如旧版本的「C1D1 给药」）——
 *    不补进去的话，el-select 会回显空白，看起来像数据丢了。
 */
const visitOptions = computed(() => {
  const list = planVisits.value.slice()
  if (form.currentVisit && !list.some(v => v.name === form.currentVisit)) {
    list.push({ name: form.currentVisit, group: '', targetDay: '' })
  }
  return list
})

// 当项目变更时清空中心与分组选择
watch(() => form.projectNo, () => { form.centerId = ''; form.group = '' }, { flush: 'sync' })

const title = computed(() => props.subject ? '修改试验参与者' : '新增试验参与者')

function fill() {
  const projectNo = props.project?.projectNo || 'CTMS-2026-001'
  Object.assign(form, {
    name: '', hospitalNo: '', screenNo: '', idCard: '',
    projectNo,
    projectName: props.project?.shortName || props.project?.name || 'CT-101实体瘤I期',
    group: '', status: '筛选中',
    // 新增时默认落在该项目访视计划的第一个节点；没有计划则留空（界面回退为手工输入）
    currentVisit: planVisitsOf(projectNo)[0]?.name || '',
    centerId: ''
  }, props.subject || {})
}

const { markBaseline } = useFormLeaveGuard(form, () => props.modelValue, () => {})
defineExpose({ markBaseline })
let initialized = false
watch([() => props.modelValue, () => props.available], ([value]) => { if (value && props.available && !initialized) { initialized = true; fill(); markBaseline() } }, { immediate: true })

/** 保存前使用原型签名确认当前档案内容。 */
const sigVisible = ref(false)
watch(() => props.available, value => { if (!value) sigVisible.value = false })
let signedSnapshot = ''
function checkDraft() {
  if (!props.available) return '项目或权限已变化，请重新打开'
  return props.preflight?.({ ...form }) || ''
}
function validateSignature() {
  const error = checkDraft()
  if (error) return error
  return JSON.stringify(form) === signedSnapshot || '签署内容已变化，请重新确认'
}
function save() {
  const error = checkDraft()
  if (error) return ElMessage.warning(error)
  signedSnapshot = JSON.stringify(form)
  sigVisible.value = true
}
function onSigned() {
  sigVisible.value = false
  const result = validateSignature()
  if (result !== true) return ElMessage.warning(result)
  emit('save', { ...form })
}
</script>

<template>
  <PageFrame kind="workspace" class="subject-edit-page">
    <PageHeader :title="title"><template #back><PageBackButton @click="$emit('update:modelValue', false)">返回试验参与者档案</PageBackButton></template></PageHeader>
    <el-form v-if="available" label-width="92px" class="management-form">
      <div class="form-grid-2">
        <el-form-item label="姓名" required><el-input v-model="form.name" placeholder="请输入姓名" /></el-form-item>
        <el-form-item label="住院号" required><el-input v-model="form.hospitalNo" placeholder="请输入住院号" /></el-form-item>
        <el-form-item label="筛选号" required><el-input v-model="form.screenNo" :disabled="!!subject" placeholder="请输入筛选号" /><span v-if="subject" class="subject-id-note">筛选号关联文件与业务记录</span></el-form-item>
        <el-form-item label="身份证号" required><el-input v-model="form.idCard" placeholder="请输入身份证号" /></el-form-item>
        <el-form-item label="分组">
          <el-select v-model="form.group" clearable style="width:100%"
            :placeholder="groupOptions.length ? '请选择分组' : '该项目尚未维护分组与随机化设计'">
            <el-option v-for="g in groupOptions" :key="g" :label="g" :value="g" />
          </el-select>
        </el-form-item>
        <el-form-item label="当前状态">
          <el-select v-model="form.status" style="width:100%">
            <el-option v-for="item in subjectStatusOptions" :key="item" :label="item" :value="item" />
          </el-select>
        </el-form-item>
        <el-form-item label="当前访视" class="span-2">
          <!-- 有访视计划 ⇒ 下拉；没有计划（如尚未配置的方案）⇒ 保留手工输入，别让用户什么都选不了 -->
          <el-select
            v-if="planVisits.length"
            v-model="form.currentVisit"
            filterable
            clearable
            style="width:100%"
            placeholder="请选择当前访视"
          >
            <el-option
              v-for="v in visitOptions"
              :key="v.name"
              :label="v.group ? `${v.name} · ${v.group}` : v.name"
              :value="v.name"
            />
          </el-select>
          <el-input
            v-else
            v-model="form.currentVisit"
            placeholder="该项目尚未维护访视计划，可手工填写"
          />
        </el-form-item>
      </div>
    </el-form>
    <div class="subject-edit-actions"><el-button @click="$emit('update:modelValue', false)">返回</el-button><el-button v-if="available" type="primary" @click="save">保存</el-button></div>
    <el-empty v-if="!available" :description="initialized ? '项目、角色或参与者信息已变化，草稿已保留。恢复原上下文后可继续，或返回并重新打开。' : '试验参与者不存在、项目无法确认或无权访问'" />
    <!-- 参与者档案模拟签名 -->
    <SignatureDialog
      v-model="sigVisible"
      target="试验参与者档案"
      :target-id="form.screenNo"
      :meaning="subject ? '确认修改试验参与者档案' : '确认新增试验参与者档案'"
      :content="{ ...form }"
      :validate="validateSignature"
      :signer="signerName"
      :signer-role="signerRole"
      @signed="onSigned"
    />
  </PageFrame>
</template>
<style scoped>
.subject-edit-page { height: 100%; min-height: 0; overflow: auto; background: var(--ctms-page-bg); }
.subject-edit-actions { display: flex; gap: 8px; margin-top: 20px; }
.subject-id-note { color: var(--ctms-text-3); font-size: 12px; }
@media (max-width: 767px) { .subject-edit-page :deep(.form-grid-2) { grid-template-columns: 1fr; } .subject-edit-page :deep(.form-grid-2 .span-2) { grid-column: auto; } }
</style>
