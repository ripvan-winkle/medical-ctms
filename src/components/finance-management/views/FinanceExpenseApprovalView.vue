<script setup>
import { computed } from 'vue'
import FinanceApprovalBoard from '../FinanceApprovalBoard.vue'

const props = defineProps({
  expenses: { type: Array, default: () => [] },
  projectNo: { type: String, default: '' },
  role: { type: String, default: '' },
  allowed: Boolean,
  editable: Boolean,
  canEdit: { type: Function, default: () => false }
})
const emit = defineEmits(['approve'])

/** 待审批的支出申请 */
const pending = computed(() =>
  props.expenses.filter(x => x.status === '待审批' && (!props.projectNo || x.projectNo === props.projectNo))
)

const columns = [
  { prop: 'expenseNo', label: '支出单号', width: 170 },
  { prop: 'subject', label: '经费科目', minWidth: 170, showOverflowTooltip: true },
  { prop: 'payee', label: '收款方', minWidth: 200, showOverflowTooltip: true },
  { prop: 'applicant', label: '申请人', width: 100 },
  { prop: 'amount', label: '金额', width: 130, align: 'right', money: true },
  { prop: 'date', label: '支出日期', width: 110 }
]

const detailFields = [
  { label: '支出单号', key: 'expenseNo' },
  { label: '经费科目', key: 'subject' },
  { label: '收款方', key: 'payee' },
  { label: '申请人', key: 'applicant' },
  { label: '金额', key: 'amount', money: true },
  { label: '支出日期', key: 'date' },
  { label: '凭证 / 报销单', key: 'voucher' },
  { label: '支出说明', key: 'remark', span: 2 }
]

function handleApprove({ item, result, opinion }) {
  if (props.canEdit()) emit('approve', { item, result, opinion })
}
</script>

<template>
  <FinanceApprovalBoard
    title="支出审批"
    kpi-label="待审批支出"
    unit="笔"
    :items="pending"
    :project-no="projectNo"
    :role="role"
    :allowed="allowed"
    :editable="editable"
    :can-edit="canEdit"
    no-key="expenseNo"
    :columns="columns"
    :detail-fields="detailFields"
    empty-text="当前没有待审批的支出申请。经费支出提交后会进入这里。"
    @approve="handleApprove"
  />
</template>
