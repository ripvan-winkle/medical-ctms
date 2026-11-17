<script setup>
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { computed, watch } from 'vue'
import { Delete, UploadFilled } from '@element-plus/icons-vue'
import { projectTypeOptions, getProjectTypeConfig, getProjectDocumentChecklist } from '../../../data/projectTypeConfig.js'
import { formatFileSize } from '../../../utils/fileUtils.js'
import { nowText } from '../../../utils/datetime.js'
import { sharedDefinitions, matchProcessDefinition, listVersions, isPublishedDefinition } from '../../../data/flowableStore.js'

const props = defineProps({
  form: { type: Object, required: true },
  busy: { type: Boolean, default: false },
  /** 可关联的意向洽谈记录（仅「已通过」的） */
  intentionOptions: { type: Array, default: () => [] },
  /** 机构 SOP 是否要求立项前完成意向洽谈 */
  requireIntention: { type: Boolean, default: false }
})
const emit = defineEmits(['close', 'submit', 'save-draft', 'pick-intention'])
const typeConfig = computed(() => getProjectTypeConfig(props.form.projectType))
const documentChecklist = computed(() => getProjectDocumentChecklist(props.form.projectType, props.form.projectSubType))
const uploadedDocuments = computed(() => props.form.uploadedDocuments || {})
const requiredDocuments = computed(() => documentChecklist.value.filter(item => item.required))
const uploadedRequiredCount = computed(() => requiredDocuments.value.filter(item => uploadedDocuments.value[item.key]).length)
const completion = computed(() => requiredDocuments.value.length
  ? Math.round(uploadedRequiredCount.value / requiredDocuments.value.length * 100)
  : 100)

/* ---------- 审批流程：默认按项目类型自动匹配，允许手动覆盖 ---------- */
/** 按「项目大类 + 研究类型」自动匹配到的流程定义 */
const matchedDef = computed(() =>
  matchProcessDefinition(props.form.projectType, props.form.projectSubType)
)

/** 可选的流程（按 key 去重，排除已挂起） */
const flowOptions = computed(() => {
  const seen = new Set()
  return sharedDefinitions
    .filter(x => !x.suspended && isPublishedDefinition(x) && !seen.has(x.key) && seen.add(x.key))
    .map(x => ({ key: x.key, name: x.name }))
})

/** 当前生效的流程 key（未覆盖时用自动匹配结果） */
const effectiveKey = computed(() =>
  props.form.flowOverride && props.form.flowKey ? props.form.flowKey : (matchedDef.value?.key || '')
)

/** 当前流程的全部版本（倒序） */
const versionOptions = computed(() => listVersions(effectiveKey.value))

/** 最终提交给引擎的流程定义 id（含版本），未覆盖时为空 → 引擎取最新版 */
const effectiveDefinitionId = computed(() => {
  if (!props.form.flowOverride) return ''
  const v = props.form.flowVersion
  if (!v) return ''
  return versionOptions.value.find(x => String(x.version) === String(v))?.id || ''
})

/** 把解析结果同步回 form，父组件提交时直接读取，避免两处重复推导 */
watch(
  [matchedDef, effectiveKey, effectiveDefinitionId],
  () => {
    props.form.flowKey = effectiveKey.value
    props.form.flowDefinitionId = effectiveDefinitionId.value
    props.form.flowName = matchedDef.value?.name || ''
  },
  { immediate: true }
)

watch(
  () => props.form.projectType,
  () => {
    if (!typeConfig.value.subTypes.includes(props.form.projectSubType)) {
      props.form.projectSubType = typeConfig.value.subTypes[0]
    }
    if (!typeConfig.value.phaseOptions.includes(props.form.phase)) {
      props.form.phase = typeConfig.value.phaseOptions[0]
    }
  },
  { immediate: true }
)

function handleFileChange(documentItem, file) {
  if (!props.form.uploadedDocuments) props.form.uploadedDocuments = {}
  props.form.uploadedDocuments[documentItem.key] = {
    name: file.name,
    size: file.size || file.raw?.size || 0,
    type: file.raw?.type || '',
    raw: file.raw || null,
    updatedAt: nowText()
  }
}

function removeFile(documentItem) {
  if (props.form.uploadedDocuments) delete props.form.uploadedDocuments[documentItem.key]
}

</script>

<template>
  <section class="application-page">
    <header class="application-heading">
      <div><el-button link type="primary" @click="emit('close')">← 返回</el-button><h1>立项申请</h1></div>
      <div class="application-actions"><el-button :disabled="busy" @click="emit('save-draft')">保存草稿</el-button><el-button :disabled="busy" @click="emit('close')">取消</el-button><el-button type="primary" :loading="busy" @click="emit('submit')">在线提交</el-button></div>
    </header>
    <el-alert
      title="项目类型会决定研究类型、产品字段和立项资料清单；文件仅在当前 Mock 中记录文件名，不上传服务器。"
      type="info"
      :closable="false"
      show-icon
      style="margin-bottom:14px"
    />

    <div class="project-application-scroll">
      <div class="project-dialog-section-title">基本信息</div>
      <el-form label-width="116px" class="two-column-form">
        <!-- 机构 SOP 要求立项前完成意向洽谈时，必须关联一条已通过的意向 -->
        <el-form-item v-if="requireIntention || form.intentionId" label="关联意向" class="span-2">
          <el-select
            v-model="form.intentionId"
            placeholder="请选择已通过意向洽谈的记录（选中后自动带出项目信息与材料）"
            clearable
            style="width:100%"
            @change="v => emit('pick-intention', v)"
          >
            <el-option
              v-for="i in intentionOptions"
              :key="i.id"
              :label="`${i.id} · ${i.projectName}（${i.sponsor || '—'}）`"
              :value="i.id"
            />
          </el-select>
          <div v-if="!intentionOptions.length" class="intention-empty">
            当前没有「已通过」的意向洽谈记录，请先到「材料评审」完成评审。
          </div>
        </el-form-item>
        <el-form-item label="项目名称" class="span-2"><el-input v-model="form.projectName" /></el-form-item>
        <el-form-item :label="typeConfig.sponsorLabel"><el-input v-model="form.sponsor" /></el-form-item>
        <el-form-item :label="typeConfig.croLabel"><el-input v-model="form.cro" /></el-form-item>
        <el-form-item label="项目大类">
          <el-select v-model="form.projectType">
            <el-option
              v-for="item in projectTypeOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="研究类型">
          <el-select v-model="form.projectSubType">
            <el-option v-for="item in typeConfig.subTypes" :key="item" :label="item" :value="item" />
          </el-select>
        </el-form-item>
        <el-form-item label="临床分期">
          <el-select v-model="form.phase">
            <el-option v-for="p in typeConfig.phaseOptions" :key="p" :label="p" :value="p" />
          </el-select>
        </el-form-item>
        <el-form-item :label="typeConfig.productLabel"><el-input v-model="form.drugName" /></el-form-item>
        <el-form-item label="适应症/研究疾病"><el-input v-model="form.indication" /></el-form-item>
        <el-form-item label="主要研究者"><el-input v-model="form.pi" /></el-form-item>
        <el-form-item label="专业科室"><el-input v-model="form.department" /></el-form-item>
        <el-form-item label="计划入组数"><el-input-number v-model="form.plannedSubjects" :min="1" style="width:100%" /></el-form-item>
        <el-form-item label="研究周期(月)"><el-input-number v-model="form.plannedMonths" :min="1" style="width:100%" /></el-form-item>
        <el-form-item label="方案编号"><el-input v-model="form.protocolNo" /></el-form-item>
        <el-form-item label="方案版本"><el-input v-model="form.protocolVersion" /></el-form-item>
        <el-form-item label="联系人"><el-input v-model="form.contact" /></el-form-item>
        <el-form-item label="联系电话"><el-input v-model="form.phone" /></el-form-item>
        <el-form-item label="备注" class="span-2"><el-input v-model="form.remark" type="textarea" :rows="2" /></el-form-item>
      </el-form>

      <div class="project-dialog-section-title">审批流程</div>
      <el-form label-width="116px" class="two-column-form">
        <el-form-item label="默认流程" class="span-2">
          <div class="flow-preview">
            <template v-if="matchedDef">
              <b>{{ matchedDef.name }}</b>
              <span class="flow-meta">
                {{ matchedDef.key }} · V{{ matchedDef.version }} · 绑定 {{ matchedDef.sopVersion || '—' }}
              </span>
              <span class="flow-hint">按「{{ form.projectType }}{{ form.projectSubType ? ' / ' + form.projectSubType : '' }}」自动匹配</span>
            </template>
            <span v-else class="flow-hint warn">当前项目类型没有匹配到可用流程，请手动指定</span>
          </div>
        </el-form-item>
        <el-form-item label="指定流程" class="span-2">
          <el-switch v-model="form.flowOverride" active-text="手动指定" inactive-text="自动匹配" />
          <span class="flow-hint">一般情况下保持「自动匹配」即可；仅在特殊项目需要走非默认流程时打开。</span>
        </el-form-item>
        <template v-if="form.flowOverride">
          <el-form-item label="审批流程">
            <el-select v-model="form.flowKey" placeholder="选择流程" style="width:100%">
              <el-option v-for="f in flowOptions" :key="f.key" :label="f.name" :value="f.key" />
            </el-select>
          </el-form-item>
          <el-form-item label="流程版本">
            <el-select v-model="form.flowVersion" clearable placeholder="默认最新版" style="width:100%">
              <el-option
                v-for="v in versionOptions"
                :key="v.id"
                :label="'V' + v.version + (v.latest ? '（最新）' : '') + (v.suspended ? '（已挂起）' : '')"
                :value="v.version"
                :disabled="v.suspended"
              />
            </el-select>
          </el-form-item>
        </template>
      </el-form>

      <div class="project-document-section-header">
        <div>
          <div class="project-dialog-section-title">立项资料</div>
          <div class="project-document-hint">当前：{{ form.projectType }} / {{ form.projectSubType }}，切换项目大类后资料清单自动变化。</div>
        </div>
        <div class="project-document-progress">
          <span>必传 {{ uploadedRequiredCount }}/{{ requiredDocuments.length }}</span>
          <el-progress :percentage="completion" :stroke-width="7" style="width:150px" />
        </div>
      </div>

      <TableScrollRegion label="立项申请资料">
      <el-table data-ctms-table-id="e65f4446-1" :data="documentChecklist" border size="small" class="project-document-upload-table">
        <el-table-column type="index" label="序号" width="58" align="center" />
        <el-table-column prop="category" label="资料分类" width="112" />
        <el-table-column label="文件名称" min-width="290">
          <template #default="scope">
            <span>{{ scope.row.name }}</span>
            <el-tag v-if="scope.row.required" size="small" type="danger" effect="plain" style="margin-left:6px">必传</el-tag>
            <el-tag v-else size="small" type="info" effect="plain" style="margin-left:6px">如适用</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="已选文件" min-width="250">
          <template #default="scope">
            <div v-if="uploadedDocuments[scope.row.key]" class="project-uploaded-file">
              <div>
                <strong>{{ uploadedDocuments[scope.row.key].name }}</strong>
                <span>{{ formatFileSize(uploadedDocuments[scope.row.key].size) }}</span>
              </div>
              <el-button link type="danger" :icon="Delete" @click="removeFile(scope.row)">移除</el-button>
            </div>
            <span v-else class="project-document-empty">尚未选择文件</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="120" align="center">
          <template #default="scope">
            <el-upload
              :auto-upload="false"
              :show-file-list="false"
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.zip,.rar"
              :on-change="(file) => handleFileChange(scope.row, file)"
            >
              <el-button type="primary" text size="small" :icon="UploadFilled">
                {{ uploadedDocuments[scope.row.key] ? '替换文件' : '选择文件' }}
              </el-button>
            </el-upload>
          </template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>
    </div>

    <div class="application-actions application-actions-bottom"><el-button :disabled="busy" @click="emit('save-draft')">保存草稿</el-button><el-button :disabled="busy" @click="emit('close')">取消</el-button><el-button type="primary" :loading="busy" @click="emit('submit')">在线提交</el-button></div>
  </section>
</template>

<style scoped>
.application-page { height: 100%; min-width: 0; overflow: auto; padding: 20px 24px; background: var(--ctms-page-bg); }
.application-heading { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; margin-bottom: 16px; }
.application-heading h1 { margin: 8px 0 0; font-size: 24px; color: var(--ctms-text-1); }
.application-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.application-actions :deep(.el-button + .el-button) { margin-left: 0; }
.application-actions-bottom { justify-content: flex-end; padding: 16px 0; }
.application-page .project-application-scroll { max-height: none; overflow: visible; padding: 20px; background: #fff; border: 1px solid var(--ctms-border); border-radius: var(--ctms-radius-card); }
@media (max-width: 767px) { .application-page { padding: 12px; } .application-page .project-application-scroll { padding: 12px; } .application-page :deep(.two-column-form) { grid-template-columns: minmax(0, 1fr); } .application-page :deep(.two-column-form .span-2) { grid-column: auto; } .application-page :deep(.el-form-item) { display: block; } .application-page :deep(.el-form-item__label) { width: auto !important; justify-content: flex-start; } .application-page :deep(.el-form-item__content) { margin-left: 0 !important; } }
@media (max-width: 767px) {
  .project-document-section-header { align-items: flex-start; flex-direction: column; gap: 8px; }
  .project-document-progress { max-width: 100%; }
}

.intention-empty { margin-top: 4px; font-size: 11.5px; color: #d69e00; }
/* 审批流程区块（随「适用项目类型」字典统一一并加入） */
.flow-preview { display: flex; flex-direction: column; gap: 2px; line-height: 1.5; }
.flow-preview b { font-weight: 600; }
.flow-meta { font-size: 12px; color: #50505b; }
.flow-hint { font-size: 12px; color: #898c95; }
.flow-hint.warn { color: #d69e00; }
</style>
