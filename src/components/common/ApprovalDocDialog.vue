<script setup>
/**
 * 批件登记（2026-10-27）
 *
 * ## 为什么单独做一个弹窗
 * 机构审查 / 伦理审查 / 遗传办审批的**产出物就是批件**。批件不是"附件"，
 * 它带一组必须结构化的要素：批件号、批准日期、有效期、发证机构。
 * 只传一个 PDF 是没法做「批件到期预警」和「是否可启动」判断的。
 *
 * ## 与「送审材料」的区别
 * 送审材料（方案/ICF/资质）在**立项申请**时就上传，是流程的输入；
 * 批件是审批**通过之后**才产生的结果，只能在这里登记 ⇒ 两者不能混在一个上传入口里。
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElDialog, ElMessage } from 'element-plus'
import { useFormLeaveGuard } from '../../composables/useFormLeaveGuard.js'
import { Upload } from '@element-plus/icons-vue'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  page: { type: Boolean, default: false },
  available: { type: Boolean, default: true },
  /** 业务记录（机构审查 / 伦理审查 / 遗传办 的行） */
  record: { type: Object, default: null },
  /** 标题后缀，如「伦理」「机构」「遗传办」 */
  scope: { type: String, default: '' },
  /** 发证机构默认值来源字段名（committee / reviewer / org） */
  issuerKey: { type: String, default: 'committee' },
  /** 本次审查类型（用于判断是否继承有效期） */
  reviewType: { type: String, default: '' },
  /** 继承来的有效期（修正案/年度跟踪：不重新起算） */
  inheritValidTo: { type: String, default: '' },
  /** 被继承的原批件号（仅用于提示） */
  inheritSource: { type: String, default: '' }
})
const emit = defineEmits(['update:modelValue', 'save'])

const visible = computed({
  get: () => props.modelValue,
  set: v => emit('update:modelValue', v)
})

/** 是否继承原批件有效期（修正案/年度跟踪审查） */
const inherited = computed(() => Boolean(props.inheritValidTo))

const form = reactive({
  approvalName: '',
  approvalNo: '',
  issuer: '',
  approvalDate: '',
  validTo: '',
  fileName: '',
  remark: ''
})
const { markBaseline, close } = useFormLeaveGuard(form, () => props.modelValue, () => emit('update:modelValue', false), undefined, { closeOnRoute: !props.page })
defineExpose({ markBaseline })
function requestClose() { if (props.page) emit('update:modelValue', false); else close() }

watch(() => props.modelValue, v => {
  if (!v) return
  const r = props.record || {}
  Object.assign(form, {
    approvalName: r.approvalName || r.docName || '',
    approvalNo: r.approvalNo || '',
    issuer: r.issuer || r[props.issuerKey] || '',
    approvalDate: r.approvalDate || r.reviewDate || '',
    // 修正案/年度跟踪：有效期继承原批件，不重新起算
    validTo: props.inheritValidTo || (r.validTo && r.validTo !== '—' ? r.validTo : ''),
    fileName: r.approvalFile || '',
    remark: ''
  })
  markBaseline()
}, { immediate: true })

/** 有效期剩余天数（用于提交前提示） */
const daysLeft = computed(() => {
  if (!form.validTo) return null
  const d = new Date(form.validTo + 'T00:00:00')
  const now = new Date()
  now.setHours(0, 0, 0, 0)
  return Math.round((d - now) / 86400000)
})

function onFileChange(file) {
  form.fileName = file?.name || ''
  return false
}

function nowTextSafe() {
  const d = new Date()
  const p2 = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}`
}

function save() {
  if (!props.available) return ElMessage.warning('项目、角色或记录已变化，请恢复原上下文')
  if (!form.approvalName.trim()) return ElMessage.warning('请填写批件名称')
  if (!form.approvalNo.trim()) return ElMessage.warning('请填写批件号')
  if (!form.approvalDate) return ElMessage.warning('请填写批准日期')
  if (!inherited.value && form.validTo && form.validTo < form.approvalDate) return ElMessage.warning('有效期不能早于批准日期')
  // 批件由发证机构出具、由 CRC/机构办登记 ⇒ 一并留痕来源与上传人
  emit('save', {
    ...form,
    source: form.issuer || '发证机构',
    uploadedBy: '当前用户',
    uploadedAt: nowTextSafe()
  })
}
</script>

<template>
  <component :is="page ? 'section' : ElDialog" v-model="visible" :before-close="close" :title="`批件登记${scope ? ' · ' + scope : ''}`" width="640px" destroy-on-close :class="{ 'approval-doc-page': page }">
    <header v-if="page"><el-button link type="primary" @click="requestClose()">← 返回审查列表</el-button><h1>批件登记 · {{ scope }}</h1></header>
    <el-alert v-if="!available" type="warning" :closable="false" title="项目、角色或记录已变化，草稿已保留；恢复原上下文后可继续。" />
    <div :inert="!available || undefined">
    <el-alert
      type="info"
      :closable="false"
      show-icon
      title="批件是审批通过后产生的结果文件，登记后用于判断「是否可启动」与「批件到期预警」"
      class="apd-tip"
    />
    <el-form label-width="96px">
      <el-form-item label="批件名称" required>
        <el-input v-model="form.approvalName" placeholder="如 伦理初始审查批件" />
      </el-form-item>
      <div class="apd-grid">
        <el-form-item label="批件号" required>
          <el-input v-model="form.approvalNo" placeholder="如 2026-EC-0311" />
        </el-form-item>
        <el-form-item label="发证机构">
          <el-input v-model="form.issuer" :placeholder="scope === '遗传办' ? '请输入发证机构' : '如 肿瘤专科伦理委员会'" />
        </el-form-item>
        <el-form-item label="批准日期" required>
          <el-date-picker v-model="form.approvalDate" type="date" value-format="YYYY-MM-DD" style="width:100%" />
        </el-form-item>
        <el-form-item label="有效期至">
          <el-date-picker v-model="form.validTo" type="date" value-format="YYYY-MM-DD" style="width:100%" :disabled="inherited" />
        </el-form-item>
      </div>
      <el-alert
        v-if="inherited"
        type="warning"
        :closable="false"
        show-icon
        class="apd-inherit"
        :title="`「${reviewType}」批件不单独起算有效期：继承${inheritSource ? '原批件 ' + inheritSource : '原批件'}的有效期（${inheritValidTo}）`"
      />
      <el-form-item label="批件文件">
        <el-upload :auto-upload="false" :show-file-list="false" :on-change="onFileChange" accept=".pdf,.doc,.docx,.jpg,.png">
          <el-button :icon="Upload">选择文件</el-button>
        </el-upload>
        <span class="apd-file">{{ form.fileName || '未选择文件' }}</span>
        <div class="apd-file">模拟登记文件名称，不上传文件内容</div>
      </el-form-item>
      <el-form-item label="备注">
        <el-input v-model="form.remark" type="textarea" :rows="2" placeholder="如 会议审查通过，批准开展试验" />
      </el-form-item>
    </el-form>
    <div v-if="daysLeft !== null" class="apd-days" :class="{ warn: daysLeft <= 90, bad: daysLeft < 0 }">
      <template v-if="daysLeft < 0">该批件已过期 {{ -daysLeft }} 天，不能作为可启动依据</template>
      <template v-else-if="daysLeft <= 90">批件将在 {{ daysLeft }} 天后到期，请提前递交跟踪审查</template>
      <template v-else>批件有效期剩余 {{ daysLeft }} 天</template>
    </div>

    </div>
    <div v-if="page" class="apd-actions"><el-button @click="requestClose()">取消</el-button><el-button type="primary" :disabled="!available" @click="save">保存批件</el-button></div>
    <template #footer><el-button @click="requestClose()">取消</el-button><el-button type="primary" :disabled="!available" @click="save">保存批件</el-button></template>
  </component>
</template>

<style scoped>
.approval-doc-page { height: 100%; min-height: 0; overflow: auto; padding: 20px 24px; background: var(--ctms-page-bg); }
.approval-doc-page h1 { margin: 10px 0 20px; font-size: 24px; }
.approval-doc-page > div { max-width: 960px; }
.apd-actions { display: flex; justify-content: flex-end; gap: 8px; padding: 16px 0; }
.apd-tip { margin-bottom: 14px; }
.apd-grid { display: grid; grid-template-columns: 1fr 1fr; column-gap: 14px; }
.apd-file { margin-left: 10px; font-size: 12px; color: var(--ctms-text-2); }
.apd-inherit { margin-bottom: 12px; }
.apd-days { padding: 8px 12px; border-radius: 6px; background: #f7f8fa; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); color: #50505b; }
.apd-days.warn { background: #fdf6ec; color: #b88230; }
.apd-days.bad { background: #fdf4f4; color: #c45656; }
@media (max-width: 767px) { .apd-grid { grid-template-columns: minmax(0, 1fr); } }
</style>
