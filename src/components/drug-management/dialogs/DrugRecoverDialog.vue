<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { drugInventoryRows } from '../../../data/drugManagement.js'
import { inventoryForScope, inventoryBatchForScope } from '../../../utils/drugScope.js'
import { useDrugOperationDraft } from '../../../composables/useDrugOperationDraft.js'
import { subjectRows } from '../../../data/subjectManagement.js'

/** 可操作药品：列出所有批次，弹窗里可改（列表页的药品列只是筛选入口） */
const drugOptions = computed(() => inventoryForScope(drugInventoryRows, props.projectNo).map(r => ({
  value: r.id,
  label: `${r.projectNo || '项目未标注'} · ${r.drug} ${r.spec || ''} · ${r.batch}（可用 ${r.availableQty}${r.codes ? ' · 有编码' : ''}）`,
  row: r
})))
const subjectOptions = computed(() => subjectRows.filter(x => x.projectNo === picked.value?.projectNo).map(x => ({ value: x.screenNo, label: `${x.screenNo} ${x.name || ''}`.trim() })))
const pickedKey = ref('')

const props=defineProps({modelValue:Boolean,drug:{type:Object,default:null},projectNo:{type:String,default:null},available:{type:Boolean,default:true}}); const emit=defineEmits(['update:modelValue','save'])
const picked = computed(() => inventoryBatchForScope(drugInventoryRows, props.projectNo, pickedKey.value))
let lastSelectedProject = null
watch(() => props.modelValue, v => { if (v) { lastSelectedProject = props.drug?.projectNo ?? null; pickedKey.value = props.drug ? props.drug.id : (drugOptions.value[0]?.value ?? null) } }, { immediate: true })

/** 是否「有编码」批次：存在 codes 数组才逐条追踪药品编号 */
const hasCodes = computed(() => Array.isArray(picked.value?.codes))
/** 该受试者已发放、可回收的编码（剩余药品回到药房） */
const recoverableCodes = computed(() => {
  if (!hasCodes.value || !picked.value || !form.screenNo) return []
  return picked.value.codes
    .filter(c => c.status === '已发放' && c.dispensedTo === form.screenNo)
    .map(c => c.code)
})
const codeMode = ref('auto')
const selectedCodes = ref([])

const form=reactive({screenNo:'',drugQty:0,emptyQty:0,exempt:false,remark:''})
watch(()=>props.modelValue,v=>{if(v)Object.assign(form,{screenNo:'',drugQty:0,emptyQty:0,exempt:false,remark:''});codeMode.value='auto';selectedCodes.value=[]}, { immediate: true })
watch(pickedKey, key => {
  const next = inventoryBatchForScope(drugInventoryRows, props.projectNo, key)
  if (next && lastSelectedProject !== null && next.projectNo !== lastSelectedProject) form.screenNo = ''
  if (next) lastSelectedProject = next.projectNo
})
// 自动取回始终针对当前受试者；手动选择在切换受试者或批次时清空。
watch(() => form.drugQty, q => { if (hasCodes.value && !form.exempt && codeMode.value === 'auto') selectedCodes.value = recoverableCodes.value.slice(0, q) })
watch([pickedKey, () => form.screenNo], () => { selectedCodes.value = hasCodes.value && !form.exempt && codeMode.value === 'auto' ? recoverableCodes.value.slice(0, form.drugQty) : [] })
watch(() => form.exempt, exempt => { if (codeMode.value === 'auto') selectedCodes.value = !exempt && hasCodes.value ? recoverableCodes.value.slice(0, form.drugQty) : [] })
watch(() => codeMode.value, m => { if (hasCodes.value && !form.exempt && m === 'auto') selectedCodes.value = recoverableCodes.value.slice(0, form.drugQty) })

const { close, allowed, submit } = useDrugOperationDraft(props, emit, form, pickedKey, codeMode, selectedCodes)

function save(){
  if (!allowed.value) return ElMessage.warning('项目、角色或批次已变化，请恢复原上下文')
  if (!picked.value) { ElMessage.warning('请选择当前范围内的药品批次'); return }
  if(subjectOptions.value.filter(s => s.value === form.screenNo).length !== 1){ElMessage.warning('当前项目的筛选号不存在或不唯一');return}
  if(form.exempt){submit({...form, drugQty: 0, emptyQty: 0, batch: picked.value.batch, batchId: picked.value.id, codes: null});return}
  if(form.drugQty+form.emptyQty<=0){ElMessage.warning('请填写剩余药品或空包装数量');return}
  if(hasCodes.value && form.drugQty>0){
    if(codeMode.value==='auto') selectedCodes.value = recoverableCodes.value.slice(0, form.drugQty)
    if(selectedCodes.value.length !== form.drugQty){
      ElMessage.warning(`请为 ${form.drugQty} 件剩余药品指定 ${form.drugQty} 个编码（当前已选 ${selectedCodes.value.length} 个）`);return
    }
    const bad = selectedCodes.value.filter(c => !recoverableCodes.value.includes(c))
    if(bad.length){ElMessage.warning(`编码 ${bad.join('、')} 不可回收（非该受试者已发放）`);return}
    submit({...form, batch: picked.value.batch, batchId: picked.value.id, codes: [...selectedCodes.value]})
  } else {
    submit({...form, batch: picked.value.batch, batchId: picked.value.id, codes: null})
  }
}
</script>
<template><PageFrame kind="workspace" class="drug-operation-page"><PageHeader title="药品回收"><template #back><PageBackButton @click="close()">返回列表</PageBackButton></template></PageHeader><el-alert v-if="!allowed" title="项目、角色或批次已变化，草稿已保留" type="warning" :closable="false"/><div v-show="allowed"><div class="drug-pick">
  <span class="drug-pick-label">操作药品</span>
  <el-select v-model="pickedKey" filterable size="small" style="width:100%" placeholder="选择要操作的药品批次">
    <el-option v-for="o in drugOptions" :key="o.value" :label="o.label" :value="o.value" />
  </el-select>
</div><p v-if="picked" class="operation-context">所属项目：{{ picked.projectNo || '未标注' }}<span v-if="picked.projectName"> · {{ picked.projectName }}</span></p><p class="operation-context">本次为模拟登记，回收记录和库存变化仅在当前会话保留。</p><el-form label-width="100px"><el-form-item label="筛选号" required>
      <el-select v-model="form.screenNo" filterable placeholder="选择受试者" style="width:100%">
        <el-option v-for="o in subjectOptions" :key="o.value" :label="o.label" :value="o.value" />
      </el-select>
    </el-form-item><el-form-item label="剩余药品"><el-input-number v-model="form.drugQty" :min="0" /></el-form-item><el-form-item label="空包装"><el-input-number v-model="form.emptyQty" :min="0" /></el-form-item><el-form-item label="免回收"><el-checkbox v-model="form.exempt">该次发放按方案免回收</el-checkbox></el-form-item>

  <el-alert v-if="hasCodes && !form.exempt && form.drugQty>0" type="primary" :closable="false" show-icon class="issue-code-tip">
    <template #title>
      <span>该批次为 <b>有编码药品</b>，回收的剩余药品需逐支/逐盒指定「药品编号」；空包装不涉及编码（当前参与者可回收 {{ recoverableCodes.length }} 个）</span>
    </template>
  </el-alert>
  <template v-if="hasCodes && !form.exempt && form.drugQty>0">
    <el-form-item label="编码方式">
      <el-radio-group v-model="codeMode">
        <el-radio-button value="auto">按数量自动取回</el-radio-button>
        <el-radio-button value="manual">手动指定编码</el-radio-button>
      </el-radio-group>
    </el-form-item>
    <el-form-item label="药品编号" required>
      <div v-if="codeMode==='auto'" class="code-auto">
        <div class="code-auto-tags">
          <el-tag v-for="c in selectedCodes" :key="c" size="small" type="primary" effect="plain" class="code-tag">{{ c }}</el-tag>
          <span v-if="!selectedCodes.length" class="df-dash">点击右侧「重新取回」生成</span>
        </div>
        <el-button size="small" @click="selectedCodes = recoverableCodes.slice(0, form.drugQty)">重新取回（前 {{ form.drugQty }} 个）</el-button>
      </div>
      <el-select
        v-else
        v-model="selectedCodes"
        multiple
        filterable
        collapse-tags
        collapse-tags-tooltip
        :multiple-limit="form.drugQty"
        placeholder="选择回收的药品编号（上限与剩余药品数一致）"
        style="width:100%"
      >
        <el-option v-for="c in recoverableCodes" :key="c" :label="c" :value="c" />
      </el-select>
      <div class="code-hint">已选 <b>{{ selectedCodes.length }}</b> / 需 {{ form.drugQty }} 个</div>
    </el-form-item>
  </template>

  <el-form-item label="备注"><el-input v-model="form.remark" type="textarea" :rows="2" /></el-form-item></el-form></div><footer class="drug-operation-actions"><el-button @click="close()">取消</el-button><el-button type="primary" :disabled="!allowed" @click="save">确认回收</el-button></footer></PageFrame></template>
<style scoped>
.issue-code-tip { margin: 4px 0 10px; }
.operation-context { margin: 8px 0; color: var(--ctms-text-2); font-size: 12px; line-height: 1.5; }
.code-auto { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.code-auto-tags { flex: 1; min-width: 200px; display: flex; flex-wrap: wrap; gap: 4px; }
.code-tag { margin: 0; }
.code-hint { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); margin-top: 4px; }
.code-hint b { color: #0066f2; }
.df-dash { color: var(--ctms-text-4); font-size: 12px; }
</style>
