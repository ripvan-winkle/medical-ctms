<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { computed, reactive, ref, watch, nextTick } from 'vue'
import { ElMessage } from 'element-plus'
import { useVisitManagement } from '../../../composables/useVisitManagement.js'
import { subjectRows } from '../../../data/subjectManagement.js'
import { drugInventoryRows } from '../../../data/drugManagement.js'
import { inventoryForScope, inventoryBatchForScope } from '../../../utils/drugScope.js'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
const props = defineProps({ modelValue: Boolean, drug: { type: Object, default: null }, projectNo: { type: String, default: null }, available: { type: Boolean, default: true } })
const emit = defineEmits(['update:modelValue', 'save'])
const { visits } = useVisitManagement()
const { role } = useRoleManagement()
const openedScope = ref(null)
// 当前项目的访视计划（去重后作为下拉选项，value=访视名称）
const visitOptions = computed(() => {
  const seen = new Set()
  const list = []
  visits.value.filter(v => v.projectNo === picked.value?.projectNo).forEach(v => {
    if (seen.has(v.visitName)) return
    seen.add(v.visitName)
    list.push({ value: v.visitName, label: `${v.visitName}（${v.visitGroup}）` })
  })
  return list
})
/**
 * 受试者下拉（可搜索）
 *
 * 筛选号是唯一业务标识，姓名只作辨识用 ⇒ label = 「筛选号 · 姓名」。
 * 只列已入组的（筛选中的人还没到发药环节）；万一一条都没有，退回全部，避免下拉空着。
 */
const subjectOptions = computed(() => {
  const scopedSubjects = subjectRows.filter(s => s.projectNo === picked.value?.projectNo)
  const enrolled = scopedSubjects.filter(s => s.status === '入组' || s.status === '给药中')
  const list = enrolled.length ? enrolled : scopedSubjects
  return list.map(s => ({ value: s.screenNo, label: `${s.screenNo} · ${s.name}` }))
})

const drugOptions = computed(() => inventoryForScope(drugInventoryRows, props.projectNo).map(r => ({
  value: r.id,
  label: `${r.projectNo || '项目未标注'} · ${r.drug} ${r.spec || ''} · ${r.batch}（可用 ${r.availableQty}${r.codes ? ' · 有编码' : ''}）`,
  row: r
})))
const pickedKey = ref('')
const picked = computed(() => inventoryBatchForScope(drugInventoryRows, props.projectNo, pickedKey.value))
let lastSelectedProject = null

/** 是否「有编码」批次：存在 codes 数组才逐条追踪药品编号 */
const hasCodes = computed(() => Array.isArray(picked.value?.codes))
const availableCodes = computed(() => {
  if (!hasCodes.value) return []
  return picked.value.codes.filter(c => c.status === '在库').map(c => c.code)
})

const codeMode = ref('auto') // auto=按数量自动分配 | manual=手动指定
const selectedCodes = ref([])
const form = reactive({ screenNo: '', qty: 1, prescriptionNo: '', visit: '', remark: '' })
const { markBaseline } = useFormLeaveGuard(() => ({ form, pickedKey: pickedKey.value, codeMode: codeMode.value, selectedCodes: selectedCodes.value }), () => props.modelValue, () => {})
const contextAllowed = computed(() => props.available && openedScope.value && openedScope.value.projectNo === props.projectNo && openedScope.value.role === role.value)

function resetForm() {
  Object.assign(form, { screenNo: '', qty: 1, prescriptionNo: '', visit: '', remark: '' })
  codeMode.value = 'auto'
  selectedCodes.value = []
}
/** 自动分配：从在库编码顺序取 qty 个 */
function autoAssign() {
  selectedCodes.value = availableCodes.value.slice(0, form.qty)
}
// 数量变化 / 切换批次 / 切回自动模式：自动模式自动同步所选编码
watch(() => form.qty, q => { if (hasCodes.value && codeMode.value === 'auto') selectedCodes.value = availableCodes.value.slice(0, q) })
watch(() => pickedKey.value, nextKey => {
  const next = inventoryBatchForScope(drugInventoryRows, props.projectNo, nextKey)
  if (next && lastSelectedProject !== null && lastSelectedProject !== next.projectNo) {
    form.screenNo = ''
    form.visit = ''
  }
  if (next) lastSelectedProject = next.projectNo
  selectedCodes.value = hasCodes.value && codeMode.value === 'auto' ? availableCodes.value.slice(0, form.qty) : []
})
watch(() => codeMode.value, m => { if (hasCodes.value && m === 'auto') autoAssign() })
watch(() => props.modelValue, v => {
  if (!v) return
  openedScope.value = { projectNo: props.projectNo, role: role.value }
  lastSelectedProject = props.drug?.projectNo ?? null
  pickedKey.value = props.drug?.id ?? null
  resetForm()
  nextTick(() => { if (props.modelValue) { if (hasCodes.value) autoAssign(); markBaseline() } })
}, { immediate: true })

function save() {
  if (!contextAllowed.value) return ElMessage.warning('项目、角色或批次已变化，请恢复原上下文')
  if (!form.screenNo || !form.visit) { ElMessage.warning('请填写筛选号与访视'); return }
  if (!picked.value) { ElMessage.warning('请选择要发放的药品批次'); return }
  if (subjectOptions.value.filter(s => s.value === form.screenNo).length !== 1) { ElMessage.warning('当前药品所属项目的筛选号不存在或不唯一'); return }
  if (!visitOptions.value.some(v => v.value === form.visit)) { ElMessage.warning('所选访视已不存在，请重新选择'); return }
  if (!Number.isInteger(form.qty) || form.qty <= 0 || form.qty > (picked.value.availableQty || 0)) { ElMessage.warning('发放数量超出可用库存'); return }
  if (hasCodes.value) {
    if (codeMode.value === 'auto') autoAssign()
    if (selectedCodes.value.length !== form.qty) {
      ElMessage.warning(`请为 ${form.qty} 件药品指定 ${form.qty} 个编码（当前已选 ${selectedCodes.value.length} 个）`)
      return
    }
    const bad = selectedCodes.value.filter(c => !availableCodes.value.includes(c))
    if (bad.length) { ElMessage.warning(`编码 ${bad.join('、')} 不可发放（非在库）`); return }
    emit('save', { ...form, batch: picked.value.batch, batchId: picked.value.id, codes: [...selectedCodes.value] }, saved => { if (saved) markBaseline() })
  } else {
    emit('save', { ...form, batch: picked.value.batch, batchId: picked.value.id, codes: null }, saved => { if (saved) markBaseline() })
  }
}
</script>
<template>
  <PageFrame kind="workspace" class="drug-issue-page">
    <PageHeader title="药品发放"><template #back><PageBackButton @click="$emit('update:modelValue', false)">返回列表</PageBackButton></template></PageHeader>
    <el-alert v-if="!contextAllowed" title="项目、角色或批次已变化，草稿已保留" type="warning" :closable="false" />
    <div v-show="contextAllowed">
    <div class="drug-pick">
      <span class="drug-pick-label">发放药品</span>
      <el-select v-model="pickedKey" filterable size="small" style="width:100%" placeholder="选择要发放的药品批次">
        <el-option v-for="o in drugOptions" :key="o.value" :label="o.label" :value="o.value" />
      </el-select>
    </div>
    <p v-if="picked" class="issue-project">所属项目：{{ picked.projectNo || '未标注' }}<span v-if="picked.projectName"> · {{ picked.projectName }}</span></p>
    <p class="issue-project">本次为模拟登记，发放记录和库存变化仅在当前会话保留。</p>

    <!-- 编码类型提示：有编码必须逐条关联药品编号；无编码按数量发放 -->
    <el-alert
      v-if="picked"
      :type="hasCodes ? 'primary' : 'info'"
      :closable="false"
      show-icon
      class="issue-code-tip"
    >
      <template #title>
        <span v-if="hasCodes">该批次为 <b>有编码药品</b>，发放需逐支/逐盒指定「药品编号」，便于全程追溯（在库编码 {{ availableCodes.length }} 个）</span>
        <span v-else>该批次为 <b>无编码药品</b>，按数量发放</span>
      </template>
    </el-alert>

    <el-form label-width="96px" class="issue-form">
      <el-form-item label="筛选号" required>
        <el-select v-model="form.screenNo" filterable clearable placeholder="输入筛选号或姓名搜索" style="width:100%">
          <el-option v-for="o in subjectOptions" :key="o.value" :label="o.label" :value="o.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="访视" required>
        <el-select v-model="form.visit" filterable placeholder="请选择访视" style="width:100%">
          <el-option v-for="o in visitOptions" :key="o.value" :label="o.label" :value="o.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="发放数量" required>
        <el-input-number v-model="form.qty" :min="1" :max="picked?.availableQty || 1" />
      </el-form-item>

      <!-- 有编码：编码指定区 -->
      <template v-if="hasCodes">
        <el-form-item label="编码方式">
          <el-radio-group v-model="codeMode">
            <el-radio-button value="auto">按数量自动分配</el-radio-button>
            <el-radio-button value="manual">手动指定编码</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="药品编号" required>
          <div v-if="codeMode === 'auto'" class="code-auto">
            <div class="code-auto-tags">
              <el-tag v-for="c in selectedCodes" :key="c" size="small" type="primary" effect="plain" class="code-tag">{{ c }}</el-tag>
              <span v-if="!selectedCodes.length" class="df-dash">点击右侧「重新分配」生成</span>
            </div>
            <el-button size="small" @click="autoAssign">重新分配（取前 {{ form.qty }} 个在库编码）</el-button>
          </div>
          <el-select
            v-else
            v-model="selectedCodes"
            multiple
            filterable
            collapse-tags
            collapse-tags-tooltip
            :multiple-limit="form.qty"
            placeholder="选择要发放的药品编号（上限与数量一致）"
            style="width:100%"
          >
            <el-option v-for="c in availableCodes" :key="c" :label="c" :value="c" />
          </el-select>
          <div class="code-hint">已选 <b>{{ selectedCodes.length }}</b> / 需 {{ form.qty }} 个</div>
        </el-form-item>
      </template>

      <el-form-item label="HIS处方号">
        <el-input v-model="form.prescriptionNo" placeholder="电子开药/处方关联编号" />
      </el-form-item>
      <el-form-item label="备注">
        <el-input v-model="form.remark" type="textarea" :rows="2" />
      </el-form-item>
    </el-form>

    </div>
    <footer class="drug-issue-actions">
      <el-button @click="$emit('update:modelValue', false)">取消</el-button>
      <el-button type="primary" :disabled="!contextAllowed" @click="save">确认发放</el-button>
    </footer>
  </PageFrame>
</template>

<style scoped>
.drug-issue-page { min-width: 0; height: 100%; overflow: auto; background: var(--ctms-page-bg); }
.drug-issue-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 16px; }
@media (max-width: 767px) { .issue-form :deep(.el-form-item) { display: block; } .issue-form :deep(.el-form-item__label) { width: auto !important; justify-content: flex-start; } .issue-form :deep(.el-form-item__content) { margin-left: 0 !important; } }
.issue-code-tip { margin: 4px 0 10px; }
.issue-project { margin: 8px 0; color: var(--ctms-text-2); font-size: 12px; line-height: 1.5; }
.issue-form { margin-top: 4px; }
.code-auto { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.code-auto-tags { flex: 1; min-width: 200px; display: flex; flex-wrap: wrap; gap: 4px; }
.code-tag { margin: 0; }
.code-hint { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); margin-top: 4px; }
.code-hint b { color: #0066f2; }
.df-dash { color: var(--ctms-text-4); font-size: 12px; }
</style>
