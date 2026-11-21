<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { drugInventoryRows } from '../../../data/drugManagement.js'
import { inventoryForScope, inventoryBatchForScope } from '../../../utils/drugScope.js'
import { useDrugOperationDraft } from '../../../composables/useDrugOperationDraft.js'

/** 可操作药品：列出所有批次，弹窗里可改（列表页的药品列只是筛选入口） */
const drugOptions = computed(() => inventoryForScope(drugInventoryRows, props.projectNo).map(r => ({
  value: r.id,
  label: `${r.projectNo || '项目未标注'} · ${r.drug} ${r.spec || ''} · ${r.batch}（可用 ${r.availableQty}${r.codes ? ' · 有编码' : ''}）`,
  row: r
})))
const pickedKey = ref('')

import { ISOLATE_REASONS, groupReasons } from '../../../data/drugReasons.js'
const props=defineProps({modelValue:Boolean,drug:{type:Object,default:null},projectNo:{type:String,default:null},available:{type:Boolean,default:true}});const emit=defineEmits(['update:modelValue','save'])
const picked = computed(() => inventoryBatchForScope(drugInventoryRows, props.projectNo, pickedKey.value))
watch(() => props.modelValue, v => { if (v) pickedKey.value = props.drug ? props.drug.id : (drugOptions.value[0]?.value ?? null) }, { immediate: true })

/** 是否「有编码」批次：存在 codes 数组才逐条追踪药品编号 */
const hasCodes = computed(() => Array.isArray(picked.value?.codes))
/** 在库编码（隔离从可用库存中取） */
const availableCodes = computed(() => {
  if (!hasCodes.value || !picked.value) return []
  return picked.value.codes.filter(c => c.status === '在库').map(c => c.code)
})
const codeMode = ref('auto')
const selectedCodes = ref([])

const locationOptions=['隔离区-Q01','隔离区-Q02','隔离区-Q03','冷藏柜-C01','冷藏柜-C02','GCP药房-A06']
const form=reactive({qty:1,tag:'待确认',reason:'',location:''})
const reasonGroups = groupReasons(ISOLATE_REASONS)
const reasonHint = computed(() => (ISOLATE_REASONS.find(r => r.value === form.reason) || {}).hint || '')
const reasonIsAuto = computed(() => !!(ISOLATE_REASONS.find(r => r.value === form.reason) || {}).auto)
watch(()=>props.modelValue,v=>{if(v)Object.assign(form,{qty:1,tag:'待确认',reason:'',location:''});codeMode.value='auto';selectedCodes.value=v && hasCodes.value ? availableCodes.value.slice(0, form.qty) : []}, { immediate: true })
// 数量 / 批次 / 编码方式变化：自动模式自动同步所选编码
watch(() => form.qty, q => { if (hasCodes.value && codeMode.value === 'auto') selectedCodes.value = availableCodes.value.slice(0, q) })
watch(() => pickedKey.value, () => { selectedCodes.value = hasCodes.value && codeMode.value === 'auto' ? availableCodes.value.slice(0, form.qty) : [] })
watch(() => codeMode.value, m => { if (hasCodes.value && m === 'auto') selectedCodes.value = availableCodes.value.slice(0, form.qty) })

const { close, allowed, submit } = useDrugOperationDraft(props, emit, form, pickedKey, codeMode, selectedCodes)

function save(){
  if (!allowed.value) return ElMessage.warning('项目、角色或批次已变化，请恢复原上下文')
  if (!picked.value) { ElMessage.warning('请选择当前范围内的药品批次'); return }
  if (!Number.isInteger(form.qty) || form.qty <= 0 || form.qty > (picked.value.availableQty || 0)) return ElMessage.warning('隔离数量必须为不超过可用库存的正整数')
  if (!form.location || !form.reason) return ElMessage.warning('请选择隔离位置和原因')
  if(hasCodes.value){
    if(codeMode.value==='auto') selectedCodes.value = availableCodes.value.slice(0, form.qty)
    if(selectedCodes.value.length !== form.qty){
      ElMessage.warning(`请为 ${form.qty} 件药品指定 ${form.qty} 个编码（当前已选 ${selectedCodes.value.length} 个）`);return
    }
    const bad = selectedCodes.value.filter(c => !availableCodes.value.includes(c))
    if(bad.length){ElMessage.warning(`编码 ${bad.join('、')} 不可隔离（非在库）`);return}
    submit({...form, batch: picked.value.batch, batchId: picked.value.id, codes: [...selectedCodes.value]})
  } else {
    submit({...form, batch: picked.value.batch, batchId: picked.value.id, codes: null})
  }
}
</script>
<template><PageFrame kind="workspace" class="drug-operation-page"><PageHeader title="药品隔离"><template #back><PageBackButton @click="close()">返回列表</PageBackButton></template></PageHeader><el-alert v-if="!allowed" title="项目、角色或批次已变化，草稿已保留" type="warning" :closable="false"/><div v-show="allowed"><div class="drug-pick">
  <span class="drug-pick-label">操作药品</span>
  <el-select v-model="pickedKey" filterable size="small" style="width:100%" placeholder="选择要操作的药品批次">
    <el-option v-for="o in drugOptions" :key="o.value" :label="o.label" :value="o.value" />
  </el-select>
</div><p v-if="picked" class="operation-context">所属项目：{{ picked.projectNo || '未标注' }}<span v-if="picked.projectName"> · {{ picked.projectName }}</span></p><p class="operation-context">本次为模拟登记，隔离记录和库存变化仅在当前会话保留。</p><el-form label-width="88px"><el-form-item label="隔离数量" required><el-input-number v-model="form.qty" :min="1" :max="picked?.availableQty || 1" /></el-form-item>

  <el-alert v-if="hasCodes" type="primary" :closable="false" show-icon class="issue-code-tip">
    <template #title>
      <span>该批次为 <b>有编码药品</b>，隔离需逐支/逐盒指定「药品编号」（在库可选 {{ availableCodes.length }} 个）</span>
    </template>
  </el-alert>
  <el-form-item v-if="hasCodes" label="编码方式">
    <el-radio-group v-model="codeMode">
      <el-radio-button value="auto">按数量自动分配</el-radio-button>
      <el-radio-button value="manual">手动指定编码</el-radio-button>
    </el-radio-group>
  </el-form-item>
  <el-form-item v-if="hasCodes" label="药品编号" required>
    <div v-if="codeMode==='auto'" class="code-auto">
      <div class="code-auto-tags">
        <el-tag v-for="c in selectedCodes" :key="c" size="small" type="danger" effect="plain" class="code-tag">{{ c }}</el-tag>
        <span v-if="!selectedCodes.length" class="df-dash">点击右侧「重新分配」生成</span>
      </div>
      <el-button size="small" @click="selectedCodes = availableCodes.slice(0, form.qty)">重新分配（取前 {{ form.qty }} 个）</el-button>
    </div>
    <el-select
      v-else
      v-model="selectedCodes"
      multiple
      filterable
      collapse-tags
      collapse-tags-tooltip
      :multiple-limit="form.qty"
      placeholder="选择隔离的药品编号（上限与数量一致）"
      style="width:100%"
    >
      <el-option v-for="c in availableCodes" :key="c" :label="c" :value="c" />
    </el-select>
    <div class="code-hint">已选 <b>{{ selectedCodes.length }}</b> / 需 {{ form.qty }} 个</div>
  </el-form-item>

  <el-form-item label="库存位置" required><el-select v-model="form.location" placeholder="请选择隔离存放位置" style="width:100%"><el-option v-for="o in locationOptions" :key="o" :label="o" :value="o" /></el-select></el-form-item><el-form-item label="隔离标签"><el-input v-model="form.tag" /></el-form-item><el-form-item label="隔离原因" required>
  <el-select v-model="form.reason" filterable placeholder="选择隔离原因" style="width:100%">
    <el-option-group v-for="g in reasonGroups" :key="g.label" :label="g.label">
      <el-option v-for="r in g.items" :key="r.value" :label="r.value" :value="r.value" />
    </el-option-group>
  </el-select>
  <div v-if="reasonHint" class="reason-hint" style="margin-top:6px;font-size:12px;color:var(--ctms-text-2);line-height:1.6">
    <el-tag size="small" :type="reasonIsAuto ? 'success' : 'warning'" effect="plain">{{ reasonIsAuto ? '系统可判定' : '需人工判断' }}</el-tag>
    {{ reasonHint }}
  </div>
</el-form-item></el-form></div><footer class="drug-operation-actions"><el-button @click="close()">取消</el-button><el-button type="danger" :disabled="!allowed" @click="save">确认隔离</el-button></footer></PageFrame></template>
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
