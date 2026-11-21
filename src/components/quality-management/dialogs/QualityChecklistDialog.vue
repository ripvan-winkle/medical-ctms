<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { computed, ref, watch } from 'vue'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
const props = defineProps({ modelValue: Boolean, available: Boolean, record: Object, sopTemplates: { type: Array, default: () => [] } })
const emit = defineEmits(['update:modelValue','save'])
const templateId = ref('')
const rows = ref([])
const { markBaseline, close } = useFormLeaveGuard(() => ({ templateId: templateId.value, rows: rows.value }), () => props.modelValue, () => {})
defineExpose({ markBaseline })
const template = computed(() => props.sopTemplates.find(x => x.id === templateId.value))
const summary = computed(() => ({
  total: rows.value.length,
  pass: rows.value.filter(x=>x.result==='符合').length,
  fail: rows.value.filter(x=>x.result==='不符合').length,
  na: rows.value.filter(x=>x.result==='不适用').length,
  pending: rows.value.filter(x=>!x.result || x.result==='未核查').length
}))
watch(() => props.modelValue, visible => { if (visible) { templateId.value = props.record?.sopTemplateId || props.sopTemplates[0]?.id || ''; loadRows(); markBaseline() } }, { immediate: true })
function changeTemplate(value) { if (value === templateId.value) return; close(() => { templateId.value = value; loadRows() }) }
function loadRows(){
  const existing = props.record?.checklistResults || []
  if (existing.length && props.record?.sopTemplateId === templateId.value) rows.value = existing.map(x=>({...x}))
  else rows.value = (template.value?.items || []).map(x=>({...x,result:'未核查',remark:''}))
}
function markAllPass(){ rows.value = rows.value.map(x=>({...x,result:'符合'})) }
function submit(){ if (!props.available || !template.value) return; emit('save',{sopTemplateId:templateId.value,checklistResults:rows.value.map(x=>({...x}))}) }
function resultType(v){return v==='符合'?'success':v==='不符合'?'danger':v==='不适用'?'info':'warning'}
</script>
<template>
  <PageFrame kind="workspace" class="quality-checklist-page">
    <PageHeader title="执行 SOP Checklist"><template #back><PageBackButton @click="emit('update:modelValue', false)">返回质控任务</PageBackButton></template></PageHeader>
    <template v-if="available && record">
    <div v-if="record" class="compact-summary"><div><span>质控编号</span><b>{{record.taskNo}}</b></div><div><span>核查阶段</span><b>{{record.checkStage}}</b></div></div>
    <div class="checklist-toolbar">
      <el-select :model-value="templateId" @update:model-value="changeTemplate" style="width:440px;max-width:100%" placeholder="选择SOP模板"><el-option v-for="item in sopTemplates" :key="item.id" :label="`${item.code} · ${item.name} · ${item.version}`" :value="item.id" /></el-select>
      <el-tag effect="plain">{{template?.version || '-'}}</el-tag>
      <span>共 {{summary.total}} 项</span><span>符合 {{summary.pass}}</span><span>不符合 {{summary.fail}}<em v-if="summary.fail" style="font-style:normal;color:#e6a23c">（保存后补充未登记的问题）</em></span><span>不适用 {{summary.na}}</span><span>未核查 {{summary.pending}}</span>
      <el-button @click="markAllPass">全部标记符合</el-button>
    </div>
    <TableScrollRegion label="质控检查清单">
    <el-table data-ctms-table-id="99ec2422-1" :data="rows" border size="small">
      <el-table-column type="index" label="序号" width="58" align="center" />
      <el-table-column prop="category" label="分类" width="110" />
      <el-table-column prop="item" label="SOP核查项" min-width="330" />
      <el-table-column label="必查" width="70" align="center"><template #default="s">{{s.row.required?'是':'否'}}</template></el-table-column>
      <el-table-column label="核查结果" width="145"><template #default="s"><el-select v-model="s.row.result" size="small"><el-option v-for="item in ['未核查','符合','不符合','不适用']" :key="item" :label="item" :value="item"><el-tag :type="resultType(item)" effect="plain" size="small">{{item}}</el-tag></el-option></el-select></template></el-table-column>
      <el-table-column label="备注/证据" min-width="230"><template #default="s"><el-input v-model="s.row.remark" size="small" placeholder="核查说明、证据或问题线索" /></template></el-table-column>
    </el-table>
    </TableScrollRegion>
    </template>
    <div class="quality-checklist-actions"><el-button @click="emit('update:modelValue',false)">返回</el-button><el-button v-if="available && record" type="primary" @click="submit">保存 Checklist</el-button></div>
    <el-empty v-if="!available || !record" description="质控任务不存在、项目无法确认或无权访问" />
  </PageFrame>
</template>

<style scoped>
.quality-checklist-page { height: 100%; min-height: 0; overflow: auto; background: var(--ctms-page-bg); }
.quality-checklist-actions { display: flex; gap: 8px; margin-top: 20px; }
.checklist-toolbar { flex-wrap: wrap; }
</style>
