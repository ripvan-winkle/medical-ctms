<script setup>
/**
 * 提交伦理申请（2026-10-27 重做）
 *
 * ## 为什么要拆成两段
 * 原来只有「申请文件 *」一个大上传框 —— 让人把方案、ICF、资质**再传一遍**，
 * 而这些东西在「立项资料管理」里已经有了。方案改版就要传两次，版本必然对不上。
 *
 * 现在拆成：
 *  ① 引用立项资料 —— 只读、勾选（默认全选），来自文档管理 TMF
 *  ② 本次新增材料 —— 只传本次审查专属的东西（修正案对照表、年度报告…）
 *
 * ## 审查类型驱动三件事
 *  · 必传材料清单（弹窗里列出该类型应备材料）
 *  · 审查方式（会议审查 / 快速审查）
 *  · 批件有效期是否继承原批件（在批件登记里生效）
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
import { UploadFilled } from '@element-plus/icons-vue'
import { tmfFilesOf, sortByRelevance } from '../../../utils/projectTmfFiles.js'
import { useWorkspaceProject } from '../../../composables/useWorkspaceProject.js'
import { ETHICS_REVIEW_TYPES, ethicsTypeConfig } from '../../../data/reviewMaterials.js'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  available: { type: Boolean, default: false },
  contextLost: { type: Boolean, default: false },
  /** 可选的伦理委员会 */
  committees: { type: Array, default: () => [] }
})
const emit = defineEmits(['update:modelValue', 'save'])

const { projectNo } = useWorkspaceProject()
const openedProject = ref('')
const refsSnapshot = ref('')

const form = reactive({
  type: '',
  committee: '',
  submitDate: '',
  remark: ''
})

/** ① 可引用的立项资料 */
const referenceFiles = computed(() => {
  const files = sortByRelevance(tmfFilesOf(projectNo.value))
  return files.filter(f => f.id != null && files.filter(other => String(other.id) === String(f.id)).length === 1)
})
const formCurrent = computed(() => props.available && !!openedProject.value && openedProject.value === projectNo.value && refsSnapshot.value === JSON.stringify(referenceFiles.value))
const pickedRefs = ref([])

/** ② 本次新增材料 */
const newFiles = ref([])
const { markBaseline } = useFormLeaveGuard(() => ({ form, pickedRefs: pickedRefs.value, newFiles: newFiles.value }), () => props.modelValue, () => {})
defineExpose({ markBaseline })

const typeConf = computed(() => ethicsTypeConfig(form.type))

function todayText() {
  const d = new Date()
  const p2 = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`
}

watch(() => props.modelValue, v => {
  if (!v) return
  Object.assign(form, { type: '', committee: '', submitDate: todayText(), remark: '' })
  openedProject.value = projectNo.value
  refsSnapshot.value = JSON.stringify(referenceFiles.value)
  pickedRefs.value = referenceFiles.value.map(f => f.id)
  newFiles.value = []
  markBaseline()
}, { immediate: true })

/** 引用项全选 / 全不选 */
const allRefPicked = computed({
  get: () => referenceFiles.value.length > 0 && pickedRefs.value.length === referenceFiles.value.length,
  set: v => { pickedRefs.value = v ? referenceFiles.value.map(f => f.id) : [] }
})

function onNewFileChange(file, list) {
  newFiles.value = list.map(f => ({ name: f.name, size: f.size, type: f.raw?.type || '' }))
  return false
}

function onNewFileRemove(file, list) {
  newFiles.value = list.map(f => ({ name: f.name, size: f.size, type: f.raw?.type || '' }))
}

function submit() {
  if (!formCurrent.value) return ElMessage.warning('项目、权限或引用资料已变化，请重新打开')
  if (!form.type) return ElMessage.warning('请选择审查类型')
  if (!form.committee) return ElMessage.warning('请选择伦理委员会')
  if (!form.submitDate) return ElMessage.warning('请选择提交日期')

  const conf = ethicsTypeConfig(form.type)
  // 修正案 / 年度跟踪 / 结题：本次必须有新增材料（对照表、年度报告…）
  if (conf?.requireNewFiles && !newFiles.value.length) {
    ElMessage.warning(`「${form.type}」须提交本次材料：${(conf.materials || []).join('、')}`)
    return
  }
  if (!pickedRefs.value.length && !newFiles.value.length) {
    ElMessage.warning('至少要勾选一份立项资料或上传一份本次材料')
    return
  }

  const referenced = referenceFiles.value.filter(f => pickedRefs.value.includes(f.id))
  emit('save', {
    type: form.type,
    committee: form.committee,
    submitDate: form.submitDate,
    remark: form.remark,
    reviewMode: conf?.reviewMode || '',
    referenced,
    files: newFiles.value
  })
}
</script>

<template>
  <section class="ethics-submit-page">
    <header><el-button link type="primary" @click="emit('update:modelValue', false)">← 返回伦理审查</el-button><h1>提交伦理申请</h1></header>
    <template v-if="formCurrent">
    <el-alert
      type="info"
      :closable="false"
      show-icon
      title="方案 / ICF / 资质 已在「立项资料管理」，这里勾选引用即可；只上传本次审查专属的材料"
      class="es-tip"
    />

    <el-form label-width="92px">
      <el-form-item label="审查类型" required>
        <el-select v-model="form.type" placeholder="请选择审查类型" style="width: 100%">
          <el-option v-for="t in ETHICS_REVIEW_TYPES" :key="t.value" :label="t.value" :value="t.value">
            <span>{{ t.value }}</span>
            <span class="es-opt-mode">{{ t.reviewMode }}</span>
          </el-option>
        </el-select>
      </el-form-item>

      <div v-if="typeConf" class="es-typehint">
        <div class="es-typehint-row">
          <span class="es-tag">审查方式</span>{{ typeConf.reviewMode }}
          <span class="es-tag">批件有效期</span>{{ typeConf.inheritValidTo ? '继承原批件（不重新起算）' : '按新批件填写' }}
        </div>
        <div class="es-typehint-row">
          <span class="es-tag">本类型应备材料</span>{{ typeConf.materials.join('、') }}
        </div>
      </div>

      <el-form-item label="① 引用立项资料">
        <div class="es-ref">
          <div class="es-ref-head">
            <el-checkbox v-model="allRefPicked" :indeterminate="pickedRefs.length > 0 && !allRefPicked">全选</el-checkbox>
            <span class="es-ref-count">已选 {{ pickedRefs.length }} / {{ referenceFiles.length }} 份（只读，不重复上传）</span>
          </div>
          <el-checkbox-group v-if="referenceFiles.length" v-model="pickedRefs" class="es-ref-list">
            <el-checkbox v-for="f in referenceFiles" :key="f.id" :value="f.id" class="es-ref-item">
              <span class="es-ref-name">{{ f.name }}</span>
              <span class="es-ref-cat">{{ f.category }}</span>
            </el-checkbox>
          </el-checkbox-group>
          <el-empty v-else description="该项目暂无立项资料，请先到「立项资料管理」上传" :image-size="44" />
        </div>
      </el-form-item>

      <el-form-item label="② 本次材料">
        <el-upload
          multiple
          :auto-upload="false"
          :on-change="onNewFileChange"
          :on-remove="onNewFileRemove"
          drag
          class="es-upload"
        >
          <el-icon class="el-icon--upload"><UploadFilled /></el-icon>
          <div class="el-upload__text">将文件拖到此处，或<em>点击选择</em></div>
          <template #tip>
            <div class="es-upload-tip">仅登记本次审查专属材料的模拟元数据，不上传文件内容</div>
          </template>
        </el-upload>
      </el-form-item>

      <div class="es-grid">
        <el-form-item label="伦理委员会" required>
          <el-select v-model="form.committee" placeholder="请选择伦理委员会" style="width: 100%">
            <el-option v-for="c in committees" :key="c" :label="c" :value="c" />
          </el-select>
        </el-form-item>
        <el-form-item label="提交日期" required>
          <el-date-picker v-model="form.submitDate" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
        </el-form-item>
      </div>

      <el-form-item label="申请说明">
        <el-input v-model="form.remark" type="textarea" :rows="2" placeholder="简要说明本次提交的事由与变更点" />
      </el-form-item>
    </el-form>

    <div class="es-actions"><el-button @click="emit('update:modelValue', false)">取消</el-button><el-button type="primary" @click="submit">提交申请</el-button></div>
    </template>
    <el-empty v-else :description="contextLost ? '项目、角色或引用资料已变化，草稿已保留；恢复原上下文后可继续，或返回并重新打开。' : '当前项目不存在、编号不唯一或无权提交'" />
  </section>
</template>

<style scoped>
.ethics-submit-page { height: 100%; min-height: 0; overflow: auto; padding: 20px 24px; background: var(--ctms-page-bg); }
.ethics-submit-page h1 { margin: 10px 0 20px; font-size: 24px; }
.ethics-submit-page > .el-form { max-width: 960px; padding: 20px; background: #fff; }
.es-actions { display: flex; justify-content: flex-end; max-width: 960px; gap: 8px; padding: 16px 0; }
.es-tip { margin-bottom: 14px; }
.es-opt-mode { float: right; font-size: 12px; color: var(--ctms-text-2); }
.es-typehint { margin: 0 0 14px 92px; padding: 10px 12px; border-radius: 6px; background: #f7f8fa; font-size: var(--ctms-fs-aux); color: #50505b; line-height: var(--ctms-lh-aux); }
.es-tag { display: inline-block; min-width: 84px; color: var(--ctms-text-2); }
.es-ref { width: 100%; border: 1px solid #e6e6e7; border-radius: 6px; padding: 8px 12px; max-height: 190px; overflow-y: auto; }
.es-ref-head { display: flex; align-items: center; gap: 10px; padding-bottom: 6px; border-bottom: 1px dashed #e6e6e7; margin-bottom: 6px; }
.es-ref-count { font-size: 12px; color: var(--ctms-text-2); }
.es-ref-list { display: flex; flex-direction: column; }
.es-ref-item { height: 26px; }
.es-ref-name { font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); color: #24242d; }
.es-ref-cat { margin-left: 8px; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #b4b7be; }
.es-upload { width: 100%; }
.es-upload-tip { font-size: 12px; color: var(--ctms-text-2); }
.es-grid { display: grid; grid-template-columns: 1fr 1fr; column-gap: 14px; }
@media (max-width: 767px) { .ethics-submit-page { padding: 12px; } .es-grid { grid-template-columns: minmax(0, 1fr); } .es-typehint { margin-left: 0; } .es-ref-item { height: auto; min-height: 30px; } }
</style>
