<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { computed, reactive, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
import {
  monitoringScopeOptions,
  authorizableApplications,
  applicationByRequestNo,
  checkVisitWithinAuthorization,
  missingPermissionsForScope
} from '../../../data/remoteMonitoring.js'

const props = defineProps({ modelValue: Boolean, project: { type: Object, default: null } })
const emit = defineEmits(['update:modelValue', 'save'])

const { markBaseline } = useFormLeaveGuard(() => form, () => props.modelValue, () => emit('update:modelValue', false))
defineExpose({ markBaseline })
let initialProject = ''

/**
 * 可关联的授权单 —— 中心、CRA、访问窗口全部由它带出。
 *
 * 这里**不再维护本地的项目 / 中心 / CRA 对照表**：此前那张表与访视数据对不上
 * （003 写「沪北临床中心 / 何某」，而访视里是「京**临床中心 / 郑某」），
 * 且与监查申请完全脱节。授权单是这些字段的唯一来源。
 */
const applicationOptions = computed(() =>
  authorizableApplications(props.project?.projectNo || '', '')
)

const createDefaultForm = () => ({
  requestNo: '',
  projectNo: props.project?.projectNo || '',
  siteNo: '',
  siteName: '',
  cra: '',
  plannedDate: '',
  mode: '远程监查',
  trigger: '例行计划',
  riskLevel: '中',
  accessPeriod: [],
  scopes: [],
  remark: ''
})
const form = reactive(createDefaultForm())

/** 当前授权单给出的申请权限；未选单时为空 */
const grantedScopes = computed(() => applicationByRequestNo(form.requestNo)?.scope || [])

/**
 * 监查范围选项 —— **按授权单的申请权限过滤**。
 *
 * ⚠️ 此前是 `monitoringScopeOptions.map(...)` 默认**勾满 6 项**，
 *    完全不看授权单给到什么，等于让 CRA 规划超出授权的任务。
 *    现在没权限的置灰并说明缺哪一项，默认只勾可用的。
 */
const scopeOptions = computed(() => monitoringScopeOptions.map(item => {
  const missing = missingPermissionsForScope(item.category, grantedScopes.value)
  return {
    ...item,
    disabled: missing.length > 0,
    reason: missing.length ? `授权单未授予「${missing.join(' 或 ')}」` : ''
  }
}))

/** 选中授权单后带出中心 / CRA / 访问窗口，并把监查范围收敛到授权允许的项 */
function applyApplication(requestNo) {
  const app = applicationByRequestNo(requestNo)
  if (!app) {
    form.scopes = []
    return
  }
  form.siteNo = app.siteNo
  form.siteName = app.siteName
  form.cra = app.applicant
  form.projectNo = app.projectNo
  form.accessPeriod = [app.accessStart, app.accessEnd]
  if (!form.plannedDate) form.plannedDate = String(app.accessStart).slice(0, 10)
  form.scopes = scopeOptions.value.filter(item => !item.disabled).map(item => item.category)
}

watch(() => form.requestNo, value => applyApplication(value), { flush: 'sync' })

watch(() => props.modelValue, value => {
  if (!value) return
  Object.assign(form, createDefaultForm())
  initialProject = props.project?.projectNo || ''
  markBaseline()
}, { immediate: true })

function save() {
  if (!initialProject || initialProject !== props.project?.projectNo || form.projectNo !== initialProject) return ElMessage.warning('项目已变化，请重新打开访视计划')
  if (!form.requestNo) return ElMessage.warning('请先选择关联的监查申请（授权单）')
  const matches = applicationOptions.value.filter(item => item.requestNo === form.requestNo)
  const app = matches.length === 1 ? matches[0] : null
  if (!app || app.siteNo !== form.siteNo || app.siteName !== form.siteName || app.applicant !== form.cra || app.accessStart !== form.accessPeriod?.[0] || app.accessEnd !== form.accessPeriod?.[1]) {
    return ElMessage.warning('授权单已变化或编号不唯一，请重新选择')
  }
  if (!form.plannedDate || !form.scopes.length) {
    ElMessage.warning('请完成计划日期和监查范围配置')
    return
  }
  const payload = {
    ...form,
    projectName: props.project?.projectName || '',
    accessStart: form.accessPeriod?.[0] || '',
    accessEnd: form.accessPeriod?.[1] || '',
    scopes: monitoringScopeOptions
      .filter(item => form.scopes.includes(item.category))
      .map((item, index) => ({ id: Date.now() + index, ...item, status: '待审阅', result: '', findingCount: 0 }))
  }
  // 窗口必须落在授权单范围内 —— 与后端「无授权不得访问」是同一口径
  const reason = checkVisitWithinAuthorization(payload)
  if (reason) return ElMessage.warning(reason)
  emit('save', payload)
}
</script>

<template>
  <PageFrame kind="workspace" class="remote-create-page">
    <PageHeader title="新建远程监查访视（RMV）"><template #back><PageBackButton @click="emit('update:modelValue', false)">返回监查工作台</PageBackButton></template></PageHeader>
    <el-alert title="CTMS 负责访视计划、范围、Finding 和报告闭环；源数据通过授权的只读阅览通道访问。" type="info" :closable="false" show-icon class="remote-form-alert" />
    <el-form label-width="104px" class="management-form remote-create-form">
      <div class="form-grid-2">
        <el-form-item label="监查申请" required class="span-2">
          <el-select v-model="form.requestNo" placeholder="选择本次访视依据的授权单（仅列状态为「有效」的远程监查单）" style="width:100%">
            <el-option
              v-for="item in applicationOptions"
              :key="item.requestNo"
              :label="`${item.requestNo} · ${item.siteNo} ${item.siteName} · ${item.applicant} · ${item.accessStart} ~ ${item.accessEnd}`"
              :value="item.requestNo"
            />
          </el-select>
          <div v-if="!applicationOptions.length" class="remote-form-hint">当前项目没有「有效」的远程监查申请，请先到「监查申请」新建并审批通过。</div>
        </el-form-item>
        <el-form-item label="研究中心" required><el-input :model-value="form.siteNo ? `${form.siteNo} / ${form.siteName}` : ''" placeholder="由授权单带出" disabled /></el-form-item>
        <el-form-item label="负责 CRA" required><el-input :model-value="form.cra" placeholder="由授权单带出" disabled /></el-form-item>
        <el-form-item label="计划日期" required><el-date-picker v-model="form.plannedDate" type="date" value-format="YYYY-MM-DD" style="width:100%" /></el-form-item>
        <el-form-item label="监查方式"><el-select v-model="form.mode" style="width:100%"><el-option label="远程监查" value="远程监查" /><el-option label="混合监查" value="混合监查" /></el-select></el-form-item>
        <el-form-item label="触发原因"><el-select v-model="form.trigger" style="width:100%"><el-option v-for="item in ['例行计划','KRI风险信号','文件缺失风险','问题跟进','入组加速']" :key="item" :label="item" :value="item" /></el-select></el-form-item>
        <el-form-item label="风险等级"><el-select v-model="form.riskLevel" style="width:100%"><el-option v-for="item in ['低','中','高']" :key="item" :label="item" :value="item" /></el-select></el-form-item>
        <el-form-item label="访问时间窗" class="span-2">
          <el-date-picker v-model="form.accessPeriod" type="datetimerange" value-format="YYYY-MM-DD HH:mm:ss" range-separator="至" start-placeholder="开始" end-placeholder="结束" style="width:100%" disabled />
          <div class="remote-form-hint">窗口取自授权单，不可超出。超窗会在提交时被拦下。</div>
        </el-form-item>
        <el-form-item label="监查范围" class="span-2" required>
          <el-checkbox-group v-model="form.scopes" class="remote-scope-checkboxes">
            <el-checkbox
              v-for="item in scopeOptions"
              :key="item.category"
              :value="item.category"
              :disabled="item.disabled"
            >
              {{ item.category }}
              <span v-if="item.disabled" class="remote-scope-denied">{{ item.reason }}</span>
            </el-checkbox>
          </el-checkbox-group>
          <div v-if="form.requestNo" class="remote-form-hint">
            灰项表示当前授权单未授予对应资源权限，不能勾选；换一张授权单或先补授权。
          </div>
        </el-form-item>
        <el-form-item label="备注" class="span-2"><el-input v-model="form.remark" type="textarea" :rows="3" placeholder="可填写风险信号背景、中心沟通事项等" /></el-form-item>
      </div>
    </el-form>
    <div class="remote-create-actions">
      <el-button @click="emit('update:modelValue', false)">取消</el-button>
      <el-button type="primary" @click="save">创建 RMV</el-button>
    </div>
  </PageFrame>
</template>

<style scoped>
/* 表单内的辅助说明 —— 用于解释「字段为何是只读的 / 值从哪来」 */
.remote-form-hint {
  margin-top: 4px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--ctms-text-2);
}
/* 授权单未授予对应资源权限的监查范围 —— 置灰并说明缺哪一项 */
.remote-scope-denied {
  margin-left: 4px;
  font-size: var(--ctms-fs-aux);
  line-height: var(--ctms-lh-aux);
  color: #c45656;
}
</style>
