<script setup>
import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'

const props = defineProps({
  modelValue: Boolean,
  candidate: { type: Object, default: null }
})

const emit = defineEmits(['update:modelValue', 'submit'])

const opinion = ref('')
const isReviewed = computed(() => Boolean(props.candidate?.reviewResult))

watch(() => props.modelValue, value => {
  if (!value) return
  opinion.value = props.candidate?.reviewOpinion || ''
})

function close() {
  emit('update:modelValue', false)
}

function submit(result) {
  if (!opinion.value.trim()) {
    ElMessage.warning('请填写审核意见')
    return
  }
  emit('submit', {
    result,
    opinion: opinion.value.trim()
  })
}

function resultType(result) {
  if (result === '审核通过') return 'success'
  if (result === '审核驳回') return 'danger'
  return 'info'
}
</script>

<template>
  <el-dialog
    :model-value="modelValue"
    title="候选患者审核"
    width="720px"
    destroy-on-close
    class="recruitment-review-dialog"
    @close="close"
  >
    <template v-if="candidate">
      <div class="recruitment-review-summary">
        <div><span>候选编号</span><b>{{ candidate.candidateNo }}</b></div>
        <div><span>患者姓名</span><b>{{ candidate.maskedName }}</b></div>
        <div><span>年龄 / 性别</span><b>{{ candidate.age }} / {{ candidate.sex }}</b></div>
        <div><span>患者来源</span><b>{{ candidate.source }}</b></div>
        <div><span>主要诊断</span><b>{{ candidate.diagnosis }}</b></div>
        <div><span>ICD-10</span><b>{{ candidate.icd10 }}</b></div>
        <div><span>匹配度</span><b>{{ candidate.score }}%</b></div>
        <div><span>当前状态</span><b>{{ candidate.status }}</b></div>
      </div>

      <div class="recruitment-review-section">
        <div class="recruitment-review-section-title">智能匹配依据</div>
        <div class="match-reason-list recruitment-review-reasons">
          <div v-for="(item, index) in candidate.matchReasons || []" :key="`${candidate.candidateNo}-${index}`">
            <span>{{ index + 1 }}</span><b>{{ item }}</b>
          </div>
        </div>
      </div>

      <div class="recruitment-review-section">
        <div class="recruitment-review-section-title">审核信息</div>
        <div v-if="isReviewed" class="recruitment-review-record">
          <div><span>审核结果</span><el-tag :type="resultType(candidate.reviewResult)" effect="plain" size="small">{{ candidate.reviewResult }}</el-tag></div>
          <div><span>审核人</span><b>{{ candidate.reviewer || '当前登录用户' }}</b></div>
          <div><span>审核时间</span><b>{{ candidate.reviewedAt || '-' }}</b></div>
        </div>
        <el-form label-position="top" class="recruitment-review-form">
          <el-form-item label="审核意见" required>
            <el-input
              v-model="opinion"
              type="textarea"
              :rows="4"
              maxlength="500"
              show-word-limit
                            placeholder="请结合入排标准、诊断信息和匹配依据填写审核意见"
            />
          </el-form-item>
        </el-form>
        <div class="recruitment-review-tip">Mock 演示模式下可重复提交审核结果，且不限制后续操作。</div>
      </div>
    </template>

    <template #footer>
      <div class="candidate-dialog-footer recruitment-review-footer">
        <span>{{ isReviewed ? '已有审核记录，可继续修改并重新提交' : '请确认审核意见后提交审核结果' }}</span>
        <div>
          <el-button @click="close">取消</el-button>
          <el-button type="danger" plain @click="submit('审核驳回')">审核驳回</el-button>
          <el-button type="primary" @click="submit('审核通过')">审核通过</el-button>
        </div>
      </div>
    </template>
  </el-dialog>
</template>
