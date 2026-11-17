<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { UploadFilled, Plus, Delete, MagicStick } from '@element-plus/icons-vue'
import RecruitmentSearchForm from '../RecruitmentSearchForm.vue'
import { recruitmentTemplates } from '../../../data/recruitmentManagement.js'
import { aiExtractFromProtocol } from '../../../data/recruitmentAi.js'
import { opLabel } from '../../../data/recruitmentCriteria.js'
import { useRecruitmentAudit } from '../../../composables/useRecruitmentAudit.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { formatFileSize } from '../../../utils/fileUtils.js'

const logAudit = useRecruitmentAudit()
const { role } = useRoleManagement()

const props = defineProps({
  modelValue: Boolean,
  projectNo: { type: String, required: true },
  group: { type: Object, default: null }
})
const emit = defineEmits(['update:modelValue', 'submit'])

const groupName = ref('')
const parsedFile = ref(null)
const parsing = ref(false)
const parseState = ref('')
const parseStage = ref('')
const aiResult = ref(null)

const PARSE_STAGES = [
  '正在识别方案文档结构…',
  '正在抽取纳入 / 排除标准条文…',
  '正在生成结构化规则（字段 / 操作符 / 阈值）…',
  '正在与既有条件组比对差异…'
]

// 结构化筛选条件
const criteria = reactive(defaultCriteria())

// 纳排条件列表（可维护多条）
const inclusionConditions = ref([])
const exclusionConditions = ref([])

const isEdit = computed(() => Boolean(props.group?.id))
const dialogTitle = computed(() => isEdit.value ? '编辑纳排条件组' : '新增纳排条件组')

function defaultCriteria() {
  return {
    projectNo: props.projectNo || 'CTMS-2026-001',
    ageMin: 18,
    ageMax: 75,
    icd10: 'C',
    diagnosis: '',
    labItem: 'eGFR',
    labOperator: '>=',
    labValue: 50,
    medication: '',
    medicationRule: 'NOT',
    logicMode: 'AND',
    sources: ['住院', '门诊', '出院', '检验检查']
  }
}

const criteriaSummary = computed(() => {
  const parts = []
  if (criteria.ageMin != null || criteria.ageMax != null) parts.push(`年龄 ${criteria.ageMin ?? '-'}~${criteria.ageMax ?? '-'} 岁`)
  if (criteria.icd10) parts.push(`ICD-10 ${criteria.icd10}`)
  if (criteria.diagnosis) parts.push(`诊断包含"${criteria.diagnosis}"`)
  if (criteria.labItem && criteria.labValue != null) parts.push(`${criteria.labItem} ${criteria.labOperator} ${criteria.labValue}`)
  if (criteria.medication) parts.push(`${criteria.medicationRule === 'NOT' ? '排除' : '包含'}用药"${criteria.medication}"`)
  if (criteria.sources?.length) parts.push(`来源：${criteria.sources.join('、')}`)
  return parts.join('；')
})

watch(() => props.modelValue, value => {
  if (!value) return
  resetForm()
})

function resetForm() {
  parsing.value = false
  parseState.value = ''
  parseStage.value = ''
  aiResult.value = null
  if (props.group?.id) {
    groupName.value = props.group.name || ''
    parsedFile.value = props.group.sourceFile ? { ...props.group.sourceFile } : null
    Object.assign(criteria, defaultCriteria(), props.group.criteria || {}, {
      projectNo: props.projectNo,
      sources: [...(props.group.criteria?.sources || [])]
    })
    // 优先从 inclusionConditions/exclusionConditions 读取，回退到 inclusionText/exclusionText
    inclusionConditions.value = Array.isArray(props.group.inclusionConditions)
      ? [...props.group.inclusionConditions]
      : (props.group.inclusionText
          ? props.group.inclusionText.split('\n').map(s => s.replace(/^\d+[\.\d+\)]*\s*/, '').trim()).filter(Boolean)
          : [])
    exclusionConditions.value = Array.isArray(props.group.exclusionConditions)
      ? [...props.group.exclusionConditions]
      : (props.group.exclusionText
          ? props.group.exclusionText.split('\n').map(s => s.replace(/^\d+[\.\d+\)]*\s*/, '').trim()).filter(Boolean)
          : [])
    return
  }
  groupName.value = ''
  parsedFile.value = null
  Object.assign(criteria, defaultCriteria(), { projectNo: props.projectNo })
  inclusionConditions.value = []
  exclusionConditions.value = []
}

function updateCriteria(value) {
  Object.assign(criteria, value, { projectNo: props.projectNo })
}

function addInclusionCondition() {
  inclusionConditions.value.push('')
}

function removeInclusionCondition(index) {
  inclusionConditions.value.splice(index, 1)
}

function addExclusionCondition() {
  exclusionConditions.value.push('')
}

function removeExclusionCondition(index) {
  exclusionConditions.value.splice(index, 1)
}

function buildNarrative(template) {
  const include = []
  const exclude = []
  if (template.ageMin != null || template.ageMax != null) include.push(`年龄 ${template.ageMin ?? '-'}~${template.ageMax ?? '-'} 岁`)
  if (template.icd10) include.push(`ICD-10 以 ${template.icd10} 开头`)
  if (template.diagnosis) include.push(`诊断包含"${template.diagnosis}"`)
  if (template.labItem && template.labValue != null) include.push(`${template.labItem} ${template.labOperator} ${template.labValue}`)
  if (template.medication) {
    if (template.medicationRule === 'NOT') exclude.push(`存在"${template.medication}"相关用药史`)
    else include.push(`存在"${template.medication}"相关用药史`)
  }
  return {
    inclusion: include.map((item, index) => `${index + 1}. ${item}`).join('\n'),
    exclusion: exclude.length ? exclude.map((item, index) => `${index + 1}. ${item}`).join('\n') : '1. 无额外排除条件'
  }
}

function resolveTemplate(fileName = '') {
  const normalized = fileName.toLowerCase()
  if (normalized.includes('房颤') || normalized.includes('cardio') || normalized.includes('af')) return recruitmentTemplates.find(item => item.id === 'TPL-CARDIO-01')
  if (normalized.includes('淋巴') || normalized.includes('lymph')) return recruitmentTemplates.find(item => item.id === 'TPL-LYMPHOMA-01')
  if (normalized.includes('疫苗') || normalized.includes('vaccine')) return recruitmentTemplates.find(item => item.id === 'TPL-VACCINE-01')
  return recruitmentTemplates.find(item => item.projectNo === props.projectNo) || recruitmentTemplates[0]
}

function handleFileChange(uploadFile) {
  const raw = uploadFile?.raw || uploadFile
  if (!raw) return
  parsedFile.value = { name: raw.name, size: raw.size || 0, type: raw.type || '' }
  parsing.value = true
  aiResult.value = null
  parseState.value = '正在解析方案…'
  parseStage.value = PARSE_STAGES[0]
  let stage = 0
  const stageTimer = window.setInterval(() => {
    stage += 1
    if (stage < PARSE_STAGES.length) parseStage.value = PARSE_STAGES[stage]
  }, 260)

  window.setTimeout(() => {
    window.clearInterval(stageTimer)
    const template = resolveTemplate(raw.name)
    if (template) {
      Object.assign(criteria, {
        projectNo: props.projectNo,
        ageMin: template.ageMin,
        ageMax: template.ageMax,
        icd10: template.icd10,
        diagnosis: template.diagnosis,
        labItem: template.labItem,
        labOperator: template.labOperator,
        labValue: template.labValue,
        medication: template.medication,
        medicationRule: template.medicationRule,
        logicMode: template.logicMode,
        sources: [...template.sources]
      })
      const narrative = buildNarrative(template)
      // 文件解析后拆分为结构化条件列表
      inclusionConditions.value = narrative.inclusion
        .split('\n')
        .map(s => s.replace(/^\d+[\.\d+\)]*\s*/, '').trim())
        .filter(Boolean)
      exclusionConditions.value = narrative.exclusion === '1. 无额外排除条件'
        ? []
        : narrative.exclusion
            .split('\n')
            .map(s => s.replace(/^\d+[\.\d+\)]*\s*/, '').trim())
            .filter(Boolean)
      if (!groupName.value.trim()) groupName.value = `${raw.name.replace(/\.[^.]+$/, '')}-纳排条件组`
    }
    // 抽取结果：结构化规则 + 逐条置信度（供人工校对）
    aiResult.value = aiExtractFromProtocol(props.projectNo, raw.name)
    parsing.value = false
    parseStage.value = ''
    parseState.value = `已按文件名加载 ${aiResult.value.rules.length} 条固定预设；未读取文件内容，置信度为虚构示例`
    logAudit({
      operator: '钱某',
      role: role.value || '业务管理员',
      action: '解析方案',
      target: raw.name,
      detail: `抽取 ${aiResult.value.rules.length} 条纳排标准，综合置信度 ${aiResult.value.confidence}%，${aiResult.value.manual.length} 条待人工校对`
    })
    ElMessage.info('已按文件名加载固定示例，未读取文件内容或调用模型')
  }, 1150)
}

function removeFile() {
  parsedFile.value = null
  parseState.value = ''
  parseStage.value = ''
  aiResult.value = null
}

function close() {
  emit('update:modelValue', false)
}

function submit() {
  if (!groupName.value.trim()) return ElMessage.warning('请填写条件组名称')
  emit('submit', {
    id: props.group?.id || '',
    name: groupName.value.trim(),
    projectNo: props.projectNo,
    criteria: { ...criteria, sources: [...(criteria.sources || [])] },
    inclusionText: inclusionConditions.value.length
      ? inclusionConditions.value.map((c, i) => `${i + 1}. ${c}`).join('\n')
      : '',
    exclusionText: exclusionConditions.value.length
      ? exclusionConditions.value.map((c, i) => `${i + 1}. ${c}`).join('\n')
      : '',
    inclusionConditions: [...inclusionConditions.value],
    exclusionConditions: [...exclusionConditions.value],
    sourceFile: parsedFile.value ? { ...parsedFile.value } : null,
    criteriaSummary: criteriaSummary.value
  })
}

</script>

<template>
  <el-dialog
    :model-value="modelValue"
    :title="dialogTitle"
    width="1080px"
    top="4vh"
    destroy-on-close
    class="recruitment-criteria-dialog"
    @close="close"
  >
    <div class="criteria-group-dialog-body">
      <div class="criteria-group-basic">
        <el-form label-position="top">
          <el-form-item label="条件组名称" required>
            <el-input v-model="groupName" maxlength="60" show-word-limit placeholder="例如：晚期实体瘤一线治疗候选患者" />
          </el-form-item>
        </el-form>
      </div>

      <div class="criteria-file-parser ai-parser">
        <div class="criteria-section-head">
          <div>
            <strong class="ai-parser-title">
              <el-icon><MagicStick /></el-icon>
              按文件名加载示例纳排条件
            </strong>
            <span>仅根据文件名选择固定预设，不读取文件内容或调用模型；结果及置信度均为演示。</span>
          </div>
          <el-tag v-if="parseState" :type="parsing ? 'warning' : 'success'" effect="plain" size="small">
            {{ parsing ? '加载中' : '预设已加载' }}
          </el-tag>
        </div>
        <div class="criteria-upload-row">
          <el-upload
            :auto-upload="false"
            :show-file-list="false"
            accept=".pdf,.doc,.docx,.txt"
            :on-change="handleFileChange"
          >
            <el-button :icon="MagicStick" plain>{{ parsedFile ? '替换方案 / 重新解析' : '上传方案 / 纳排标准' }}</el-button>
          </el-upload>
          <div v-if="parsedFile" class="criteria-uploaded-file">
            <div><strong>{{ parsedFile.name }}</strong><span>{{ formatFileSize(parsedFile.size) }}<template v-if="parseStage"> · {{ parseStage }}</template></span></div>
            <el-button link type="danger" @click="removeFile">移除</el-button>
          </div>
          <span v-else class="criteria-upload-hint">仅按文件名选择固定示例，不读取文件内容或调用模型；所示置信度为虚构数值。</span>
        </div>

        <div v-if="parsing" class="ai-parse-progress">
          <div class="ai-parse-progress-text">{{ parseStage }}</div>
          <el-progress :percentage="100" :indeterminate="true" :show-text="false" :stroke-width="4" />
        </div>

        <div v-if="aiResult" class="ai-extract-result">
          <div class="ai-extract-head">
            <span class="ai-extract-title">固定预设示例（未读取文件内容）</span>
            <el-tag size="small" :type="aiResult.confidence >= 85 ? 'success' : 'warning'" effect="plain">
              综合置信度 {{ aiResult.confidence }}%
            </el-tag>
            <span class="ai-extract-disease">{{ aiResult.disease }}</span>
          </div>
          <div class="ai-extract-rules">
            <div v-for="rule in aiResult.rules" :key="rule.id" class="ai-extract-rule">
              <el-tag :type="rule.side === 'inc' ? 'success' : 'danger'" effect="plain" size="small">
                {{ rule.side === 'inc' ? '纳入' : '排除' }}
              </el-tag>
              <div class="ai-extract-rule-body">
                <div class="ai-extract-rule-text">{{ rule.text }}</div>
                <div class="ai-extract-rule-rule">
                  <code>{{ rule.field }} {{ opLabel(rule.op) }} {{ rule.value }}</code>
                  <span>来源：{{ rule.source }}{{ rule.hard ? ' · 硬性' : '' }}</span>
                </div>
              </div>
              <el-tag :type="rule.conf < 80 ? 'warning' : 'info'" effect="plain" size="small">{{ rule.conf }}%</el-tag>
            </div>
          </div>
          <el-alert type="warning" :closable="false" show-icon class="ai-extract-note">
            <template #title>结果需人工校对后保存</template>
            <span>{{ aiResult.summary }} 置信度偏低（低于 80%）的条目已标黄，请逐条核对后再保存为条件组。</span>
          </el-alert>
        </div>
      </div>

      <RecruitmentSearchForm :model-value="criteria" @update:model-value="updateCriteria" />

      <!-- 纳入条件列表 -->
      <div class="criteria-condition-section">
        <div class="criteria-section-head">
          <strong>纳入条件</strong>
          <el-button type="primary" text size="small" :icon="Plus" @click="addInclusionCondition">添加条件</el-button>
        </div>
        <div class="condition-list">
          <div
            v-for="(cond, index) in inclusionConditions"
            :key="index"
            class="condition-row"
          >
            <span class="condition-index">{{ index + 1 }}.</span>
            <el-input
              v-model="inclusionConditions[index]"
              placeholder="输入纳入条件，如：年龄 18~75 岁"
              size="default"
            />
            <el-button
              type="danger"
              text
              size="small"
              :icon="Delete"
              @click="removeInclusionCondition(index)"
              :disabled="inclusionConditions.length <= 1"
              title="删除此条"
            />
          </div>
        </div>
      </div>

      <!-- 排除条件列表 -->
      <div class="criteria-condition-section">
        <div class="criteria-section-head">
          <strong>排除条件</strong>
          <el-button type="primary" text size="small" :icon="Plus" @click="addExclusionCondition">添加条件</el-button>
        </div>
        <div class="condition-list">
          <div
            v-for="(cond, index) in exclusionConditions"
            :key="index"
            class="condition-row"
          >
            <span class="condition-index">{{ index + 1 }}.</span>
            <el-input
              v-model="exclusionConditions[index]"
              placeholder="输入排除条件，如：使用免疫抑制剂"
              size="default"
            />
            <el-button
              type="danger"
              text
              size="small"
              :icon="Delete"
              @click="removeExclusionCondition(index)"
              :disabled="exclusionConditions.length <= 1"
              title="删除此条"
            />
          </div>
        </div>
      </div>

      <div class="criteria-save-summary">
        <strong>实时匹配规则摘要</strong>
        <span>{{ criteriaSummary || '尚未设置结构化筛选条件' }}</span>
        <span class="summary-extra" v-if="inclusionConditions.length || exclusionConditions.length">
          · 纳入 {{ inclusionConditions.filter(Boolean).length }} 条 / 排除 {{ exclusionConditions.filter(Boolean).length }} 条
        </span>
      </div>
    </div>

    <template #footer>
      <div class="candidate-dialog-footer">
        <span>{{ isEdit ? '保存后实时匹配规则立即按新条件更新' : '保存后条件组将进入实时监听' }}</span>
        <div>
          <el-button @click="close">取消</el-button>
          <el-button type="primary" @click="submit">{{ isEdit ? '保存修改' : '保存条件组' }}</el-button>
        </div>
      </div>
    </template>
  </el-dialog>
</template>

<style scoped>
.criteria-condition-section {
  margin-top: 16px;
  border: 1px solid #e6e6e7;
  border-radius: 6px;
  padding: 12px 16px;
  background: #fafafa;
}
.criteria-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}
.condition-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.condition-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.condition-index {
  flex-shrink: 0;
  width: 24px;
  text-align: right;
  color: #898C95;
  font-size: 13px;
  line-height: 32px;
}
.summary-extra {
  color: #898C95;
  font-size: 12px;
  margin-left: 8px;
}

/* ---------- 解析 ---------- */
.ai-parser-title { display: inline-flex; align-items: center; gap: 5px; }
.ai-parser-title .el-icon { color: #7c5cf0; }
.ai-parse-progress { margin-top: 12px; }
.ai-parse-progress-text { font-size: 11.5px; color: #898c95; margin-bottom: 6px; }
.ai-extract-result {
  margin-top: 14px;
  padding: 12px 14px;
  border: 1px solid #e4e0fb;
  border-radius: 8px;
  background: linear-gradient(180deg, #faf8ff, #fdfdff);
}
.ai-extract-head { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; }
.ai-extract-title { font-size: 13px; font-weight: 600; color: #24242d; }
.ai-extract-disease { margin-left: auto; font-size: 11px; color: #898c95; }
.ai-extract-rules { display: flex; flex-direction: column; gap: 8px; }
.ai-extract-rule {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 9px 11px;
  background: #fff;
  border: 1px solid #e6e6e7;
  border-radius: 6px;
}
.ai-extract-rule-body { flex: 1; min-width: 0; }
.ai-extract-rule-text { font-size: 12.5px; color: #24242d; line-height: 1.5; }
.ai-extract-rule-rule { display: flex; align-items: center; gap: 8px; margin-top: 5px; flex-wrap: wrap; }
.ai-extract-rule-rule code {
  font-family: Menlo, Consolas, monospace;
  font-size: 11px;
  color: #5b3fd0;
  background: #f0ecfe;
  padding: 1px 6px;
  border-radius: 4px;
}
.ai-extract-rule-rule span { font-size: 11px; color: #898c95; }
.ai-extract-note { margin-top: 10px; }
.ai-extract-note span { font-size: 11.5px; line-height: 1.6; }
</style>
