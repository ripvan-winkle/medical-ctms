<script setup>
import { computed, reactive } from 'vue'
import { ElMessage } from 'element-plus'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
import { FOLLOW_UP_CATEGORIES } from '../../../data/followUpManagement.js'

const props = defineProps({
  available: { type: Boolean, default: true },
  type: { type: String, default: '计划外' },
  projectNo: { type: String, default: '' },
  subjects: { type: Array, default: () => [] },
  owners: { type: Array, default: () => [] }
})
const emit = defineEmits(['close', 'save'])

const form = reactive({
  screenNo: props.subjects[0]?.screenNo || '',
  category: '安全性随访',
  plannedDate: todayISO(),
  owner: props.owners[0]?.name || '',
  remark: ''
})

const { markBaseline } = useFormLeaveGuard(form, () => true, () => {})
markBaseline()
defineExpose({ markBaseline })
const selectedSubject = computed(() => props.subjects.find(s => s.screenNo === form.screenNo) || null)
const selectedOwner = computed(() => props.owners.find(o => o.name === form.owner) || null)

/** 默认计划日期 = 今天（计划外随访通常当天发起，减少一次必填操作） */
function todayISO() {
  const d = new Date()
  const p = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

function save() {
  if (!props.available) return ElMessage.warning('项目、角色或随访类型已变化，请重新打开')
  if (!form.screenNo) return ElMessage.warning('请选择试验参与者')
  if (!form.plannedDate) return ElMessage.warning('请选择计划日期')
  if (!form.owner) return ElMessage.warning('请选择执行人')
  emit('save', {
    screenNo: form.screenNo,
    subjectName: selectedSubject.value?.name || '',
    category: form.category,
    plannedDate: form.plannedDate,
    windowStart: form.plannedDate,
    windowEnd: form.plannedDate,
    owner: form.owner,
    ownerRole: selectedOwner.value?.role || 'CRC',
    remark: form.remark
  })
}
</script>

<template>
  <section class="followup-task-page">
    <header><el-button link type="primary" @click="emit('close')">← 返回{{ type }}随访</el-button><h1>新增{{ type }}随访</h1></header>
    <el-alert v-if="!available" title="项目、角色或随访类型已变化，草稿已保留" type="warning" :closable="false" />
    <el-alert v-else class="followup-create-note" type="info" :closable="false" show-icon>
      <template #title>项目 {{ projectNo }} · 当前为会话模拟，刷新后清除</template>
      <span>时间窗为计划日期当天。<template v-if="type === '计划内'">手工登记不会关联随访计划节点。</template></span>
    </el-alert>
    <el-form v-show="available" label-width="110px">
      <el-form-item label="试验参与者" required>
        <el-select v-model="form.screenNo" filterable style="width:100%" placeholder="请选择试验参与者">
          <el-option
            v-for="s in subjects"
            :key="s.screenNo"
            :label="`${s.screenNo} ${s.name}`"
            :value="s.screenNo"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="随访类别" required>
        <el-select v-model="form.category" style="width:100%">
          <el-option v-for="c in FOLLOW_UP_CATEGORIES" :key="c" :label="c" :value="c" />
        </el-select>
      </el-form-item>
      <el-form-item label="计划日期" required>
        <el-date-picker
          v-model="form.plannedDate"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="选择计划日期"
          style="width:100%"
        />
      </el-form-item>
      <el-form-item label="执行人 / 责任人" required>
        <el-select v-model="form.owner" filterable style="width:100%" placeholder="请选择执行人">
          <el-option
            v-for="o in owners"
            :key="o.name"
            :label="`${o.name}（${o.role}）`"
            :value="o.name"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="原因 / 说明">
        <el-input v-model="form.remark" type="textarea" :rows="3" placeholder="如：受试者报告皮疹，需电话跟进" />
      </el-form-item>
    </el-form>
    <footer v-show="available">
      <el-button @click="emit('close')">取消</el-button>
      <el-button type="primary" :disabled="!available" @click="save">保存</el-button>
    </footer>
  </section>
</template>

<style scoped>
.followup-task-page { height: 100%; min-height: 0; overflow: auto; padding: 20px 24px; background: var(--ctms-page-bg); }
.followup-task-page h1 { margin: 8px 0 20px; font-size: 24px; color: var(--ctms-text-1); }
.followup-task-page :deep(.el-form) { max-width: 800px; }
.followup-create-note { max-width: 800px; margin-bottom: 16px; }
.followup-task-page footer { max-width: 800px; display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 8px; }
@media (max-width: 767px) { .followup-task-page { padding: 12px; } .followup-task-page :deep(.el-form-item) { display: block; } .followup-task-page :deep(.el-form-item__label) { width: auto !important; justify-content: flex-start; } .followup-task-page :deep(.el-form-item__content) { margin-left: 0 !important; } }
</style>
