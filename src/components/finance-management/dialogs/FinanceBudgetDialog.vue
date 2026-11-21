<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
/**
 * 经费预算与税费
 *
 * 依据《GCP 运行指南》第二章（七）临床试验合同 2. 经费标准与报价：
 *   F 经费合计（不含税）= 研究者经费 + 机构管理费
 *   E 总经费（含税）    = 研究者经费 + 机构管理费 + 税费
 *   增值税 3%：E×3/103      附加税 12%：增值税×12% = E×9/2575
 *   简化：E = F × 2575/2491
 *
 * 合同中必须插入医院《经费预算表》，**不允许增加、删除、修改预算科目名称**。
 */
import { computed, ref, watch } from 'vue'
import { ElMessageBox } from 'element-plus'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
import { Money, Coin, InfoFilled } from '@element-plus/icons-vue'
import {
  RESEARCHER_SUBJECTS,
  INSTITUTION_SUBJECTS,
  calcBudget,
  calcFromGross,
  suggestManageFee,
  money
} from '../../../data/financeBudget.js'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  /** 可选：带入合同金额（含税） */
  contractAmount: { type: Number, default: 0 }
})
const emit = defineEmits(['update:modelValue'])

const mode = ref('net')            // net=按不含税推算含税；gross=按含税反推
const researcher = ref(0)
const institution = ref(0)
const grossInput = ref(0)
const { markBaseline } = useFormLeaveGuard(
  () => ({ mode: mode.value, researcher: researcher.value, institution: institution.value, grossInput: grossInput.value }),
  () => props.modelValue,
  () => {},
  () => ElMessageBox.confirm('试算数值不会保存，离开后将丢失。', '确认离开', { closeOnHashChange: false, type: 'warning', confirmButtonText: '离开', cancelButtonText: '继续试算' })
)

/** 项目管理费参考值：研究者经费（除试验参与者补偿）总和的 15% */
const manageSuggest = computed(() => suggestManageFee(researcher.value, 0))

/** 按「不含税」口径的全表 */
const byNet = computed(() => calcBudget(researcher.value, institution.value))
/** 按「含税」口径反推 */
const byGross = computed(() => calcFromGross(grossInput.value))

const result = computed(() => (mode.value === 'net' ? byNet.value : byGross.value))

watch(() => props.modelValue, v => {
  if (!v) return
  if (props.contractAmount) {
    mode.value = 'gross'
    grossInput.value = props.contractAmount
  } else {
    mode.value = 'net'
  }
  markBaseline()
}, { immediate: true })

function applyManageSuggest() {
  institution.value = manageSuggest.value
}
function applyContract() {
  if (!props.contractAmount) return
  mode.value = 'gross'
  grossInput.value = props.contractAmount
}
</script>

<template>
  <PageFrame kind="workspace" class="finance-budget-page">
    <PageHeader title="经费预算与税费"><template #back><PageBackButton @click="emit('update:modelValue', false)">返回合同列表</PageBackButton></template></PageHeader>
    <el-alert type="info" :closable="false" show-icon class="fb-alert">
      <template #title>合同必须插入医院《经费预算表》</template>
      <span>预算科目名称<b>不允许增加、删除、修改</b>；税费按增值税 3% + 附加税 12% 计算，总经费 <b>E = F × 2575/2491</b>（F 为不含税经费合计）。</span>
    </el-alert>

    <div class="fb-cols">
      <div class="fb-col">
        <div class="fb-col-head"><el-icon><Coin /></el-icon><strong>研究者经费</strong><span>{{ RESEARCHER_SUBJECTS.length }} 项</span></div>
        <div class="fb-row fb-row-head"><span>预算科目</span><span>收费标准与说明</span></div>
        <div v-for="s in RESEARCHER_SUBJECTS" :key="s.key" class="fb-row">
          <span class="fb-name">{{ s.name }}</span>
          <span class="fb-std">{{ s.standard }}<em v-if="s.note">{{ s.note }}</em></span>
        </div>
      </div>

      <div class="fb-col">
        <div class="fb-col-head"><el-icon><Money /></el-icon><strong>机构管理费</strong><span>{{ INSTITUTION_SUBJECTS.length }} 项</span></div>
        <div class="fb-row fb-row-head"><span>预算科目</span><span>收费标准与说明</span></div>
        <div v-for="s in INSTITUTION_SUBJECTS" :key="s.key" class="fb-row">
          <span class="fb-name">{{ s.name }}</span>
          <span class="fb-std">{{ s.standard }}<em v-if="s.note">{{ s.note }}</em></span>
        </div>
      </div>
    </div>

    <div class="fb-calc">
      <div class="fb-calc-head">
        <el-icon><InfoFilled /></el-icon>
        <strong>税费试算</strong>
        <el-radio-group v-model="mode" size="small">
          <el-radio-button value="net">按不含税推算</el-radio-button>
          <el-radio-button value="gross">按含税反推</el-radio-button>
        </el-radio-group>
        <span style="margin-left:auto"></span>
        <el-button v-if="contractAmount" size="small" @click="applyContract">带入合同金额</el-button>
      </div>

      <div v-if="mode === 'net'" class="fb-inputs">
        <div class="fb-field">
          <span>研究者经费（元）</span>
          <el-input-number v-model="researcher" :min="0" :step="10000" :controls="false" style="width:180px" />
        </div>
        <div class="fb-field">
          <span>机构管理费（元）</span>
          <el-input-number v-model="institution" :min="0" :step="10000" :controls="false" style="width:180px" />
          <el-button link type="primary" size="small" @click="applyManageSuggest">
            取建议值 {{ money(manageSuggest) }}
          </el-button>
        </div>
      </div>
      <div v-else class="fb-inputs">
        <div class="fb-field">
          <span>总经费 E（含税，元）</span>
          <el-input-number v-model="grossInput" :min="0" :step="10000" :controls="false" style="width:200px" />
        </div>
      </div>

      <p v-if="mode === 'net'" class="fb-estimate-note">建议值按研究者经费总额的 15% 估算；如包含试验参与者补偿，须人工扣除后核对。</p>
      <p v-else class="fb-estimate-note">含税总额无法确定研究者经费与机构管理费的分配，分项显示为“—”。</p>
      <div class="fb-result">
        <div class="fb-kv"><span>研究者经费</span><b>{{ result.researcher == null ? '—' : money(result.researcher) }}</b></div>
        <div class="fb-kv"><span>机构管理费</span><b>{{ result.institution == null ? '—' : money(result.institution) }}</b></div>
        <div class="fb-kv fb-kv-strong"><span>经费合计 F（不含税）</span><b>{{ money(result.F) }}</b></div>
        <div class="fb-kv"><span>增值税（3%）</span><b>{{ money(result.vat) }}</b></div>
        <div class="fb-kv"><span>附加税（增值税×12%）</span><b>{{ money(result.surcharge) }}</b></div>
        <div class="fb-kv"><span>税费合计</span><b>{{ money(result.tax) }}</b></div>
        <div class="fb-kv fb-kv-total"><span>总经费 E（含税）</span><b>{{ money(result.E) }}</b></div>
      </div>

      <div class="fb-formula">
        校验：E − 增值税 − 附加税 = {{ money(mode === 'net' ? result.check : result.F) }}
        （公式：增值税 = E×3/103；附加税 = 增值税×12%；E = F×2575/2491）
      </div>
    </div>

    <div class="fb-actions"><el-button @click="emit('update:modelValue', false)">返回合同列表</el-button></div>
  </PageFrame>
</template>

<style scoped>
.finance-budget-page { max-width: 1200px; margin: 0 auto; }
.finance-budget-page header p { margin: 0 0 18px; color: var(--ctms-text-2, #60656d); }
.fb-actions { display: flex; justify-content: flex-end; padding: 18px 0; }
.fb-alert { margin-bottom: 14px; }
.fb-cols { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 16px; }
.fb-col { border: 1px solid #e6e6e7; border-radius: 8px; overflow: hidden; }
.fb-col-head { display: flex; align-items: center; gap: 8px; padding: 10px 12px; background: #f7f7f8; font-size: 13px; }
.fb-col-head .el-icon { color: #0066f2; }
.fb-col-head strong { color: #24242d; }
.fb-col-head span { margin-left: auto; font-size: 12px; color: var(--ctms-text-2); }
.fb-row { display: grid; grid-template-columns: 130px minmax(0,1fr); gap: 8px; padding: 7px 12px; border-top: 1px solid #f1f1f2; font-size: 12px; line-height: 1.6; }
.fb-row-head { background: #f7f7f8; color: var(--ctms-text-2); font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.fb-name { color: #24242d; }
.fb-std { color: #50505b; }
.fb-std em { font-style: normal; display: block; color: #9aa1a8; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }

.fb-calc { border: 1px solid #e6e6e7; border-radius: 8px; padding: 14px; }
.fb-calc-head { display: flex; align-items: center; gap: 10px; margin-bottom: 12px; }
.fb-calc-head .el-icon { color: #0066f2; }
.fb-calc-head strong { font-size: var(--ctms-fs-section-title); line-height: 24px; color: #24242d; }
.fb-inputs { display: flex; gap: 24px; flex-wrap: wrap; margin-bottom: 14px; }
.fb-field { display: flex; align-items: center; gap: 8px; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); color: #50505b; }
.fb-estimate-note { margin: 0 0 12px; color: var(--ctms-text-2, #60656d); font-size: 12px; line-height: 1.6; }
.fb-result { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px 20px; }
.fb-kv { display: flex; align-items: baseline; justify-content: space-between; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); color: #50505b; padding: 5px 10px; background: #f9fafb; border-radius: 5px; }
.fb-kv b { color: #24242d; font-weight: 500; font-variant-numeric: tabular-nums; }
.fb-kv-strong { background: #f0f6ff; }
.fb-kv-strong b { color: #0066f2; }
.fb-kv-total { background: #f0faf3; }
.fb-kv-total b { color: #2f7d52; font-size: 14px; }
.fb-formula { margin-top: 12px; padding: 8px 10px; background: #f7f7f8; border-radius: 5px; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
@media (max-width: 767px) {
  .fb-cols, .fb-result { grid-template-columns: minmax(0, 1fr); }
  .fb-calc-head, .fb-field { flex-wrap: wrap; }
  .fb-row { grid-template-columns: minmax(90px, 0.8fr) minmax(0, 1.2fr); }
}
</style>
