<script setup>
import { computed } from 'vue'
import FinanceApprovalBoard from '../FinanceApprovalBoard.vue'

const props = defineProps({
  contracts: { type: Array, default: () => [] },
  projectNo: { type: String, default: '' },
  role: { type: String, default: '' },
  allowed: Boolean,
  editable: Boolean,
  canEdit: { type: Function, default: () => false }
})
const emit = defineEmits(['approve'])

/** 待机构审批的合同 */
const pending = computed(() =>
  props.contracts.filter(x => x.status === '待机构审批' && (!props.projectNo || x.projectNo === props.projectNo))
)

const columns = [
  { prop: 'contractNo', label: '合同编号', width: 170 },
  { prop: 'contractName', label: '合同名称', minWidth: 240, showOverflowTooltip: true },
  { prop: 'initiator', label: '发起方', width: 150 },
  { prop: 'initiatorType', label: '发起类型', width: 130 },
  { prop: 'amount', label: '合同金额', width: 140, align: 'right', money: true }
]

const detailFields = [
  { label: '合同编号', key: 'contractNo' },
  { label: '发起类型', key: 'initiatorType' },
  { label: '合同名称', key: 'contractName', span: 2 },
  { label: '发起方', key: 'initiator' },
  { label: '合同金额', key: 'amount', money: true }
]

function handleApprove({ item, result, opinion }) {
  if (props.canEdit()) emit('approve', { item, result, opinion })
}
</script>

<template>
  <FinanceApprovalBoard
    title="合同审批"
    kpi-label="待审批合同"
    unit="份"
    :items="pending"
    :project-no="projectNo"
    :role="role"
    :allowed="allowed"
    :editable="editable"
    :can-edit="canEdit"
    no-key="contractNo"
    :columns="columns"
    :detail-fields="detailFields"
    empty-text="当前没有待机构审批的合同。合同登记提交后会进入这里。"
    @approve="handleApprove"
  />
</template>
