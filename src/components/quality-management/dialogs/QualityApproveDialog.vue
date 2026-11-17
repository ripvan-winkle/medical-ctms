<script setup>
import { reactive, watch } from 'vue'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
const props = defineProps({ modelValue: Boolean, record: Object, available: { type: Boolean, default: true }, batchItems: { type: Array, default: null } })
const emit = defineEmits(['update:modelValue', 'save'])
const form = reactive({ decision: 'approve', comment: '' })
const { markBaseline, close } = useFormLeaveGuard(() => form, () => props.modelValue, () => emit('update:modelValue', false))
watch(() => props.modelValue, visible => { if (visible) { Object.assign(form, { decision: 'approve', comment: '' }); markBaseline() } })
function submit() { if (!props.available || !form.comment.trim()) return; emit('save', { ...form }) }
function scrollApprovalList(event) {
  const list = event.currentTarget
  if (event.key === 'ArrowDown') list.scrollTop += 48
  else if (event.key === 'ArrowUp') list.scrollTop -= 48
  else if (event.key === 'Home') list.scrollTop = 0
  else if (event.key === 'End') list.scrollTop = list.scrollHeight
  else return
  event.preventDefault()
}
</script>
<template>
  <el-dialog :model-value="modelValue" :before-close="close" title="重大问题审批" width="640px" align-center @close="emit('update:modelValue', false)">
    <el-alert v-if="!available" title="项目、角色或记录已变化，草稿已保留；恢复原上下文后可继续。" type="warning" :closable="false" />
    <div v-show="available">
    <div v-if="record" class="compact-summary">
      <div><span>质控编号</span><b>{{ record.taskNo }}</b></div>
      <div><span>问题等级</span><b>{{ record.issueLevel || '-' }}</b></div>
      <div v-if="!batchItems" class="span-2"><span>问题内容</span><b>{{ record.issueContent || '暂无登记问题' }}</b></div>
    </div>
    <div v-if="batchItems" class="approval-scope">
      <p>本次将对以下 {{ batchItems.length }} 条待审批问题使用相同的结论和意见：</p>
      <div class="approval-list" tabindex="0" role="region" aria-label="本次审批的问题，使用方向键滚动" @keydown="scrollApprovalList">
        <ul><li v-for="(item, index) in batchItems" :key="`${item.uid}-${index}`"><b>{{ item.label || `问题 ${index + 1}` }}</b><span>{{ item.item || '未填写问题内容' }}</span></li></ul>
      </div>
    </div>
    <el-form label-width="88px" class="management-form">
      <el-form-item label="审批结论">
        <el-radio-group v-model="form.decision">
          <el-radio-button label="approve">审批通过</el-radio-button>
          <el-radio-button label="return">退回重报</el-radio-button>
        </el-radio-group>
      </el-form-item>
      <el-form-item label="审批意见">
        <el-input v-model="form.comment" type="textarea" :rows="4" placeholder="请填写审批意见或退回原因" />
      </el-form-item>
    </el-form>
    </div>
    <template #footer>
      <el-button @click="close">取消</el-button>
      <el-button type="primary" :disabled="!available || !form.comment.trim()" @click="submit">提交审批</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.approval-scope { margin: 12px 0; font-size: 13px; color: var(--ctms-text-1); }
.approval-scope p { margin: 0 0 8px; line-height: 1.5; }
.approval-list { max-height: 180px; overflow: auto; border: 1px solid var(--ctms-border, #e6edf5); border-radius: 6px; }
.approval-list:focus-visible { outline: 2px solid var(--ctms-primary, #2f6bed); outline-offset: 2px; }
.approval-scope ul { margin: 0; padding: 0; list-style: none; }
.approval-scope li { display: flex; gap: 8px; padding: 8px 10px; line-height: 1.5; overflow-wrap: anywhere; }
.approval-scope li + li { border-top: 1px solid var(--ctms-border, #e6edf5); }
.approval-scope li b { flex: none; }
.approval-scope li span { min-width: 0; }
</style>
