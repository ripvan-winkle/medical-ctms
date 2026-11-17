<script setup>
import { computed, reactive, ref, watch, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'

const props = defineProps({
  visit: { type: Object, default: null },
  mode: { type: String, default: 'view' },
  canEdit: { type: Boolean, default: false },
  groupOptions: { type: Array, default: () => [] },
  versionOptions: { type: Array, default: () => [] }
})
const emit = defineEmits(['close', 'save', 'edit'])
const router = useRouter()
const baseline = ref('')

const form = reactive({
  screenNo: '', subjectName: '', visitGroup: '', visitName: '', plannedDate: '', windowStart: '', windowEnd: '',
  owner: '', version: '', status: '', windowStatus: '', actualDate: '', remark: '', unplanned: false
})
const readonly = computed(() => props.mode === 'view')
const title = computed(() => readonly.value ? '查看访视' : '修改访视')

watch(() => props.visit?.id, () => {
  if (!props.visit) return
  Object.assign(form, {
    screenNo: props.visit.screenNo || '',
    subjectName: props.visit.subjectName || '',
    visitGroup: props.visit.visitGroup || '',
    visitName: props.visit.visitName || '',
    plannedDate: props.visit.plannedDate || '',
    windowStart: props.visit.windowStart || '',
    windowEnd: props.visit.windowEnd || '',
    owner: props.visit.owner || '',
    version: props.visit.version || '',
    status: props.visit.status || '',
    windowStatus: props.visit.windowStatus || '',
    actualDate: props.visit.actualDate || '',
    remark: props.visit.remark || '',
    unplanned: Boolean(props.visit.unplanned)
  })
  baseline.value = JSON.stringify(form)
}, { immediate: true })
const dirty = computed(() => !readonly.value && !!baseline.value && JSON.stringify(form) !== baseline.value)
function markSaved() { baseline.value = JSON.stringify(form) }
defineExpose({ markSaved })
const removeGuard = router.beforeEach(async (to, from) => {
  if (from.query.detail !== 'visit-record') return true
  const leaving = to.path !== from.path || to.query.view !== from.query.view || to.query.detail !== from.query.detail || to.query.record !== from.query.record || to.query.mode !== from.query.mode
  if (!leaving || !dirty.value) return true
  try { await ElMessageBox.confirm('访视修改尚未保存，离开后内容将丢失。', '确认离开', { closeOnHashChange: false, confirmButtonText: '离开', cancelButtonText: '继续编辑', type: 'warning' }); return true } catch { return false }
})
function warnBeforeUnload(event) { if (dirty.value) { event.preventDefault(); event.returnValue = '' } }
onMounted(() => window.addEventListener('beforeunload', warnBeforeUnload))
onBeforeUnmount(() => { removeGuard(); window.removeEventListener('beforeunload', warnBeforeUnload) })

function save() {
  if (!form.visitGroup || !form.visitName || !form.plannedDate || !form.windowStart || !form.windowEnd || !form.owner) {
    return ElMessage.warning('请完整填写访视组、访视名称、计划日期、时间窗和责任人')
  }
  if (form.windowStart > form.windowEnd) return ElMessage.warning('时间窗开始日期不能晚于结束日期')
  emit('save', { ...form })
}
</script>

<template>
  <section class="visit-record-card">
    <div v-if="visit" class="compact-summary visit-record-summary">
      <div><span>筛选号</span><b>{{ visit.screenNo }}</b></div>
      <div><span>试验参与者</span><b>{{ visit.subjectName }}</b></div>
      <div><span>访视类型</span><b>{{ visit.unplanned ? '计划外访视' : '方案访视' }}</b></div>
      <div><span>当前版本</span><b>{{ visit.version }}</b></div>
    </div>

    <el-form label-width="92px" class="visit-record-form">
      <div class="form-grid-2">
        <el-form-item label="筛选号"><el-input v-model="form.screenNo" disabled /></el-form-item>
        <el-form-item label="试验参与者"><el-input v-model="form.subjectName" disabled /></el-form-item>
        <el-form-item label="访视组" required>
          <el-select v-model="form.visitGroup" :disabled="readonly" filterable allow-create default-first-option style="width:100%">
            <el-option v-for="item in groupOptions" :key="item" :label="item" :value="item" />
          </el-select>
        </el-form-item>
        <el-form-item label="访视名称" required><el-input v-model="form.visitName" :disabled="readonly" /></el-form-item>
        <el-form-item label="计划日期" required><el-date-picker v-model="form.plannedDate" :disabled="readonly" type="date" value-format="YYYY-MM-DD" style="width:100%" /></el-form-item>
        <el-form-item label="实际日期"><el-date-picker v-model="form.actualDate" :disabled="readonly" type="date" value-format="YYYY-MM-DD" clearable style="width:100%" /></el-form-item>
        <el-form-item label="窗期开始" required><el-date-picker v-model="form.windowStart" :disabled="readonly" type="date" value-format="YYYY-MM-DD" style="width:100%" /></el-form-item>
        <el-form-item label="窗期结束" required><el-date-picker v-model="form.windowEnd" :disabled="readonly" type="date" value-format="YYYY-MM-DD" style="width:100%" /></el-form-item>
        <el-form-item label="责任 CRC" required><el-input v-model="form.owner" :disabled="readonly" /></el-form-item>
        <el-form-item label="访视版本">
          <el-select v-model="form.version" :disabled="readonly" filterable allow-create default-first-option style="width:100%">
            <el-option v-for="item in versionOptions" :key="item" :label="item" :value="item" />
          </el-select>
        </el-form-item>
        <el-form-item label="访视状态">
          <el-select v-model="form.status" :disabled="readonly" style="width:100%"><el-option v-for="item in ['待访视','待完成','进行中','未完成','已完成']" :key="item" :label="item" :value="item" /></el-select>
        </el-form-item>
        <el-form-item label="时间窗状态">
          <el-select v-model="form.windowStatus" :disabled="readonly" style="width:100%"><el-option v-for="item in ['正常','即将超窗','已超窗']" :key="item" :label="item" :value="item" /></el-select>
        </el-form-item>
        <el-form-item label="访视备注" class="span-2"><el-input v-model="form.remark" :disabled="readonly" type="textarea" :rows="3" placeholder="访视说明、超窗原因或处理情况" /></el-form-item>
      </div>
    </el-form>

    <div class="visit-record-actions">
      <el-button @click="emit('close')">{{ readonly ? '返回' : '取消' }}</el-button>
      <el-button v-if="readonly && canEdit" type="primary" @click="emit('edit')">修改访视</el-button>
      <el-button v-else-if="!readonly" type="primary" @click="save">保存修改</el-button>
    </div>
  </section>
</template>

<style scoped>
.visit-record-card { min-width: 0; padding: 20px; background: #fff; border: 1px solid var(--ctms-border); border-radius: var(--ctms-radius-card); }
.visit-record-actions { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 8px; margin-top: 18px; }
.visit-record-actions :deep(.el-button + .el-button) { margin-left: 0; }
@media (max-width: 767px) {
  .visit-record-card { padding: 12px; }
  .visit-record-summary { grid-template-columns: minmax(0, 1fr); }
  .visit-record-summary > div { grid-template-columns: 88px minmax(0, 1fr); border-right: 0; }
  .visit-record-summary b { min-width: 0; overflow-wrap: anywhere; }
  .visit-record-card :deep(.form-grid-2) { grid-template-columns: minmax(0, 1fr); }
  .visit-record-card :deep(.form-grid-2 .span-2) { grid-column: auto; }
}
</style>
