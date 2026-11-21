<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
/**
 * 隔离药品处置
 *
 * 三种方式：
 *   · 退回申办方 —— 扣隔离量，写一条退回记录
 *   · 特殊药品销毁 —— 扣隔离量，写一条销毁记录
 *   · 解除隔离 —— 隔离量转回可用量（质检合格）
 *
 * 退回 / 销毁必须有申办方书面确认编号（GCP 第四十七条：销毁须经申办方书面同意）。
 *
 * 有编码批次：处置须逐支/逐盒指定「已隔离」的药品编号，便于全程追溯。
 */
import { computed, reactive, watch, ref, nextTick } from 'vue'
import { ElMessage } from 'element-plus'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'

const props = defineProps({ modelValue: Boolean, drug: { type: Object, default: null }, projectNo: { type: String, default: null }, available: { type: Boolean, default: true } })
const emit = defineEmits(['update:modelValue', 'save'])

const form = reactive({ type: '退回申办方', qty: 1, referenceNo: '', reason: '' })

/** 是否「有编码」批次 */
const hasCodes = computed(() => Array.isArray(props.drug?.codes))
/** 已隔离的编码（处置从中选择） */
const isolatedCodes = computed(() => {
  if (!hasCodes.value || !props.drug) return []
  return props.drug.codes.filter(c => c.status === '已隔离').map(c => c.code)
})
const codeMode = ref('auto')
const selectedCodes = ref([])
const { role } = useRoleManagement()
const opened = ref(null)
const { markBaseline } = useFormLeaveGuard(() => ({ form, codeMode: codeMode.value, selectedCodes: selectedCodes.value }), () => props.modelValue, () => {})
const allowed = computed(() => props.available && !!opened.value && opened.value.projectNo === props.projectNo && opened.value.role === role.value)

watch(() => props.modelValue, visible => {
  if (!visible) return
  Object.assign(form, {
    type: '退回申办方',
    qty: props.drug?.isolatedQty || 1,
    referenceNo: '',
    reason: ''
  })
  codeMode.value = 'auto'
  selectedCodes.value = []
  opened.value = { projectNo: props.projectNo, role: role.value }
  nextTick(() => { if (props.modelValue) markBaseline() })
}, { immediate: true })
// 数量 / 处置方式变化：自动模式自动同步所选编码（始终从「已隔离」编码取）
watch(() => form.qty, q => { if (hasCodes.value && codeMode.value === 'auto') selectedCodes.value = isolatedCodes.value.slice(0, q) })
watch(() => codeMode.value, m => { if (hasCodes.value && m === 'auto') selectedCodes.value = isolatedCodes.value.slice(0, form.qty) })

const max = computed(() => Math.max(0, Number(props.drug?.isolatedQty) || 0))

function save() {
  if (!allowed.value) return ElMessage.warning('项目或角色已变化，请重新打开处置页面')
  if (!max.value) return ElMessage.warning('当前批次没有可处置的隔离数量')
  if (form.qty <= 0 || form.qty > max.value) return ElMessage.warning(`处置数量须在 1 ~ ${max.value} 之间`)
  if (form.type !== '解除隔离' && !form.referenceNo.trim()) return ElMessage.warning('退回 / 销毁须填写申办方书面确认编号')
  if (!form.reason.trim()) return ElMessage.warning('请填写处置说明')
  if (hasCodes.value) {
    if (codeMode.value === 'auto') selectedCodes.value = isolatedCodes.value.slice(0, form.qty)
    if (selectedCodes.value.length !== form.qty) return ElMessage.warning(`请为 ${form.qty} 件隔离药品指定 ${form.qty} 个编码（当前已选 ${selectedCodes.value.length} 个）`)
    const bad = selectedCodes.value.filter(c => !isolatedCodes.value.includes(c))
    if (bad.length) return ElMessage.warning(`编码 ${bad.join('、')} 不可处置（非隔离状态）`)
  }
  emit('save', { ...form, codes: hasCodes.value ? [...selectedCodes.value] : undefined }, saved => { if (saved) markBaseline() })
}
</script>

<template>
  <PageFrame kind="workspace" class="drug-operation-page">
    <PageHeader title="隔离药品处置"><template #back><PageBackButton @click="emit('update:modelValue', false)">返回列表</PageBackButton></template></PageHeader>
    <el-alert v-if="!allowed" title="项目、角色或批次已变化，草稿已保留" type="warning" :closable="false" />
    <div v-show="allowed">
    <div v-if="drug" class="compact-summary">
      <div><span>药品</span><b>{{ drug.drug }} {{ drug.spec }}</b></div>
      <div><span>批号</span><b>{{ drug.batch }}</b></div>
      <div><span>隔离数量</span><b>{{ drug.isolatedQty }} 瓶/支</b></div>
      <div><span>库存位置</span><b>{{ drug.location }}</b></div>
    </div>

    <el-alert v-if="hasCodes" type="primary" :closable="false" show-icon class="dispose-code-tip">
      <template #title>
        <span>该批次为 <b>有编码药品</b>，处置须逐支/逐盒指定「已隔离」的药品编号（已隔离可选 {{ isolatedCodes.length }} 个）</span>
      </template>
    </el-alert>

    <el-form label-width="120px">
      <el-form-item label="处置方式" required>
        <el-radio-group v-model="form.type">
          <el-radio value="退回申办方">退回申办方</el-radio>
          <el-radio value="特殊药品销毁">特殊药品销毁</el-radio>
          <el-radio value="解除隔离">解除隔离（恢复可用）</el-radio>
        </el-radio-group>
      </el-form-item>
      <el-form-item label="处置数量" required>
        <el-input-number v-model="form.qty" :min="1" :max="Math.max(1, max)" :disabled="!max" />
        <span class="dispose-tip">本次最多可处置 {{ max }} 瓶/支</span>
      </el-form-item>

      <el-form-item v-if="hasCodes" label="编码方式">
        <el-radio-group v-model="codeMode">
          <el-radio-button value="auto">按数量自动取回</el-radio-button>
          <el-radio-button value="manual">手动指定编码</el-radio-button>
        </el-radio-group>
      </el-form-item>
      <el-form-item v-if="hasCodes" label="药品编号" required>
        <div v-if="codeMode === 'auto'" class="code-auto">
          <div class="code-auto-tags">
            <el-tag v-for="c in selectedCodes" :key="c" size="small" type="danger" effect="plain" class="code-tag">{{ c }}</el-tag>
            <span v-if="!selectedCodes.length" class="df-dash">点击右侧「重新取回」生成</span>
          </div>
          <el-button size="small" @click="selectedCodes = isolatedCodes.slice(0, form.qty)">重新取回（前 {{ form.qty }} 个）</el-button>
        </div>
        <el-select
          v-else
          v-model="selectedCodes"
          multiple
          filterable
          collapse-tags
          collapse-tags-tooltip
          :multiple-limit="form.qty"
          placeholder="选择处置的药品编号（上限与数量一致）"
          style="width:100%"
        >
          <el-option v-for="c in isolatedCodes" :key="c" :label="c" :value="c" />
        </el-select>
        <div class="code-hint">已选 <b>{{ selectedCodes.length }}</b> / 需 {{ form.qty }} 个</div>
      </el-form-item>

      <el-form-item v-if="form.type !== '解除隔离'" label="申办方确认编号" required>
        <el-input v-model="form.referenceNo" placeholder="如 CF-20260918-001（书面同意函编号）" />
      </el-form-item>
      <el-form-item label="处置说明" required>
        <el-input v-model="form.reason" type="textarea" :rows="3" placeholder="如 经申办方书面确认，破损药品退回统一销毁" />
      </el-form-item>
    </el-form>

    </div>
    <footer class="drug-operation-actions">
      <el-button @click="emit('update:modelValue', false)">取消</el-button>
      <el-button type="primary" :disabled="!allowed || !max" @click="save">确认处置</el-button>
    </footer>
  </PageFrame>
</template>

<style scoped>
.dispose-tip { margin-left: 10px; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-3); }
.dispose-code-tip { margin-bottom: 12px; }
.code-auto { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.code-auto-tags { flex: 1; min-width: 200px; display: flex; flex-wrap: wrap; gap: 4px; }
.code-tag { margin: 0; }
.code-hint { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); margin-top: 4px; }
.code-hint b { color: #0066f2; }
.df-dash { color: var(--ctms-text-4); font-size: 12px; }
</style>
