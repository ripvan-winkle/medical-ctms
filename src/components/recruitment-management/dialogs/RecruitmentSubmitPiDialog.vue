<script setup>
import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'

const props = defineProps({
  modelValue: Boolean,
  candidate: { type: Object, default: null },
  defaultPi: { type: String, default: '' }
})

const emit = defineEmits(['update:modelValue', 'submit'])

const piName = ref('')
const submitRemark = ref('')
const hasSubmitted = computed(() => Boolean(props.candidate?.piSubmittedAt))

watch(() => props.modelValue, value => {
  if (!value) return
  piName.value = props.candidate?.pi || props.defaultPi || ''
  submitRemark.value = props.candidate?.piSubmitRemark || ''
})

function close() {
  emit('update:modelValue', false)
}

function submit() {
  if (!piName.value.trim()) return ElMessage.warning('请填写接收 PI')
  if (!submitRemark.value.trim()) return ElMessage.warning('请填写提交说明')
  emit('submit', {
    pi: piName.value.trim(),
    remark: submitRemark.value.trim()
  })
}
</script>

<template>
  <el-dialog
    :model-value="modelValue"
    title="提交 PI"
    width="680px"
    destroy-on-close
    class="recruitment-pi-dialog"
    @close="close"
  >
    <template v-if="candidate">
      <div class="recruitment-review-summary">
        <div><span>候选编号</span><b>{{ candidate.candidateNo }}</b></div>
        <div><span>患者姓名</span><b>{{ candidate.maskedName }}</b></div>
        <div><span>年龄 / 性别</span><b>{{ candidate.age }} / {{ candidate.sex }}</b></div>
        <div><span>患者来源</span><b>{{ candidate.source }}</b></div>
        <div><span>主要诊断</span><b>{{ candidate.diagnosis }}</b></div>
        <div><span>匹配度</span><b>{{ candidate.score }}%</b></div>
        <div><span>审核结果</span><b>{{ candidate.reviewResult || '未审核' }}</b></div>
        <div><span>当前状态</span><b>{{ candidate.status || '新匹配' }}</b></div>
      </div>

      <div v-if="hasSubmitted" class="recruitment-pi-history">
        <div><span>上次提交 PI</span><b>{{ candidate.pi || '-' }}</b></div>
        <div><span>提交人</span><b>{{ candidate.piSubmittedBy || '-' }}</b></div>
        <div><span>提交时间</span><b>{{ candidate.piSubmittedAt || '-' }}</b></div>
        <div><span>提交说明</span><b>{{ candidate.piSubmitRemark || '-' }}</b></div>
      </div>

      <el-form label-position="top" class="recruitment-review-form recruitment-pi-form">
        <el-form-item label="接收 PI" required>
          <el-input v-model="piName" placeholder="请输入接收 PI" />
        </el-form-item>
        <el-form-item label="提交说明" required>
          <el-input
            v-model="submitRemark"
            type="textarea"
            :rows="4"
            maxlength="500"
            show-word-limit
            placeholder="请填写推荐原因、需 PI 重点关注的入排条件或其他说明"
          />
        </el-form-item>
      </el-form>
      <div class="recruitment-review-tip">Mock 演示模式下不限制审核状态，可重复提交 PI，系统保留最近一次提交记录。</div>
    </template>

    <template #footer>
      <div class="candidate-dialog-footer recruitment-review-footer">
        <span>{{ hasSubmitted ? '该候选患者已有提交记录，可再次提交' : '确认后将该候选患者提交给 PI 评估' }}</span>
        <div>
          <el-button @click="close">取消</el-button>
          <el-button type="primary" @click="submit">确认提交 PI</el-button>
        </div>
      </div>
    </template>
  </el-dialog>
</template>
